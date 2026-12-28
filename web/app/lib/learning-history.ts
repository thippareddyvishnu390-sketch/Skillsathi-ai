import { z } from "zod";
import { useMemo, useSyncExternalStore } from "react";
import {
  LessonSchema,
  learningModes,
  type LessonBlock,
} from "./lesson-schema.ts";

const legacyLessonSchema = z.object({
  title: z.string().trim().min(1).max(100),
  introduction: z.string().trim().min(1).max(420),
  visualFormat: z.enum(["concept-cards", "comparison", "flowchart", "timeline", "concept-map"]),
  keyConcepts: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(420),
  })).length(3),
  steps: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    explanation: z.string().trim().min(1).max(420),
  })).length(3),
  visualCards: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(420),
    iconId: z.enum(["sun", "leaf", "water", "planet", "atom", "brain", "code", "book", "lab", "lightbulb"]),
  })).length(3),
  realWorldExamples: z.array(z.object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().min(1).max(420),
  })).length(2),
  summary: z.string().trim().min(1).max(420),
  quizQuestions: z.array(z.object({
    question: z.string().trim().min(1).max(420),
    options: z.array(z.string().trim().min(1).max(180)).length(4),
    correctAnswerIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(1).max(420),
  })).length(3),
});

export const LearningRecordSchema = z.object({
  id: z.string(),
  topic: z.string(),
  language: z.enum(["English", "Telugu", "Hindi"]),
  mode: z.enum(learningModes),
  lesson: LessonSchema,
  createdAt: z.string(),
  answered: z.number().int().min(0).max(20).default(0),
  correct: z.number().int().min(0).max(20).default(0),
  quizQuestionCount: z.union([z.literal(10), z.literal(15), z.literal(20)]).default(10),
  completed: z.boolean().default(false),
  bookmarked: z.boolean().default(false),
  quizAnswers: z.record(z.string(), z.number().int().min(0).max(3)).default({}),
});

const StoredLearningRecordSchema = LearningRecordSchema.extend({
  lesson: z.union([LessonSchema, legacyLessonSchema]),
});

function truncate(text: string, length: number) {
  return text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;
}

function upgradeLegacyLesson(
  topic: string,
  mode: (typeof learningModes)[number],
  oldLesson: z.infer<typeof legacyLessonSchema>,
): z.infer<typeof LessonSchema> {
  const concepts = oldLesson.keyConcepts.map((concept) => ({
    type: "concept" as const,
    title: truncate(concept.title, 48),
    explanation: truncate(concept.description, 300),
    terms: [],
  }));
  const visualConcepts = oldLesson.visualCards.map((card) => ({
    type: "concept" as const,
    title: truncate(card.title, 48),
    explanation: truncate(card.description, 160),
    terms: [],
  }));
  const blocks: LessonBlock[] = [
    { type: "direct-answer" as const, text: truncate(oldLesson.introduction, 500) },
    ...concepts,
    ...visualConcepts,
    {
      type: "steps" as const,
      title: "Step by step",
      steps: oldLesson.steps.map((step, index) => ({
        id: `legacy-step-${index + 1}`,
        title: truncate(step.title, 48),
        detail: truncate(step.explanation, 180),
      })),
    },
    {
      type: "example" as const,
      title: "Examples",
      examples: oldLesson.realWorldExamples.map((example) => ({
        title: truncate(example.title, 48),
        detail: truncate(example.description, 300),
      })),
    },
    { type: "summary" as const, text: truncate(oldLesson.summary, 300) },
    {
      type: "quiz" as const,
      questions: oldLesson.quizQuestions.map((question) => ({
        question: truncate(question.question, 180),
        options: question.options,
        correctAnswerIndex: question.correctAnswerIndex,
        explanation: truncate(question.explanation, 180),
      })),
    },
  ];
  if (mode === "flashcards") {
    blocks.push({
      type: "flashcards" as const,
      cards: oldLesson.keyConcepts.map((concept, index) => ({
        id: `legacy-card-${index + 1}`,
        front: truncate(concept.title, 180),
        back: truncate(concept.description, 300),
      })),
    });
  }
  return LessonSchema.parse({
    topic,
    title: truncate(oldLesson.title, 100),
    intent: "explanation",
    difficulty: "beginner",
    verification: "not-required",
    blocks,
  });
}

export const LearningHistorySchema = z
  .array(StoredLearningRecordSchema)
  .max(50)
  .transform((records) =>
    records.map((record) => ({
      ...record,
      lesson:
        "blocks" in record.lesson
          ? record.lesson
          : upgradeLegacyLesson(record.topic, record.mode, record.lesson),
    })),
  );

export type LearningRecord = z.infer<typeof LearningRecordSchema>;

export const HISTORY_STORAGE_KEY = "skillsathi.learning-history";
export const SAMPLE_STORAGE_KEY = "skillDone";
export const LANGUAGE_STORAGE_KEY = "languageIndex";
const SampleCompletionsSchema = z.array(z.number().int().min(0).max(3)).max(4);
const CHANGE_EVENT = "skillsathi:storage";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function notifyStorageChanged() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function loadLearningHistory(): LearningRecord[] {
  try {
    const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!saved) return [];
    const parsed = LearningHistorySchema.safeParse(JSON.parse(saved));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function saveLearningHistory(records: LearningRecord[]) {
  try {
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(LearningHistorySchema.parse(records).slice(0, 50)),
    );
  } catch {
    return false;
  }
  notifyStorageChanged();
  return true;
}

function readHistorySnapshot() {
  try {
    return localStorage.getItem(HISTORY_STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export function useLearningHistory() {
  const snapshot = useSyncExternalStore(subscribe, readHistorySnapshot, () => "[]");
  return useMemo(() => {
    try {
      const parsed = LearningHistorySchema.safeParse(JSON.parse(snapshot));
      return parsed.success ? parsed.data : [];
    } catch {
      return [];
    }
  }, [snapshot]);
}

function readLanguageSnapshot() {
  try {
    const language = Number(localStorage.getItem(LANGUAGE_STORAGE_KEY) ?? "0");
    return language >= 0 && language <= 2 ? String(language) : "0";
  } catch {
    return "0";
  }
}

export function useLearningLanguage() {
  return Number(useSyncExternalStore(subscribe, readLanguageSnapshot, () => "0"));
}

export function saveLearningLanguage(language: number) {
  try {
    const safeLanguage = Number.isInteger(language) && language >= 0 && language <= 2 ? language : 0;
    localStorage.setItem(LANGUAGE_STORAGE_KEY, String(safeLanguage));
    notifyStorageChanged();
  } catch {}
}

function readSampleSnapshot() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAMPLE_STORAGE_KEY) ?? "[]");
    const parsed = SampleCompletionsSchema.safeParse(saved);
    return parsed.success ? JSON.stringify(parsed.data) : "[]";
  } catch {
    return "[]";
  }
}

export function useSampleCompletions() {
  const snapshot = useSyncExternalStore(subscribe, readSampleSnapshot, () => "[]");
  try {
    const parsed = SampleCompletionsSchema.safeParse(JSON.parse(snapshot));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function saveSampleCompletions(completed: number[]) {
  try {
    localStorage.setItem(SAMPLE_STORAGE_KEY, JSON.stringify(completed));
    notifyStorageChanged();
  } catch {}
}
