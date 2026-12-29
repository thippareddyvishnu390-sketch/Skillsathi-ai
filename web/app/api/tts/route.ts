import { NextRequest } from "next/server";
import { reservePublicApiRequest } from "../../lib/public-api-limit";

export const runtime = "nodejs";

const LANGUAGES = new Set(["en-IN", "hi-IN", "te-IN"]);

const SPEAKERS = new Set([
  "shubh_enhi_ads",
  "simran_en_customer",
  "ishita_hi_ads",
]);

const MAX_TEXT = 3500;

function json(body: object, status = 200) {
  return Response.json(body, { status });
}

function sanitizedError(text: string) {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const error = parsed.error;

    if (typeof error === "string") {
      return { message: error };
    }

    if (error && typeof error === "object") {
      const value = error as Record<string, unknown>;

      return {
        message:
          typeof value.message === "string"
            ? value.message
            : undefined,

        code:
          typeof value.code === "string"
            ? value.code
            : undefined,

        request_id:
          typeof parsed.request_id === "string"
            ? parsed.request_id
            : typeof value.request_id === "string"
              ? value.request_id
              : undefined,
      };
    }

    return {
      message:
        typeof parsed.message === "string"
          ? parsed.message
          : undefined,

      request_id:
        typeof parsed.request_id === "string"
          ? parsed.request_id
          : undefined,
    };
  } catch {
    return {
      message: text.slice(0, 300) || "Unparseable upstream response",
    };
  }
}

export async function POST(request: NextRequest) {
  if (!reservePublicApiRequest(request, 30)) {
    return json(
      { error: "Too many voice requests. Please wait and retry." },
      429,
    );
  }

  const apiKey = process.env.SARVAM_API_KEY?.trim();

  if (!apiKey) {
    return json(
      { error: "Speech synthesis is not configured." },
      500,
    );
  }

  let body: {
    text?: unknown;
    language_code?: unknown;
    speaker?: unknown;
    pace?: unknown;
  };

  try {
    body = await request.json();

    if (!body || typeof body !== "object") {
      return json({ error: "Invalid request." }, 400);
    }
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const text =
    typeof body.text === "string" ? body.text.trim() : "";

  const languageCode =
    typeof body.language_code === "string"
      ? body.language_code
      : "";

  const speaker =
    typeof body.speaker === "string"
      ? body.speaker
      : "shubh_enhi_ads";

  const pace =
    typeof body.pace === "number" ? body.pace : 1;

  if (!text) {
    return json({ error: "Text is required." }, 400);
  }

  if (text.length > MAX_TEXT) {
    return json(
      {
        error: `Text exceeds the ${MAX_TEXT}-character HTTP stream limit.`,
      },
      413,
    );
  }

  if (!LANGUAGES.has(languageCode)) {
    return json({ error: "Unsupported language." }, 400);
  }

  if (!SPEAKERS.has(speaker)) {
    return json({ error: "Unsupported speaker." }, 400);
  }

  if (!Number.isFinite(pace) || pace < 0.5 || pace > 2) {
    return json({ error: "Invalid pace." }, 400);
  }

  // Request audio from Sarvam Bulbul.
  const requestAudio = async () => {
    const response = await fetch(
      "https://api.sarvam.ai/text-to-speech/stream",
      {
        method: "POST",

        headers: {
          "api-subscription-key": apiKey,
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          text,
          language_code: languageCode,
          model: "bulbul:v4-flash",
          speaker,
          pace,
          speech_sample_rate: 24000,
          output_audio_codec: "mp3",
        }),

        signal: AbortSignal.timeout(35_000),
      },
    );

    return {
      response,
      audio: response.ok
        ? await response.arrayBuffer()
        : null,
    };
  };

  let upstreamResponse: globalThis.Response;
  let bytes: ArrayBuffer | null;

  try {
    const first = await requestAudio().catch(() => null);

    // Retry once for temporary failures or empty audio.
    if (
      !first ||
      [500, 502, 503, 504].includes(first.response.status) ||
      (first.response.ok && !first.audio?.byteLength)
    ) {
      if (first && !first.response.ok) {
        await first.response.body?.cancel().catch(() => {});
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 1000),
      );

      const retry = await requestAudio();

      upstreamResponse = retry.response;
      bytes = retry.audio;
    } else {
      upstreamResponse = first.response;
      bytes = first.audio;
    }
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "TimeoutError"
    ) {
      return json(
        { error: "Sarvam speech synthesis timed out." },
        504,
      );
    }

    return json(
      { error: "Could not reach the speech service." },
      502,
    );
  }

  if (!upstreamResponse.ok) {
    const upstreamText = await upstreamResponse
      .text()
      .catch(() => "");

    const upstreamError = sanitizedError(upstreamText);

    const diagnostics =
      process.env.NODE_ENV === "development"
        ? {
            upstream_status: upstreamResponse.status,
            upstream_error: upstreamError,
            request_id: upstreamError.request_id,
            model: "bulbul:v4-flash",
            speaker,
            language_code: languageCode,
            text_length: text.length,
            api_key_configured: Boolean(apiKey),
          }
        : undefined;

    if (
      upstreamResponse.status === 401 ||
      upstreamResponse.status === 403
    ) {
      return json(
        {
          error: "Sarvam authentication failed.",
          ...(diagnostics ? { diagnostics } : {}),
        },
        502,
      );
    }

    if (upstreamResponse.status === 402) {
      return json(
        {
          error: "Sarvam credits are insufficient.",
          ...(diagnostics ? { diagnostics } : {}),
        },
        402,
      );
    }

    if (upstreamResponse.status === 429) {
      return json(
        {
          error: "Sarvam rate limit reached.",
          ...(diagnostics ? { diagnostics } : {}),
        },
        429,
      );
    }

    return json(
      {
        error:
          upstreamError.message ||
          "Sarvam speech synthesis failed.",
        ...(diagnostics ? { diagnostics } : {}),
      },
      upstreamResponse.status === 400 ? 400 : 502,
    );
  }

  if (!bytes?.byteLength) {
    return json(
      { error: "Sarvam returned empty audio." },
      502,
    );
  }

  return new Response(bytes, {
    headers: {
      "Content-Type": upstreamResponse.headers
        .get("Content-Type")
        ?.startsWith("audio/")
        ? upstreamResponse.headers.get("Content-Type")!
        : "audio/mpeg",

      "Cache-Control": "private, max-age=300",
    },
  });
}