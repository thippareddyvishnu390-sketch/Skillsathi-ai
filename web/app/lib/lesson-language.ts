import type { LessonLanguage } from "./lesson-schema.ts";

// Count letters, not JSON field names, punctuation, digits, code, or vowel marks.
// A script check is intentionally a safeguard, not a full language detector.
const letters = new RegExp("\\p{L}", "gu");
const latin = new RegExp("\\p{Script=Latin}", "u");
const telugu = new RegExp("\\p{Script=Telugu}", "u");
const devanagari = new RegExp("\\p{Script=Devanagari}", "u");

function scriptCounts(text: string) {
  const counts = { english: 0, telugu: 0, hindi: 0, other: 0 };
  for (const letter of text.match(letters) ?? []) {
    if (latin.test(letter)) counts.english++;
    else if (telugu.test(letter)) counts.telugu++;
    else if (devanagari.test(letter)) counts.hindi++;
    else counts.other++;
  }
  return counts;
}

export function hasRequestedLanguage(text: string, language: LessonLanguage): boolean {
  const { english, telugu, hindi, other } = scriptCounts(text);
  // Formulas and numeric answers are language-neutral.
  if (english + telugu + hindi + other === 0) return true;
  if (language === "English") return english >= 3 * (telugu + hindi + other);
  if (language === "Telugu") return telugu > 0 && telugu >= english / 2 && telugu >= 3 * (hindi + other);
  return hindi > 0 && hindi >= english / 2 && hindi >= 3 * (telugu + other);
}

const structuralKeys = new Set([
  "id", "type", "rootId", "from", "to", "conceptId", "difficulty", "language",
  "code", "expression", "implementation", "expectedOutput", "date", "input", "output",
]);
const headingKeys = new Set(["title", "heading", "domain"]);

export function sectionUsesLanguage(section: unknown, language: LessonLanguage): boolean {
  const prose: string[] = [];
  let mismatchedHeading = false;
  function collect(value: unknown, key = "") {
    if (structuralKeys.has(key)) return;
    if (typeof value === "string") {
      prose.push(value);
      if (headingKeys.has(key)) {
        const counts = scriptCounts(value);
        // Permit proper names/technical terms, but reject headings predominantly
        // written in the wrong Indic script even when the rest of the section is long.
        const selected = language === "English" ? counts.english
          : language === "Telugu" ? counts.telugu : counts.hindi;
        const wrong = language === "English" ? counts.telugu + counts.hindi + counts.other
          : language === "Telugu" ? counts.hindi + counts.other : counts.telugu + counts.other;
        if (wrong > 0 && wrong > selected) mismatchedHeading = true;
      }
    } else if (Array.isArray(value)) {
      value.forEach((item) => collect(item, key));
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([childKey, childValue]) => collect(childValue, childKey));
    }
  }
  collect(section);
  const text = prose.join(" ");
  return !!text.trim() && !mismatchedHeading && hasRequestedLanguage(text, language);
}
