import { z } from "zod";

export const lessonIntents = [
  "direct-question",
  "explanation",
  "comparison",
  "process",
  "timeline",
  "programming",
  "roadmap",
  "mathematics",
  "quiz",
  "flashcards",
  "current-fact",
] as const;

export const lessonDifficulties = ["beginner", "intermediate", "advanced"] as const;
export const learningModes = ["visual-lesson", "quick-quiz", "flashcards"] as const;
export const lessonLanguages = ["English", "Telugu", "Hindi"] as const;

const nodeId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,23}$/);
const label = z.string().trim().min(1).max(48);
const shortText = z.string().trim().min(1).max(180);
const explanationText = z.string().trim().min(1).max(300);
const directAnswerText = z.string().trim().min(1).max(500);

const graphNodeSchema = z.object({
  id: nodeId,
  label,
  detail: z.string().trim().min(1).max(160),
});

const graphEdgeSchema = z.object({
  from: nodeId,
  to: nodeId,
  label: z.string().trim().min(1).max(36),
});

function graphBlockSchema(type: "flowchart" | "mind-map" | "hierarchy-tree" | "cycle-diagram" | "architecture-diagram") {
  return z
    .object({
      type: z.literal(type),
      title: label,
      rootId: nodeId,
      nodes: z.array(graphNodeSchema).min(2).max(10),
      edges: z.array(graphEdgeSchema).min(1).max(16),
    })
    .superRefine((block, context) => {
      const ids = new Set(block.nodes.map((node) => node.id));
      if (ids.size !== block.nodes.length) {
        context.addIssue({ code: "custom", message: "Node IDs must be unique.", path: ["nodes"] });
      }
      if (!ids.has(block.rootId)) {
        context.addIssue({ code: "custom", message: "Root node must exist.", path: ["rootId"] });
      }
      const seenEdges = new Set<string>();
      block.edges.forEach((edge, index) => {
        if (!ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to) {
          context.addIssue({ code: "custom", message: "Edges must connect distinct existing nodes.", path: ["edges", index] });
        }
        const key = `${edge.from}->${edge.to}`;
        if (seenEdges.has(key)) {
          context.addIssue({ code: "custom", message: "Edges must be unique.", path: ["edges", index] });
        }
        seenEdges.add(key);
      });
    });
}

const comparisonTableSchema = z
  .object({
    type: z.literal("comparison-table"),
    title: label,
    headers: z.array(label).min(2).max(4),
    rows: z.array(z.object({ cells: z.array(shortText).min(2).max(4) })).min(2).max(6),
  })
  .superRefine((table, context) => {
    table.rows.forEach((row, index) => {
      if (row.cells.length !== table.headers.length) {
        context.addIssue({ code: "custom", message: "Each row must match the header count.", path: ["rows", index, "cells"] });
      }
    });
  });

const lessonBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("direct-answer"), text: directAnswerText }),
  z.object({
    type: z.literal("concept"),
    title: label,
    explanation: explanationText,
    terms: z.array(z.object({ term: label, meaning: shortText })).max(4),
  }),
  graphBlockSchema("flowchart"),
  graphBlockSchema("mind-map"),
  graphBlockSchema("hierarchy-tree"),
  comparisonTableSchema,
  z.object({
    type: z.literal("timeline"),
    title: label,
    events: z.array(z.object({ date: label, title: label, detail: shortText })).min(2).max(8),
  }),
  graphBlockSchema("cycle-diagram"),
  graphBlockSchema("architecture-diagram"),
  z.object({
    type: z.literal("steps"),
    title: label,
    steps: z.array(z.object({ id: nodeId, title: label, detail: shortText })).min(2).max(8),
  }),
  z.object({
    type: z.literal("code-example"),
    title: label,
    language: label,
    code: z.string().trim().min(1).max(1800),
    explanation: shortText,
  }),
  z.object({
    type: z.literal("formula"),
    title: label,
    expression: z.string().trim().min(1).max(120),
    explanation: explanationText,
    variables: z.array(z.object({ symbol: label, meaning: shortText })).max(6),
  }),
  z.object({
    type: z.literal("chart"),
    title: label,
    unit: label,
    sourceNote: shortText,
    data: z.array(z.object({ label, value: z.number().finite().min(-1_000_000).max(1_000_000) })).min(2).max(8),
  }),
  z.object({
    type: z.literal("example"),
    title: label,
    examples: z.array(z.object({ title: label, detail: explanationText })).min(1).max(4),
  }),
  z.object({ type: z.literal("summary"), text: explanationText }),
  z.object({
    type: z.literal("quiz"),
    questions: z.array(z.object({
      question: shortText,
      options: z.array(shortText).length(4),
      correctAnswerIndex: z.number().int().min(0).max(3),
      explanation: shortText,
    })).min(1).max(5),
  }),
  z.object({
    type: z.literal("flashcards"),
    cards: z.array(z.object({ id: nodeId, front: shortText, back: explanationText })).min(2).max(8),
  }),
]);

