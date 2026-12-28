"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, LoaderCircle, Pause, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { copy } from "./lib/copy";
import { useLearningLanguage } from "./lib/learning-history";

type Props = {
  text: string;
  languageCode: "en-IN" | "hi-IN" | "te-IN";
  allowLanguageSelection?: boolean;
  onLanguageChange?: (languageCode: Props["languageCode"]) => void;
};

type CacheEntry = { url: string; blob: Blob };

const cache = new Map<string, CacheEntry>();
const CACHE_LIMIT = 12;
const VOICE_PREFS_KEY = "skillsathi.voice-preferences.v1";

function hash(value: string) {
  let hashValue = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hashValue ^= value.charCodeAt(index);
    hashValue = Math.imul(hashValue, 16777619);
  }
  return (hashValue >>> 0).toString(36);
}

function chunks(text: string, limit = 3500) {
  const result: string[] = [];
  let remaining = text.trim();
  while (remaining.length > limit) {
    const slice = remaining.slice(0, limit);
    const matches = [...slice.matchAll(/[.!?。！？]\s+/g)];
    const cut = matches.length ? matches[matches.length - 1].index! + matches[matches.length - 1][0].length : slice.lastIndexOf(" ");
    const end = cut > limit * 0.5 ? cut : limit;
    result.push(remaining.slice(0, end).trim());
    remaining = remaining.slice(end).trim();
  }
  if (remaining) result.push(remaining);
  return result;
}

