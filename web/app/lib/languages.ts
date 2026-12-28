export const languages = [
  { id: "English", name: "English", nativeName: "English", sarvamCode: "en-IN", legacyIndex: 0, fontClass: "lang-latin" },
  { id: "Telugu", name: "Telugu", nativeName: "తెలుగు", sarvamCode: "te-IN", legacyIndex: 1, fontClass: "lang-telugu" },
  { id: "Hindi", name: "Hindi", nativeName: "हिन्दी", sarvamCode: "hi-IN", legacyIndex: 2, fontClass: "lang-devanagari" },
] as const;

export type AppLanguage = (typeof languages)[number]["id"];
export type SarvamLanguageCode = (typeof languages)[number]["sarvamCode"];

export function languageById(id: AppLanguage) {
  return languages.find((language) => language.id === id) ?? languages[0];
}

export function languageByIndex(index: number) {
  return languages.find((language) => language.legacyIndex === index) ?? languages[0];
}

export function languageIndex(id: AppLanguage) {
  return languageById(id).legacyIndex;
}