const sectionIdSchema = z.enum([
  "overview",
  "visual",
  "how-it-works",
  "examples",
  "deep-dive",
  "mistakes",
  "applications",
  "interview",
  "quiz",
  "flashcards",
  "projects",
]);
const difficultySchema = z.enum(lessonDifficulties);

const overviewSectionSchema = z.object({
  id: z.literal("overview"),
  title: label,
  parts: z.array(z.object({
    heading: label,
    body: z.string().trim().min(40).max(1200),
  })).min(5).max(8),
});
const visualSectionSchema = z.object({
  id: z.literal("visual"),
  title: label,
  diagrams: z.array(z.discriminatedUnion("type", [
    graphBlockSchema("flowchart"),
    graphBlockSchema("mind-map"),
    graphBlockSchema("hierarchy-tree"),
    graphBlockSchema("cycle-diagram"),
    graphBlockSchema("architecture-diagram"),
    comparisonTableSchema,
    z.object({
      type: z.literal("timeline"),
      title: label,
      events: z.array(z.object({ date: label, title: label, detail: shortText })).min(2).max(8),
    }),
  ])).min(1).max(4),
});
const howItWorksSectionSchema = z.object({
  id: z.literal("how-it-works"),
  title: label,
  stages: z.array(z.object({
    id: nodeId,
    title: label,
    explanation: z.string().trim().min(30).max(700),
    example: z.string().trim().min(10).max(400),
    input: shortText.optional(),
    output: shortText.optional(),
  })).min(5).max(8),
});
const examplesSectionSchema = z.object({
  id: z.literal("examples"),
  title: label,
  examples: z.array(z.object({
    title: label,
    scenario: z.string().trim().min(20).max(400),
    explanation: z.string().trim().min(30).max(600),
    implementation: z.string().trim().min(20).max(1000),
    outcome: z.string().trim().min(15).max(300),
    expectedOutput: shortText.optional(),
  })).min(5).max(5),
});
const deepDiveSectionSchema = z.object({
  id: z.literal("deep-dive"),
  title: label,
  concepts: z.array(z.object({
    title: label,
    explanation: z.string().trim().min(40).max(800),
    workedExample: z.string().trim().min(20).max(500),
    limitation: shortText,
  })).min(5).max(8),
});
const mistakesSectionSchema = z.object({
  id: z.literal("mistakes"),
  title: label,
  mistakes: z.array(z.object({
    misconception: z.string().trim().min(15).max(300),
    correction: z.string().trim().min(20).max(350),
    reason: z.string().trim().min(20).max(350),
    prevention: z.string().trim().min(15).max(250),
  })).min(5).max(8),
});
const applicationsSectionSchema = z.object({
  id: z.literal("applications"),
  title: label,
  applications: z.array(z.object({
    domain: label,
    problem: z.string().trim().min(20).max(300),
    solution: z.string().trim().min(20).max(400),
    benefit: z.string().trim().min(15).max(250),
  })).min(5).max(8),
});
const interviewSectionSchema = z.object({
  id: z.literal("interview"),
  title: label,
  questions: z.array(z.object({
    id: nodeId,
    question: z.string().trim().min(10).max(300),
    answer: z.string().trim().min(25).max(600),
    explanation: z.string().trim().min(20).max(400),
    difficulty: difficultySchema,
  })).min(10).max(15).superRefine((questions, context) => {
    if (new Set(questions.map((question) => question.id)).size !== questions.length) {
      context.addIssue({ code: "custom", message: "Question IDs must be unique." });
    }
  }),
});
const quizSectionSchema = z.object({
  id: z.literal("quiz"),
  title: label,
  questions: z.array(z.object({
    id: nodeId,
    question: z.string().trim().min(10).max(300),
    options: z.array(shortText).length(4),
    correctAnswerIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(20).max(400),
    difficulty: difficultySchema,
    conceptId: nodeId,
  })).min(10).max(20).superRefine((questions, context) => {
    const questionIds = new Set<string>();
    questions.forEach((question, index) => {
      if (questionIds.has(question.id)) {
        context.addIssue({ code: "custom", message: "Question IDs must be unique.", path: [index, "id"] });
      }
      questionIds.add(question.id);
      if (new Set(question.options.map((option) => option.toLocaleLowerCase())).size !== 4) {
        context.addIssue({ code: "custom", message: "Quiz options must be distinct.", path: [index, "options"] });
      }
    });
  }),
});
const flashcardsSectionSchema = z.object({
  id: z.literal("flashcards"),
  title: label,
  cards: z.array(z.object({
    id: nodeId,
    front: z.string().trim().min(10).max(240),
    back: z.string().trim().min(20).max(400),
  })).min(15).max(20).superRefine((cards, context) => {
    if (new Set(cards.map((card) => card.id)).size !== cards.length) {
      context.addIssue({ code: "custom", message: "Flashcard IDs must be unique." });
    }
  }),
});
const projectsSectionSchema = z.object({
  id: z.literal("projects"),
  title: label,
  projects: z.array(z.object({
    title: label,
    objective: z.string().trim().min(20).max(350),
    difficulty: difficultySchema,
    prerequisites: z.array(shortText).max(5),
    freeTools: z.array(label).min(1).max(5),
    steps: z.array(z.string().trim().min(15).max(250)).min(3).max(8),
    expectedResult: z.string().trim().min(20).max(350),
    learningOutcomes: z.array(shortText).min(2).max(5),
  })).min(3).max(5),
});
export const generatedSectionSchemas = {
  overview: overviewSectionSchema,
  visual: visualSectionSchema,
  "how-it-works": howItWorksSectionSchema,
  examples: examplesSectionSchema,
  "deep-dive": deepDiveSectionSchema,
  mistakes: mistakesSectionSchema,
  applications: applicationsSectionSchema,
  interview: interviewSectionSchema,
  quiz: quizSectionSchema,
  flashcards: flashcardsSectionSchema,
  projects: projectsSectionSchema,
};
export const GeneratedSectionSchema = z.discriminatedUnion("id", [
  overviewSectionSchema,
  visualSectionSchema,
  howItWorksSectionSchema,
  examplesSectionSchema,
  deepDiveSectionSchema,
  mistakesSectionSchema,
  applicationsSectionSchema,
  interviewSectionSchema,
  quizSectionSchema,
  flashcardsSectionSchema,
  projectsSectionSchema,
]);

