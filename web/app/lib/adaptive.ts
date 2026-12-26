import { z } from "zod";

export type AdaptiveQuestion = {
  id: string;
  conceptId: string;
  conceptName?: string;
  question: string;
  options: [string, string, string, string];
  correctAnswerIndex: number;
};

export type ConceptPerformance = {
  conceptId: string;
  conceptName: string;
  attempted: number;
  correct: number;
  incorrect: number;
  accuracy: number | null;
  sufficientEvidence: boolean;
  needsImprovement: boolean;
};

export function readableConceptName(conceptId: string) {
  if (!conceptId || conceptId === "concept-unassigned") return "Unassigned concept";
  return conceptId
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function calculateConceptPerformance(
  questions: Array<{ id?: string; conceptId?: string }>,
  answers: Record<number, number>,
  correctAnswerIndexes: number[],
) {
  const groups = new Map<string, { conceptName: string; attempted: number; correct: number }>();
  questions.forEach((question, index) => {
    if (answers[index] === undefined) return;
    const conceptId = question.conceptId?.trim() || "concept-unassigned";
    const group = groups.get(conceptId) ?? {
      conceptName: readableConceptName(conceptId),
      attempted: 0,
      correct: 0,
    };
    group.attempted += 1;
    if (answers[index] === correctAnswerIndexes[index]) group.correct += 1;
    groups.set(conceptId, group);
  });

  return [...groups.entries()].map(([conceptId, group]): ConceptPerformance => {
    const sufficientEvidence = group.attempted >= 2;
    const accuracy = group.attempted ? (group.correct / group.attempted) * 100 : null;
    return {
      conceptId,
      conceptName: group.conceptName,
      attempted: group.attempted,
      correct: group.correct,
      incorrect: group.attempted - group.correct,
      accuracy,
      sufficientEvidence,
      needsImprovement: sufficientEvidence && (accuracy ?? 0) < 70,
    };
  }).sort((a, b) => a.conceptName.localeCompare(b.conceptName));
}

export const ReteachSchema = z.object({
  conceptId: z.string().min(1),
  conceptName: z.string().min(1),
  simpleExplanation: z.string().min(1),
  importance: z.string().min(1),
  misunderstanding: z.string().min(1),
  analogy: z.string().min(1),
  realWorldExample: z.string().min(1),
  visualExplanation: z.string().optional(),
  keyPoints: z.array(z.string().min(1)).min(2).max(8),
});

export const ReteachResponseSchema = z.object({
  reteaching: z.array(ReteachSchema).min(1).max(6),
});

export const PracticeQuestionSchema = z.object({
  id: z.string().min(1),
  conceptId: z.string().min(1),
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4).refine(
    (options) => new Set(options.map((option) => option.trim().toLowerCase())).size === 4,
  ),
  correctAnswerIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
});

export const PracticeResponseSchema = z.object({
  questions: z.array(PracticeQuestionSchema).length(5),
}).refine((value) => new Set(value.questions.map((question) => question.id)).size === 5);
