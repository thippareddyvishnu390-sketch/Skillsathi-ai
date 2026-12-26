import assert from "node:assert/strict";
import test from "node:test";

import {
  buildSarvamSpeechForm,
  normalizeAudioMimeType,
} from "../app/lib/sarvam-speech.ts";

test("Sarvam upstream multipart normalizes parameterized WebM MIME type", () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const audio = new Blob([bytes], { type: "audio/webm;codecs=opus" });
  const form = buildSarvamSpeechForm(audio, "recording.webm", "en-IN");
  const file = form.get("file");

  assert.equal(normalizeAudioMimeType(audio.type), "audio/webm");
  assert.equal(file.type, "audio/webm");
  assert.equal(file.name, "recording.webm");
  assert.equal(file.size, bytes.length);
  assert.equal(form.get("model"), "saaras:v4");
  assert.equal(form.get("mode"), "transcribe");
  assert.equal(form.get("language_code"), "en-IN");
});
