"use client";

import { Mic, RotateCcw, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { copy } from "./lib/copy";
import { useLearningLanguage } from "./lib/learning-history";

type Props = {
  languageCode: string;
  variant?: "topic" | "roadmap";
  labels: {
    ask: string;
    tap: string;
    languages: string;
  };
  onTranscript: (transcript: string) => void;
  onDetectedLanguage?: (code: string | null) => void;
};

const LIMIT_SECONDS = 30;

function preferredMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function baseMimeType(mimeType: string) {
  return mimeType.split(";")[0].trim().toLowerCase();
}

function filenameForMimeType(mimeType: string) {
  switch (baseMimeType(mimeType)) {
    case "audio/mp4":
    case "audio/x-m4a":
      return "recording.m4a";
    case "audio/ogg":
    case "audio/opus":
      return "recording.ogg";
    case "audio/mpeg":
    case "audio/mp3":
      return "recording.mp3";
    case "audio/wav":
    case "audio/x-wav":
    case "audio/wave":
      return "recording.wav";
    default:
      return "recording.webm";
  }
}

export function VoiceInput({ languageCode, variant = "topic", labels, onTranscript, onDetectedLanguage }: Props) {
  const langIndex = useLearningLanguage();
  const uiLabels = copy[langIndex] ?? copy[0];
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(Array(24).fill(3));
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const lastBlobRef = useRef<Blob | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const animationRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const recordingStartedAtRef = useRef<number | null>(null);
  const recordingDurationRef = useRef(0);
  const requestRef = useRef(false);
  const vadSpeechDetectedRef = useRef(false);
  const vadSilenceStartedAtRef = useRef<number | null>(null);
  const vadSpeechFramesRef = useRef(0);
  const vadNoiseFloorRef = useRef<number | null>(null);
  const vadCalibrationUntilRef = useRef(0);
  const vadSmoothedLevelRef = useRef(0);

  function cleanupTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      void audioContextRef.current?.close();
      cleanupTracks();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function replacePreview(blob: Blob) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const nextUrl = URL.createObjectURL(blob);
    previewUrlRef.current = nextUrl;
    setPreviewUrl(nextUrl);
  }

  function dismissPreview() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
  }

  async function start() {
    setError(null);
    if (typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined" ||
        typeof AudioContext === "undefined") {
      setError(uiLabels.micUnsupported);
      return;
    }
    if (requestRef.current) return;
    requestRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      stream.getTracks().forEach((track) => {
        track.addEventListener(
          "ended",
          () => {
            if (recorderRef.current?.state === "recording") {
              setError(uiLabels.micInterrupted);
              stop();
            }
          },
          { once: true },
        );
      });
      const mimeType = preferredMimeType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const recorderMimeType = recorder.mimeType || "audio/webm";
        if (!chunksRef.current.length) {
          setError(uiLabels.micNoAudio);
          cleanupTracks();
          return;
        }
        const blob = new Blob(chunksRef.current, { type: recorderMimeType });
        if (!blob.size) {
          setError(uiLabels.micNoAudio);
          cleanupTracks();
          return;
        }
        replacePreview(blob);
        void transcribe(blob, recordingDurationRef.current);
        cleanupTracks();
      };
      recorder.start(250);
      recordingStartedAtRef.current = performance.now();
      recordingDurationRef.current = 0;
      vadSpeechDetectedRef.current = false;
      vadSilenceStartedAtRef.current = null;
      vadSpeechFramesRef.current = 0;
      vadNoiseFloorRef.current = null;
      vadCalibrationUntilRef.current = performance.now() + 700;
      vadSmoothedLevelRef.current = 0;
      setSeconds(0);
      setRecording(true);

      const context = new AudioContext();
      audioContextRef.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 64;
      const source = context.createMediaStreamSource(stream);
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        analyser.getByteFrequencyData(data);
        const next = Array.from({ length: 24 }, (_, index) => {
          const value = data[Math.floor(index * data.length / 24)] ?? 0;
          return Math.max(3, Math.min(30, 3 + value / 8));
        });
        setLevels(next);

        const rawLevel = data.reduce((sum, value) => sum + value, 0) / Math.max(1, data.length);
        vadSmoothedLevelRef.current =
          vadSmoothedLevelRef.current * 0.72 + rawLevel * 0.28;
        const level = vadSmoothedLevelRef.current;
        const now = performance.now();

        if (vadNoiseFloorRef.current === null) {
          vadNoiseFloorRef.current = rawLevel;
        } else if (now < vadCalibrationUntilRef.current) {
          vadNoiseFloorRef.current =
            vadNoiseFloorRef.current * 0.7 + rawLevel * 0.3;
        }

        const noiseFloor = vadNoiseFloorRef.current ?? rawLevel;
        const speechThreshold =
          noiseFloor + Math.max(12, noiseFloor * 0.28);

        if (!vadSpeechDetectedRef.current) {
          if (now >= vadCalibrationUntilRef.current) {
            if (level > speechThreshold) {
              vadSpeechFramesRef.current += 1;
              if (vadSpeechFramesRef.current >= 3) {
                vadSpeechDetectedRef.current = true;
                vadSilenceStartedAtRef.current = null;
              }
            } else {
              vadSpeechFramesRef.current = 0;
              vadNoiseFloorRef.current =
                noiseFloor * 0.985 + rawLevel * 0.015;
            }
          }

          if (recordingStartedAtRef.current !== null &&
              now - recordingStartedAtRef.current >= 10_000) {
            cancel(true);
            return;
          }
        } else {
          if (level > speechThreshold) {
            vadSilenceStartedAtRef.current = null;
            vadNoiseFloorRef.current =
              noiseFloor * 0.995 + rawLevel * 0.005;
          } else if (vadSilenceStartedAtRef.current === null) {
            vadSilenceStartedAtRef.current = now;
            vadNoiseFloorRef.current =
              noiseFloor * 0.985 + rawLevel * 0.015;
          } else if (now - vadSilenceStartedAtRef.current >= 1800) {
            stop();
            return;
          }
        }

        if (recordingStartedAtRef.current !== null &&
            now - recordingStartedAtRef.current >= 30_000) {
          stop();
          return;
        }
        animationRef.current = requestAnimationFrame(draw);
      };
      draw();

      timerRef.current = setInterval(() => {
        if (recordingStartedAtRef.current !== null) {
          setSeconds(
            Math.min(
              LIMIT_SECONDS,
              Math.floor((performance.now() - recordingStartedAtRef.current) / 1000),
            ),
          );
        }
      }, 250);
    } catch (caught) {
      const domError = caught as DOMException;
      if (domError?.name === "NotAllowedError") setError(uiLabels.micPermissionDenied);
      else if (domError?.name === "NotFoundError") setError(uiLabels.micNotFound);
      else setError(uiLabels.micStartFailed);
      cleanupTracks();
    } finally {
      requestRef.current = false;
    }
  }

  function stop() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    if (recordingStartedAtRef.current !== null) {
      recordingDurationRef.current = Math.max(
        1,
        Math.round((performance.now() - recordingStartedAtRef.current) / 1000),
      );
      setSeconds(recordingDurationRef.current);
    }
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false);
  }

  function cancel(noSpeech = false) {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (animationRef.current) cancelAnimationFrame(animationRef.current);
    animationRef.current = null;
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.onstop = null;
      recorderRef.current.stop();
    }
    chunksRef.current = [];
    if (noSpeech) setError(uiLabels.micNoSpeech);
    setRecording(false);
    setLevels(Array(24).fill(3));
    cleanupTracks();
  }

  async function transcribe(blob: Blob, duration = recordingDurationRef.current) {
    if (requestRef.current || transcribing) return;
    lastBlobRef.current = blob;
    requestRef.current = true;
    setTranscribing(true);
    setError(null);
    try {
      const body = new FormData();
      if (!blob.size) throw new Error("The recording contained no audio data.");
      body.append("file", new File([blob], filenameForMimeType(blob.type), { type: blob.type }));
      body.append("language_code", languageCode);
      body.append("duration", String(duration));
      const response = await fetch("/api/transcribe", { method: "POST", body });
      const payload = await response.json() as {
        transcript?: string;
        language_code?: string;
        error?: string;
        diagnostics?: unknown;
      };
      if (!response.ok) {
        const diagnostic = payload.diagnostics ? ` ${JSON.stringify(payload.diagnostics)}` : "";
        throw new Error(`${payload.error ?? "Transcription failed."}${diagnostic}`);
      }
      if (!payload.transcript) throw new Error("No speech was detected.");
      onTranscript(payload.transcript);
      onDetectedLanguage?.(payload.language_code ?? null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : uiLabels.micTranscriptionFailed);
    } finally {
      requestRef.current = false;
      setTranscribing(false);
    }
  }

  return (
    <div className={`voice-input voice-input-${variant}`}>
      {recording ? (
        <div className="recording-panel" aria-live="polite">
          <div className="recording-top">
            <span className="recording-dot" aria-hidden="true" />
            <strong>Recording {seconds}s / {LIMIT_SECONDS}s</strong>
            <div className="waveform" aria-label="Live microphone audio level">
              {levels.map((level, index) => <i key={index} style={{ height: `${level}px` }} />)}
            </div>
          </div>
          <div className="recording-actions">
            <button type="button" className="voice-action stop" onClick={stop}><Square size={15} /> {uiLabels.voiceStop}</button>
            <button type="button" className="voice-action" onClick={() => cancel()}><X size={16} /> {uiLabels.voiceCancel}</button>
          </div>
        </div>
      ) : (
        <div className="topic-voice-controls">
          <button type="button" data-tour="voice-microphone" className="microphone-button" onClick={() => void start()} disabled={transcribing} aria-label={labels.ask}>
            <Mic size={20} />
          </button>
          <button type="button" data-tour="voice-microphone" className="mobile-voice-button" onClick={() => void start()} disabled={transcribing} aria-label={labels.ask}>
            <span className="mobile-voice-icon"><Mic size={22} /></span>
            <span className="mobile-voice-text">
              <strong>{labels.ask}</strong>
              <small>{labels.tap}</small>
            </span>
          </button>
          <span className="voice-language-support">{labels.languages}</span>
        </div>
      )}
      {transcribing && <p className="voice-status" role="status">{uiLabels.voiceTranscribing}</p>}
      {process.env.NODE_ENV === "development" && previewUrl && (
        <div className="voice-preview">
          <audio controls src={previewUrl} />
          <div className="voice-preview-actions">
            <a href={previewUrl} download={`recording${filenameForMimeType(preferredMimeType()).replace("recording", "")}`}>{uiLabels.voiceDownloadRecording}</a>
            <button type="button" onClick={dismissPreview}>{uiLabels.voiceClearPreview}</button>
          </div>
        </div>
      )}
      {process.env.NODE_ENV !== "development" && previewUrl && (
        <div className="voice-preview">
          <audio controls src={previewUrl} />
          <button type="button" onClick={dismissPreview}>{uiLabels.voiceClearPreview}</button>
        </div>
      )}
      {error && (
        <div className="voice-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => lastBlobRef.current && void transcribe(lastBlobRef.current, recordingDurationRef.current)} disabled={!lastBlobRef.current}><RotateCcw size={15} /> {uiLabels.voiceRetry}</button>
        </div>
      )}
    </div>
  );
}
