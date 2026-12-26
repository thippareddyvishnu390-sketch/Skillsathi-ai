import { NextRequest } from "next/server";
import { verifyDocumentOwnerToken } from "../../../../lib/doc-owner";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await context.params;
  const token = request.headers.get("x-document-owner");
  if (!verifyDocumentOwnerToken(jobId, token)) {
    return Response.json({ error: "Forbidden document job." }, { status: 403 });
  }
  const apiKey = process.env.SARVAM_API_KEY?.trim();
  if (!apiKey) return Response.json({ error: "Document parsing is not configured." }, { status: 503 });
  const response = await fetch(`https://api.sarvam.ai/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`, {
    headers: { "api-subscription-key": apiKey },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  if (!response.ok) {
    let payload: unknown;
    try { payload = JSON.parse(text); } catch { payload = { message: "Results request failed." }; }
    const data = payload as { message?: string; detail?: string; code?: string; request_id?: string };
    return Response.json({ error: data.message || data.detail || "Results request failed.", code: data.code, request_id: data.request_id }, { status: response.status });
  }
  try { return Response.json(JSON.parse(text), { status: 200, headers: { "Cache-Control": "no-store" } }); }
  catch { return Response.json({ error: "Results response was unreadable." }, { status: 502 }); }
}