export function VoiceTeacher({
  text,
  languageCode,
  allowLanguageSelection = false,
  onLanguageChange,
}: Props) {
  const languageIndex = useLearningLanguage();
  const labels = copy[languageIndex] ?? copy[0];
  const [open, setOpen] = useState(true);
  const [initialPrefs] = useState(() => {
    try {
      const prefs = JSON.parse(localStorage.getItem(VOICE_PREFS_KEY) ?? "null") as { speaker?: unknown; speed?: unknown; volume?: unknown } | null;
      return prefs && typeof prefs === "object" ? prefs : {};
    } catch { return {}; }
  });
  const [speaker, setSpeaker] = useState(
    typeof initialPrefs.speaker === "string" && initialPrefs.speaker !== "shubh"
      ? initialPrefs.speaker
      : "shubh_enhi_ads",
  );
  const [speed, setSpeed] = useState(typeof initialPrefs.speed === "number" && initialPrefs.speed > 0 ? initialPrefs.speed : 1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(typeof initialPrefs.volume === "number" && initialPrefs.volume >= 0 && initialPrefs.volume <= 1 ? initialPrefs.volume : 1);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ownUrlRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(VOICE_PREFS_KEY, JSON.stringify({ speaker, speed, volume }));
    } catch {}
  }, [speaker, speed, volume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => () => {
    abortRef.current?.abort();
    if (ownUrlRef.current) URL.revokeObjectURL(ownUrlRef.current);
  }, []);

  function releaseUrl(url: string | null) {
    if (url && ![...cache.values()].some((entry) => entry.url === url)) URL.revokeObjectURL(url);
  }

  async function generate() {
    if (!text.trim()) {
      setError("No readable section text is available.");
      return;
    }
    const model = speaker === "shubh" ? "bulbul:v3" : "bulbul:v4-flash";
    const key = hash(`${text}|${languageCode}|${speaker}|${model}|24000|${1}`);
    const cached = cache.get(key);
    if (cached) {
      ownUrlRef.current = cached.url;
      setAudioUrl(cached.url);
      setError(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const blobs: Blob[] = [];
      for (const chunk of chunks(text)) {
        if (controller.signal.aborted) return;
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: chunk, language_code: languageCode, speaker, pace: 1 }),
          signal: controller.signal,
        });
        if (!response.ok) {
          const payload = await response.json() as { error?: string; diagnostics?: unknown };
          const diagnostic = payload.diagnostics ? ` ${JSON.stringify(payload.diagnostics)}` : "";
          throw new Error(`${payload.error ?? "Speech generation failed."}${diagnostic}`);
        }
        blobs.push(await response.blob());
      }
      if (!blobs.length) throw new Error("No audio was returned.");
      const blob = new Blob(blobs, { type: blobs[0].type || "audio/mpeg" });
      const url = URL.createObjectURL(blob);
      cache.set(key, { url, blob });
      if (cache.size > CACHE_LIMIT) {
        const oldest = cache.keys().next().value as string | undefined;
        if (oldest) {
          const entry = cache.get(oldest);
          cache.delete(oldest);
          if (entry) URL.revokeObjectURL(entry.url);
        }
      }
      if (ownUrlRef.current && ![...cache.values()].some((entry) => entry.url === ownUrlRef.current)) {
        releaseUrl(ownUrlRef.current);
      }
      ownUrlRef.current = url;
      setAudioUrl(url);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setError(caught instanceof Error ? caught.message : "Speech generation failed.");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
    setLoading(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }

  const speakers = languageCode === "hi-IN"
    ? [
        ["shubh_enhi_ads", `Shubh — ${labels.voiceDefault}`],
        ["ishita_hi_ads", "Ishita — female"],
      ]
    : languageCode === "en-IN"
      ? [
          ["shubh_enhi_ads", `Shubh — ${labels.voiceDefault}`],
          ["simran_en_customer", "Simran — female / English"],
        ]
        : [["shubh_enhi_ads", `Shubh — ${labels.voiceDefault}`]];

  return (
    <section className="voice-teacher">
      <button type="button" data-tour="bulbul-voice" className="voice-teacher-toggle" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span>{labels.voiceListen}</span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="voice-teacher-body">
          <div className="voice-teacher-settings">
            <label>
              {labels.voiceLanguage}
              {allowLanguageSelection ? (
                <select
                  value={languageCode}
                  onChange={(event) => onLanguageChange?.(event.target.value as Props["languageCode"])}
                >
                  <option value="en-IN">English</option>
                  <option value="te-IN">తెలుగు</option>
                  <option value="hi-IN">हिन्दी</option>
                </select>
              ) : (
                <strong>{languageCode === "te-IN" ? "తెలుగు" : languageCode === "hi-IN" ? "हिन्दी" : "English"}</strong>
              )}
            </label>
            <label>
              {labels.voiceSpeaker}
              <select value={speaker} onChange={(event) => setSpeaker(event.target.value)}>
                {speakers.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>
              {labels.voiceSpeed}
              <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                {[0.75, 1, 1.25, 1.5, 2].map((value) => <option key={value} value={value}>{value}x</option>)}
              </select>
            </label>
          </div>
          <button type="button" className="voice-teacher-primary" onClick={() => void generate()} disabled={loading}>
            {loading ? <LoaderCircle className="animate-spin" /> : <Play />}
            {loading ? labels.voiceGenerating : audioUrl ? labels.voiceReplay : labels.voiceGenerate}
          </button>
          {error && <div className="voice-teacher-error" role="alert"><span>{error}</span><button type="button" onClick={() => void generate()}>{labels.voiceRetry}</button></div>}
          {audioUrl && (
            <div className="voice-player">
              <audio
                ref={audioRef}
                src={audioUrl}
                onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
                onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
                onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
                onEnded={() => { setCurrentTime(0); setPlaying(false); }}
                onPlay={() => { setError(null); setPlaying(true); }}
                onPause={() => setPlaying(false)}
              />
              <div className="voice-player-buttons">
                <button type="button" onClick={() => audioRef.current?.paused ? void audioRef.current.play() : audioRef.current?.pause()} aria-label={labels.voicePlayPause}>
                  {playing ? <Pause /> : <Play />}
                </button>
                <button type="button" onClick={() => { if (audioRef.current) audioRef.current.currentTime = 0; void audioRef.current?.play(); }}><RotateCcw /> {labels.voiceReplayAction}</button>
                <button type="button" onClick={stop}><Square /> {labels.voiceStop}</button>
                <button type="button" onClick={() => { if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10); }}>-10s</button>
                <button type="button" onClick={() => { if (audioRef.current) audioRef.current.currentTime = Math.min(duration, audioRef.current.currentTime + 10); }}>+10s</button>
              </div>
              <label className="voice-progress">
                <span>{Math.floor(currentTime)} / {Math.floor(duration)}s</span>
                <input
                  type="range"
                  min={0}
                  max={duration || 0}
                  step={0.1}
                  value={Math.min(currentTime, duration || 0)}
                  onChange={(event) => {
                    if (audioRef.current) audioRef.current.currentTime = Number(event.target.value);
                  }}
                />
              </label>
              <label className="voice-volume"><Volume2 /><input type="range" min={0} max={1} step={0.05} value={volume} onChange={(event) => setVolume(Number(event.target.value))} /></label>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
