export const SUPPORTED_SARVAM_AUDIO_TYPES = new Set([
  "audio/webm",
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/x-m4a",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mpeg",
  "audio/mp3",
  "audio/aac",
  "audio/flac",
]);

export function normalizeAudioMimeType(mimeType: string) {
  return mimeType.split(";")[0].trim().toLowerCase();
}

export function sarvamFilenameForMimeType(mimeType: string) {
  const normalized = normalizeAudioMimeType(mimeType);
  if (normalized === "audio/mp4" || normalized === "audio/x-m4a") return "recording.m4a";
  if (normalized === "audio/ogg" || normalized === "audio/opus") return "recording.ogg";
  if (normalized === "audio/mpeg" || normalized === "audio/mp3") return "recording.mp3";
  if (normalized === "audio/wav" || normalized === "audio/x-wav" || normalized === "audio/wave") return "recording.wav";
  if (normalized === "audio/aac") return "recording.aac";
  if (normalized === "audio/flac") return "recording.flac";
  return "recording.webm";
}

export function reconstructSarvamFile(audio: Blob, filename: string) {
  const normalizedMimeType = normalizeAudioMimeType(audio.type);
  if (!SUPPORTED_SARVAM_AUDIO_TYPES.has(normalizedMimeType)) {
    throw new Error("Unsupported audio format.");
  }
  return new File([audio], filename, { type: normalizedMimeType });
}

export function buildSarvamSpeechForm(audio: Blob, filename: string, languageCode: string) {
  const file = reconstructSarvamFile(audio, filename);
  const form = new FormData();
  form.append("file", file);
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", languageCode);
  return form;
}
