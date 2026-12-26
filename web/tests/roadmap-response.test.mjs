import assert from "node:assert/strict";
import test from "node:test";
import { parseRoadmapContent } from "../app/lib/roadmap-response.ts";

test("valid JSON response parses", () => {
  assert.deepEqual(parseRoadmapContent('{"title":"x"}'), { kind: "parsed", value: { title: "x" } });
});

test("Markdown JSON fence is removed", () => {
  assert.deepEqual(parseRoadmapContent('```json\n{"title":"x"}\n```'), { kind: "parsed", value: { title: "x" } });
});

test("malformed JSON is distinguished", () => {
  assert.equal(parseRoadmapContent("{not json").kind, "malformed");
});

test("length finish reason marks truncated output", () => {
  assert.equal(parseRoadmapContent('{"title":', "length").kind, "truncated");
});

test("incomplete JSON without finish reason is malformed or truncated", () => {
  const result = parseRoadmapContent('{"title":');
  assert.equal(["malformed", "truncated"].includes(result.kind), true);
});
