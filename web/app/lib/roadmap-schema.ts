import { z } from "zod";

export const RoadmapSubtopicSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().trim().min(2).max(100),
  estimatedMinutes: z.number().int().min(10).max(600),
  prerequisites: z.array(z.string().trim().min(1).max(100)).max(5).default([]),
  exercises: z.array(z.string().trim().min(2).max(220)).min(1).max(5),
});

export const RoadmapModuleSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(500),
  estimatedMinutes: z.number().int().min(30).max(3000),
  prerequisites: z.array(z.string().trim().min(1).max(100)).max(8).default([]),
  subtopics: z.array(RoadmapSubtopicSchema).min(2).max(4),
  exercises: z.array(z.string().trim().min(2).max(220)).min(1).max(5),
  project: z.string().trim().min(2).max(300),
});

export const RoadmapSchema = z.object({
  title: z.string().trim().min(2).max(140),
  summary: z.string().trim().min(10).max(700),
  modules: z.array(RoadmapModuleSchema).min(3).max(5),
}).superRefine((roadmap, context) => {
  const moduleIds = roadmap.modules.map((module) => module.id);
  if (new Set(moduleIds).size !== moduleIds.length) {
    context.addIssue({ code: "custom", message: "Module IDs must be unique." });
  }
});

export type Roadmap = z.infer<typeof RoadmapSchema>;
