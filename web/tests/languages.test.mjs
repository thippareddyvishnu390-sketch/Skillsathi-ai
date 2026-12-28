import test from "node:test";
import assert from "node:assert/strict";
import { languages } from "../app/lib/languages.ts";
import { mayuraLanguageCodes } from "../app/lib/mayura.ts";
import { copy } from "../app/lib/copy.ts";

test("the 3 supported UI languages have unique Sarvam codes", () => {
  assert.equal(languages.length, 3);
  assert.equal(new Set(languages.map((language) => language.sarvamCode)).size, 3);
  assert.deepEqual(
    languages.map((language) => language.sarvamCode),
    ["en-IN", "te-IN", "hi-IN"],
  );
});

test("Mayura and centralized language names share the same codes", () => {
  for (const language of languages) {
    assert.equal(mayuraLanguageCodes[language.id], language.sarvamCode);
  }
});

test("all 3 static dictionaries expose the same translation keys", () => {
  assert.equal(copy.length, 3);
  const englishKeys = Object.keys(copy[0]).sort();
  for (const dictionary of copy) {
    assert.deepEqual(Object.keys(dictionary).sort(), englishKeys);
  }
});
