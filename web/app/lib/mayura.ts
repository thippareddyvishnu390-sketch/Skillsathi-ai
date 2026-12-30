export type MayuraLanguage = "English" | "Telugu" | "Hindi";

export const mayuraLanguageCodes: Record<MayuraLanguage, string> = {
  English: "en-IN",
  Telugu: "te-IN",
  Hindi: "hi-IN",
};

const inflight = new Map<string, Promise<string>>();

export async function translateTexts(
  texts: string[],
  sourceLanguage: MayuraLanguage,
  targetLanguage: MayuraLanguage,
): Promise<string[]> {
  const unique = [...new Set(texts.filter((text) => text.trim()))];
  const response = await Promise.all(unique.map(async (text) => {
    const key = `${sourceLanguage}:${targetLanguage}:${text}`;
    let request = inflight.get(key);
    if (!request) {
      request = fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, sourceLanguage, targetLanguage }),
        cache: "no-store",
      }).then(async (response) => {
        const payload = await response.json() as { translatedText?: string; error?: string };
        if (!response.ok || !payload.translatedText) {
          throw new Error(payload.error ?? "Translation failed.");
        }
        return payload.translatedText;
      }).finally(() => inflight.delete(key));
      inflight.set(key, request);
    }
    return [text, await request] as const;
  }));
  const translations = new Map(response);
  return texts.map((text) => translations.get(text) ?? text);
}

const protectedKeys = new Set([
  "id", "rootId", "from", "to", "type", "code", "expression",
  "correctAnswerIndex", "language", "date", "estimatedMinutes",
  "difficulty", "intent", "verification", "conceptId",
]);

export async function translateEducationalObject(
  value: unknown,
  sourceLanguage: MayuraLanguage,
  targetLanguage: MayuraLanguage,
  requestId = 0,
): Promise<unknown> {
  if (sourceLanguage === targetLanguage) return value;
  const strings: string[] = [];

  function collect(input: unknown, key?: string) {
    if (typeof input === "string") {
      if (key && protectedKeys.has(key)) return;
      strings.push(input);
      return;
    }
    if (Array.isArray(input)) {
      input.forEach((item) => collect(item));
      return;
    }
    if (input && typeof input === "object") {
      Object.entries(input).forEach(([childKey, child]) => collect(child, childKey));
    }
  }

  collect(value);
  let translations: string[];
  try {
    translations = await translateTexts(strings, sourceLanguage, targetLanguage);
  } catch {
    return value;
  }

  let index = 0;
  function apply(input: unknown, key?: string): unknown {
    if (typeof input === "string") {
      if (key && protectedKeys.has(key)) return input;
      return translations[index++] ?? input;
    }
    if (Array.isArray(input)) return input.map((item) => apply(item));
    if (input && typeof input === "object") {
      return Object.fromEntries(
        Object.entries(input).map(([childKey, child]) => [childKey, apply(child, childKey)]),
      );
    }
    return input;
  }
  void requestId;
  return apply(value);
}
