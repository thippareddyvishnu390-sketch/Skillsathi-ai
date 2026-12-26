export type ParsedRoadmapContent =
  | { kind: "parsed"; value: unknown }
  | { kind: "malformed"; value: null }
  | { kind: "truncated"; value: null };

export function parseRoadmapContent(raw: string, finishReason?: string): ParsedRoadmapContent {
  let cleaned = raw.trim();
  cleaned = cleaned
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return { kind: "parsed", value: JSON.parse(cleaned) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const truncated = finishReason === "length" || /unexpected end|unterminated/i.test(message);
    return { kind: truncated ? "truncated" : "malformed", value: null };
  }
}
