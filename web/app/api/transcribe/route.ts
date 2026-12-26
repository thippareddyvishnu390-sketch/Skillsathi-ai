import { NextRequest } from "next/server";
import { reservePublicApiRequest } from "../../lib/public-api-limit";
import {
  buildSarvamSpeechForm,
  normalizeAudioMimeType,
  sarvamFilenameForMimeType,
  SUPPORTED_SARVAM_AUDIO_TYPES,
} from "../../lib/sarvam-speech";

export const runtime = "nodejs";

const ALLOWED_TYPES = SUPPORTED_SARVAM_AUDIO_TYPES;
const MAX_BYTES = 5 * 1024 * 1024;
const LANGUAGE_CODES = new Set([
  "unknown", "en-IN", "hi-IN", "te-IN", "as-IN", "bn-IN", "gu-IN",
  "kn-IN", "kok-IN", "mai-IN", "ml-IN", "mni-IN", "mr-IN", "ne-IN",
  "od-IN", "pa-IN", "sa-IN", "sat-IN", "sd-IN", "ta-IN", "ur-IN",
]);

function json(body: object, status = 200) {
  return Response.json(body, { status });
}

function sanitizedUpstreamError(text: string) {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const error = parsed.error;
    if (typeof error === "string") return { message: error };
    if (error && typeof error === "object") {
      const value = error as Record<string, unknown>;
      return {
        message: typeof value.message === "string" ? value.message : undefined,
        code: typeof value.code === "string" ? value.code : undefined,
        request_id: typeof parsed.request_id === "string"
          ? parsed.request_id
          : typeof value.request_id === "string"
            ? value.request_id
            : undefined,
      };
    }
    return {
      message: typeof parsed.message === "string" ? parsed.message : undefined,
      code: typeof parsed.code === "string" ? parsed.code : undefined,
      request_id: typeof parsed.request_id === "string" ? parsed.request_id : undefined,
    };
  } catch {
    return { message: text.slice(0, 300) || "Unparseable upstream response" };
  }
}

export async function POST(request: NextRequest) {
  if (!reservePublicApiRequest(request, 20)) {
    return json({ error: "Too many transcription requests. Please wait and retry." }, 429);
  }
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) return json({ error: "Speech transcription is not configured." }, 500);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Invalid audio upload." }, 400);
  }

  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return json({ error: "The recording is empty. Please record again." }, 400);
  }
  if (file.size > MAX_BYTES) {
    return json({ error: "The recording is too large." }, 413);
  }

  const normalizedMimeType = normalizeAudioMimeType(file.type);
  const type = normalizedMimeType;
  if (!ALLOWED_TYPES.has(type)) {
    return json({ error: "Unsupported audio format." }, 415);
  }

  const languageCode = String(form.get("language_code") ?? "unknown");
  if (!LANGUAGE_CODES.has(languageCode)) {
    return json({ error: "Unsupported language." }, 400);
  }

  const incomingName = file instanceof File ? file.name : "";
  const filename = incomingName && /\.[a-z0-9]+$/i.test(incomingName)
    ? incomingName
    : sarvamFilenameForMimeType(type);
  const duration = String(form.get("duration") ?? "unknown");

  const upstream = buildSarvamSpeechForm(file, filename, languageCode);

  let upstreamResponse: globalThis.Response;
  try {
    upstreamResponse = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: { "api-subscription-key": apiKey },
      body: upstream,
      signal: AbortSignal.timeout(35_000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return json({ error: "Sarvam transcription timed out. Please retry." }, 504);
    }
    return json({ error: "Could not reach the transcription service. Check your network." }, 502);
  }

  const text = await upstreamResponse.text();
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return json({ error: "Sarvam returned an unreadable response." }, 502);
  }

  if (!upstreamResponse.ok) {
    const status = upstreamResponse.status;
    const upstreamError = sanitizedUpstreamError(text);
    const diagnostics = process.env.NODE_ENV === "development"
      ? {
          upstream_status: status,
          upstream_error: upstreamError,
          request_id: upstreamError.request_id,
          audio_mime_type: type,
          audio_filename: filename,
          audio_extension: filename.match(/\.[a-z0-9]+$/i)?.[0] ?? null,
          audio_file_size: file.size,
          recording_duration: duration,
          language_code: languageCode,
          model: "saaras:v4",
          mode: "transcribe",
          api_key_configured: Boolean(apiKey),
        }
      : undefined;
    if (status === 401 || status === 403) return json({ error: "Sarvam authentication failed. Check SARVAM_API_KEY.", ...(diagnostics ? { diagnostics } : {}) }, 502);
    if (status === 402) return json({ error: "Sarvam credits are insufficient.", ...(diagnostics ? { diagnostics } : {}) }, 402);
    if (status === 429) return json({ error: "Sarvam rate limit reached. Please wait and retry.", ...(diagnostics ? { diagnostics } : {}) }, 429);
    if (status === 400) return json({
      error: upstreamError.message || "Sarvam rejected the audio. Record a shorter, clearer clip.",
      ...(diagnostics ? { diagnostics } : {}),
    }, 400);
    return json({
      error: upstreamError.message || "Sarvam transcription failed. Please retry.",
      ...(diagnostics ? { diagnostics } : {}),
    }, 502);
  }

  const data = payload as { transcript?: string; language_code?: string | null };
  if (!data.transcript?.trim()) return json({ error: "No speech was detected. Please try again." }, 422);
  return json({ transcript: data.transcript.trim(), language_code: data.language_code ?? null });
}
