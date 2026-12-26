import { NextRequest } from "next/server";
import { PracticeResponseSchema, ReteachResponseSchema } from "../../lib/adaptive";
import { reservePublicApiRequest } from "../../lib/public-api-limit";

export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function callSarvam(apiKey: string, system: string, user: string, maxTokens: number, responseFormatName: string, schema: unknown) {
  return fetch("https://api.sarvam.ai/v2/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-subscription-key": apiKey },
    body: JSON.stringify({
      model: "sarvam-105b-conversations",
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      temperature: 0.25,
      max_tokens: maxTokens,
      response_format: {
        type: "json_schema",
        json_schema: { name: responseFormatName, strict: true, schema },
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(45_000),
  });
}

export async function POST(request: NextRequest) {
  if (!reservePublicApiRequest(request, 20)) {
    return json({ error: "Too many adaptive requests. Please wait and retry." }, 429);
  }
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) return json({ error: "Adaptive learning is not configured." }, 500);

  let body: {
    action?: unknown;
    language?: unknown;
    topic?: unknown;
    concepts?: unknown;
    originalQuestions?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const action = body.action;
  const language = body.language;
  const topic = typeof body.topic === "string" ? body.topic.slice(0, 180) : "";
  const concepts = Array.isArray(body.concepts) ? body.concepts.slice(0, 6) : [];
  if (!["reteach", "practice"].includes(String(action)) || !["English", "Telugu", "Hindi"].includes(String(language))) {
    return json({ error: "Invalid adaptive learning request." }, 400);
  }
  if (!topic || !concepts.length) return json({ error: "Topic and concepts are required." }, 400);

  let upstream: Response;
  try {
    if (action === "reteach") {
      const schema = ReteachResponseSchema;
      upstream = await callSarvam(
        apiKey,
        "Create concise alternative reteaching for weak concepts. Return only the requested JSON. Do not repeat a lesson verbatim.",
        JSON.stringify({ topic, language, concepts }),
        2200,
        "skillsathi_reteach",
        (await import("zod")).z.toJSONSchema(schema, { unrepresentable: "any" }),
      );
    } else {
      const originalQuestions = Array.isArray(body.originalQuestions) ? body.originalQuestions.slice(0, 20) : [];
      const schema = PracticeResponseSchema;
      upstream = await callSarvam(
        apiKey,
        "Create exactly five new practice questions focused only on the weak concepts. Return only the requested JSON. Avoid original questions. Use four distinct options and provide explanations.",
        JSON.stringify({ topic, language, concepts, originalQuestions }),
        2200,
        "skillsathi_practice",
        (await import("zod")).z.toJSONSchema(schema, { unrepresentable: "any" }),
      );
    }
  } catch {
    return json({ error: "Could not reach Sarvam AI." }, 502);
  }

  const text = await upstream.text();
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return json({ error: "Sarvam returned an unreadable response." }, 502);
  }
  if (!upstream.ok) return json({ error: "Adaptive generation failed.", status: upstream.status }, upstream.status === 429 ? 429 : 502);

  const choices = payload as { choices?: Array<{ message?: { content?: string } }> };
  const content = choices.choices?.[0]?.message?.content;
  if (!content) return json({ error: "Adaptive generation returned no content." }, 502);
  let parsedContent: unknown;
  try {
    const cleaned = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsedContent = JSON.parse(cleaned);
  } catch {
    return json({ error: "Adaptive generation returned malformed JSON." }, 502);
  }

  if (action === "reteach") {
    const parsed = ReteachResponseSchema.safeParse(parsedContent);
    if (!parsed.success) return json({ error: "Adaptive reteaching failed validation." }, 502);
    return json(parsed.data);
  }
  const parsed = PracticeResponseSchema.safeParse(parsedContent);
  if (!parsed.success) return json({ error: "Personalized practice failed validation." }, 502);
  return json(parsed.data);
}