export const LessonSchema = z
  .object({
    topic: z.string().trim().min(2).max(120),
    title: z.string().trim().min(1).max(100),
    intent: z.enum(lessonIntents),
    difficulty: z.enum(lessonDifficulties),
    verification: z.enum(["not-required", "not-live-verified"]),
    blocks: z.array(lessonBlockSchema).min(1).max(12),
    sections: z.array(z.object({
      id: sectionIdSchema,
      title: z.string().trim().min(1).max(48),
      summary: z.string().trim().min(1).max(300),
      items: z.array(z.string().trim().min(1).max(180)).min(1).max(8),
    })).min(11).max(11).optional(),
    generatedSections: z.array(GeneratedSectionSchema).max(11).optional(),
  })
  .superRefine((lesson, context) => {
    if (lesson.blocks[0]?.type !== "direct-answer") {
      context.addIssue({ code: "custom", message: "The first block must answer the user directly.", path: ["blocks", 0] });
    }
    if (lesson.verification === "not-live-verified" && lesson.intent !== "current-fact") {
      context.addIssue({ code: "custom", message: "Only time-sensitive facts need live verification.", path: ["verification"] });
    }
    if (lesson.intent === "current-fact" && lesson.verification !== "not-live-verified") {
      context.addIssue({ code: "custom", message: "Current facts must disclose unavailable live verification.", path: ["verification"] });
    }
  });

