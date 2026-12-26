import assert from "node:assert/strict";
import test from "node:test";
import { calculateConceptPerformance } from "../app/lib/adaptive.ts";

test("scores 3/10 deterministically", () => {
  const questions = Array.from({ length: 10 }, (_, index) => ({
    conceptId: index < 5 ? "loops" : "arrays",
  }));
  const answers = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [index, index < 3 ? 0 : 1]));
  const correct = Array.from({ length: 10 }, (_, index) => index < 3 ? 0 : 0);
  const performance = calculateConceptPerformance(questions, answers, correct);
  assert.equal(performance.find((item) => item.conceptId === "loops").correct, 3);
  assert.equal(performance.find((item) => item.conceptId === "arrays").correct, 0);
});

test("concept calculations require two attempts for sufficient evidence", () => {
  const performance = calculateConceptPerformance(
    [{ conceptId: "single-concept" }, { conceptId: "single-concept" }],
    { 0: 0, 1: 1 },
    [0, 0],
  );
  assert.equal(performance[0].attempted, 2);
  assert.equal(performance[0].correct, 1);
  assert.equal(performance[0].accuracy, 50);
  assert.equal(performance[0].sufficientEvidence, true);
  assert.equal(performance[0].needsImprovement, true);
});

test("six and ten out of ten remain deterministic", () => {
  const questions = Array.from({ length: 10 }, (_, index) => ({ conceptId: `concept-${index % 5}` }));
  const sixAnswers = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [index, index < 6 ? 0 : 1]));
  const perfectAnswers = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [index, 0]));
  const correct = Array.from({ length: 10 }, () => 0);
  const six = calculateConceptPerformance(questions, sixAnswers, correct);
  const perfect = calculateConceptPerformance(questions, perfectAnswers, correct);
  assert.equal(six.reduce((sum, concept) => sum + concept.correct, 0), 6);
  assert.equal(perfect.reduce((sum, concept) => sum + concept.correct, 0), 10);
});
