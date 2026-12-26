import { createHash, createHmac, randomBytes } from "node:crypto";
import { NextRequest } from "next/server";
import { reservePublicApiRequest } from "../../../lib/public-api-limit";

export const runtime = "nodejs";

const MAX_BYTES = 4 * 1024 * 1024;

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function ownerSecret() {
  return process.env.SARVAM_API_KEY?.trim() || "skillsathi-document-session";
}

function ownerToken(jobId: string) {
  const nonce = randomBytes(9).toString("base64url");
  const payload = Buffer.from(`${jobId}.${nonce}`).toString("base64url");
  const signature = createHmac("sha256", ownerSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export async function POST(request: NextRequest) {
  if (!reservePublicApiRequest(request, 8)) {
    return json({ error: "Too many document submissions. Please wait and retry." }, 429);
  }
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) return json({ error: "Document parsing is not configured." }, 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Invalid document upload." }, 400);
  }

  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) return json({ error: "Choose a non-empty PDF." }, 400);
  if (file.size > MAX_BYTES) return json({ error: "PDFs are limited to 4 MB." }, 413);
  if (file.type !== "application/pdf" && !(file instanceof File && file.name.toLowerCase().endsWith(".pdf"))) {
    return json({ error: "Only PDF documents are supported." }, 415);
  }
  const language = String(form.get("language") ?? "en-IN");
  if (!["en-IN", "hi-IN", "te-IN", "indic"].includes(language)) return json({ error: "Unsupported document language." }, 400);

  const upstream = new FormData();
  upstream.append("file", file, file instanceof File && file.name ? file.name : "document.pdf");
  upstream.append("language", language);
  upstream.append("output_format", "json");
  upstream.append("content_type", "printed");
  upstream.append("digital_text", "true");

  const bytes = await file.arrayBuffer();
  const idempotencyKey = createHash("sha256").update(Buffer.from(bytes)).update(`:${language}`).digest("hex").slice(0, 36);
  let response: globalThis.Response;
  try {
    response = await fetch("https://api.sarvam.ai/doc-ai/v1/job/parse", {
      method: "POST",
      headers: { "api-subscription-key": apiKey, "Idempotency-Key": idempotencyKey },
      body: upstream,
      signal: AbortSignal.timeout(35_000),
    });
  } catch {
    return json({ error: "Could not reach document parsing." }, 502);
  }
  const text = await response.text();
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return json({ error: "Document parser returned an unreadable response." }, 502);
  }
  if (!response.ok) {
    const data = payload as { message?: string; detail?: string; code?: string; request_id?: string };
    return json({ error: data.message || data.detail || "Document submission failed.", code: data.code, request_id: data.request_id }, response.status === 400 ? 400 : 502);
  }
  const data = payload as { job_id?: string; status?: string };
  if (!data.job_id) return json({ error: "Document parser did not return a job ID." }, 502);
  return json({ job_id: data.job_id, status: data.status ?? "pending", owner_token: ownerToken(data.job_id) });
}