export const GenerateLessonRequestSchema = z
  .object({
    topic: z.string().trim().min(2).max(120),
    language: z.enum(lessonLanguages),
    mode: z.enum(learningModes).default("visual-lesson"),
    difficulty: z.enum(lessonDifficulties).default("beginner"),
    documentContext: z.string().trim().max(6000).optional(),
  })
  .strict();

export const FollowUpRequestSchema = z
  .object({
    action: z.literal("follow-up"),
    topic: z.string().trim().min(2).max(120),
    question: z.string().trim().min(2).max(180),
    context: z.string().trim().min(1).max(450),
    language: z.enum(lessonLanguages),
  })
  .strict();

export const GenerateSectionRequestSchema = z.object({
  action: z.literal("generate-section"),
  topic: z.string().trim().min(2).max(120),
  language: z.enum(lessonLanguages),
  difficulty: difficultySchema,
  sectionId: sectionIdSchema,
  questionCount: z.union([z.literal(10), z.literal(15), z.literal(20)]).optional(),
  learningObjectives: z.array(shortText).max(8).default([]),
  lessonContext: z.string().trim().max(1200).default(""),
  documentContext: z.string().trim().max(6000).optional(),
}).strict();

export const ReteachRequestSchema = z.object({
  action: z.literal("reteach-mistakes"),
  topic: z.string().trim().min(2).max(120),
  language: z.enum(lessonLanguages),
  difficulty: difficultySchema,
  conceptId: nodeId,
  missedQuestion: z.string().trim().min(10).max(300),
  wrongAnswer: shortText,
  correctAnswer: shortText,
  lessonContext: z.string().trim().max(1000).default(""),
}).strict();

export const ReteachResponseSchema = z.object({
  analogy: z.string().trim().min(30).max(600),
  differentExample: z.string().trim().min(30).max(600),
  explanation: z.string().trim().min(30).max(500),
  assessment: z.object({
    question: z.string().trim().min(10).max(300),
    options: z.array(shortText).length(4),
    correctAnswerIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(20).max(300),
  }).superRefine((assessment, context) => {
    if (new Set(assessment.options.map((option) => option.toLocaleLowerCase())).size !== 4) {
      context.addIssue({ code: "custom", message: "Assessment options must be distinct.", path: ["options"] });
    }
  }),
});

export const LessonResponseSchema = z.object({ lesson: LessonSchema });
export const GeneratedSectionResponseSchema = z.object({ section: GeneratedSectionSchema });
export const ReteachResponseEnvelopeSchema = z.object({ reteach: ReteachResponseSchema });
export const FollowUpResponseSchema = z.object({ answer: shortText });
export const LessonErrorSchema = z.object({ error: z.string().min(1) });

export type Lesson = z.infer<typeof LessonSchema>;
export type LessonBlock = z.infer<typeof lessonBlockSchema>;
export type GeneratedSection = z.infer<typeof GeneratedSectionSchema>;
export type GeneratedSectionId = z.infer<typeof sectionIdSchema>;
export type LearningMode = (typeof learningModes)[number];
export type LessonDifficulty = (typeof lessonDifficulties)[number];
export type LessonIntent = (typeof lessonIntents)[number];
export type LessonLanguage = (typeof lessonLanguages)[number];
