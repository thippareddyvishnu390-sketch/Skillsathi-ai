import { NextResponse } from "next/server";
import { z } from "zod";
import { mayuraLanguageCodes, type MayuraLanguage } from "../../lib/mayura";
import { reservePublicApiRequest } from "../../lib/public-api-limit";

export const runtime = "nodejs";

const RequestSchema = z.object({
  text: z.string().trim().min(1).max(10000),
  sourceLanguage: z.enum(["English", "Telugu", "Hindi"]),
  targetLanguage: z.enum(["English", "Telugu", "Hindi"]),
});

const ResponseSchema = z.object({
  translated_text: z.string(),
});

const cache = new Map<string, string>();

function splitText(text: string, limit = 1000) {
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > limit) {
    const window = remaining.slice(0, limit + 1);
    const natural = Math.max(
      window.lastIndexOf("\n\n"),
      window.lastIndexOf("\n"),
      window.lastIndexOf(". "),
      window.lastIndexOf("? "),
      window.lastIndexOf("! "),
      window.lastIndexOf(" "),
    );
    const end = natural > 500 ? natural + 1 : limit;
    chunks.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function mapBounded<T, R>(items: T[], concurrency: number, mapper: (item: T) => Promise<R>) {
  const results = new Array<R>(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await mapper(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

export async function POST(request: Request) {
  if (!reservePublicApiRequest(request, 30)) {
    return NextResponse.json({ error: "Translation request limit reached. Please retry shortly." }, { status: 429 });
  }
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Translation service is not configured." }, { status: 503 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid translation request." }, { status: 400 });
  const { text, sourceLanguage, targetLanguage } = parsed.data;
  if (sourceLanguage === targetLanguage) return NextResponse.json({ translatedText: text });

  async function translateChunk(chunk: string) {
    const key = `${sourceLanguage}:${targetLanguage}:${chunk}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch("https://api.sarvam.ai/translate", {
        method: "POST",
        headers: {
          "api-subscription-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          input: chunk,
          source_language_code: mayuraLanguageCodes[sourceLanguage as MayuraLanguage],
          target_language_code: mayuraLanguageCodes[targetLanguage as MayuraLanguage],
          model: "mayura:v1",
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      const payload: unknown = await response.json();
      if (!response.ok) throw new Error("Sarvam translation failed.");
      const validated = ResponseSchema.safeParse(payload);
      if (!validated.success) throw new Error("Sarvam translation returned an invalid response.");
      if (cache.size >= 500) cache.delete(cache.keys().next().value ?? "");
      cache.set(key, validated.data.translated_text);
      return validated.data.translated_text;
    } finally {
      clearTimeout(timeout);
    }
  }

  try {
    const translated = await mapBounded(splitText(text), 3, translateChunk);
    return NextResponse.json({ translatedText: translated.join(" ") });
  } catch {
    return NextResponse.json({ error: "Translation failed. Please retry." }, { status: 502 });
  }
}
