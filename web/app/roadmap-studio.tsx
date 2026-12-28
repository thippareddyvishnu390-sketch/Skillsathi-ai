"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Check, LoaderCircle, Save } from "lucide-react";
import { RoadmapSchema, type Roadmap } from "./lib/roadmap-schema";
import { translateEducationalObject, type MayuraLanguage } from "./lib/mayura";
import { VoiceInput } from "./voice-input";
import { z } from "zod";

type Props = {
  initialLanguage: MayuraLanguage;
  onContinue: (topic: string) => void;
};

const STORAGE_KEY = "skillsathi.roadmaps.v1";
const ACTIVE_ROADMAP_KEY = "skillsathi.active-roadmap.v1";

const uiCopy = {
  English: {
    title: "Generate a personalized roadmap",
    goal: "Learning goal",
    goalPlaceholder: "For example, learn Java and build an inventory app",
    skillLevel: "Skill level",
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
    duration: "Target duration",
    twoWeeks: "2 weeks",
    oneMonth: "1 month",
    threeMonths: "3 months",
    sixMonths: "6 months",
    daily: "Daily study time",
    minutes15: "15 minutes",
    minutes30: "30 minutes",
    hour1: "1 hour",
    hours2: "2 hours",
    preferredLanguage: "Preferred language",
    generate: "Generate my roadmap",
    generating: "Generating roadmap…",
    personalized: "Personalized roadmap",
    save: "Save roadmap",
    module: "Module",
    completed: "Completed",
    markComplete: "Mark complete",
    minutesEstimated: "minutes estimated",
    prerequisites: "Prerequisites",
    none: "None",
    exercises: "Exercises",
    project: "Project",
    saved: "Saved roadmaps",
    goalError: "Enter a learning goal with at least 3 characters.",
    translateRoadmap: "Translate roadmap",
    translatingRoadmap: "Translating roadmap…",
    translationFailed: "Roadmap translation failed. The original roadmap is still shown.",
    speakGoal: "Speak your learning goal",
    voiceInstructions: "Tap the microphone, speak clearly, then review or edit the goal before generating.",
    voiceAsk: "Speak your learning goal",
    voiceTap: "Tap to speak",
    voiceLanguages: "English • Telugu • Hindi",
  },
  Telugu: {
    title: "వ్యక్తిగత అభ్యాస మార్గం రూపొందించండి",
    goal: "అభ్యాస లక్ష్యం",
    goalPlaceholder: "ఉదాహరణకు, Java నేర్చుకుని inventory app నిర్మించండి",
    skillLevel: "నైపుణ్య స్థాయి",
    beginner: "ప్రారంభకులు",
    intermediate: "మధ్యస్థ",
    advanced: "ఉన్నత",
    duration: "లక్ష్య కాలం",
    twoWeeks: "2 వారాలు",
    oneMonth: "1 నెల",
    threeMonths: "3 నెలలు",
    sixMonths: "6 నెలలు",
    daily: "రోజువారీ అధ్యయన సమయం",
    minutes15: "15 నిమిషాలు",
    minutes30: "30 నిమిషాలు",
    hour1: "1 గంట",
    hours2: "2 గంటలు",
    preferredLanguage: "ఇష్టపడే భాష",
    generate: "నా మార్గాన్ని రూపొందించండి",
    generating: "మార్గం రూపొందిస్తోంది…",
    personalized: "వ్యక్తిగత అభ్యాస మార్గం",
    save: "మార్గాన్ని సేవ్ చేయండి",
    module: "మాడ్యూల్",
    completed: "పూర్తయింది",
    markComplete: "పూర్తిగా గుర్తించండి",
    minutesEstimated: "నిమిషాలు అంచనా",
    prerequisites: "ముందస్తు అవసరాలు",
    none: "ఏమీ లేదు",
    exercises: "అభ్యాసాలు",
    project: "ప్రాజెక్ట్",
    saved: "సేవ్ చేసిన మార్గాలు",
    goalError: "కనీసం 3 అక్షరాలతో అభ్యాస లక్ష్యం నమోదు చేయండి.",
    translateRoadmap: "మార్గాన్ని అనువదించండి",
    translatingRoadmap: "మార్గం అనువదిస్తోంది…",
    translationFailed: "మార్గం అనువాదం విఫలమైంది. అసలు మార్గం చూపబడుతుంది.",
    speakGoal: "మీ అభ్యాస లక్ష్యాన్ని మాట్లాడండి",
    voiceInstructions: "మైక్రోఫోన్ నొక్కి స్పష్టంగా మాట్లాడండి, తర్వాత మార్గాన్ని రూపొందించడానికి ముందు లక్ష్యాన్ని చూసి సవరించండి.",
    voiceAsk: "మీ అభ్యాస లక్ష్యాన్ని మాట్లాడండి",
    voiceTap: "మాట్లాడడానికి నొక్కండి",
    voiceLanguages: "ఇంగ్లీష్ • తెలుగు • హిందీ",
  },
  Hindi: {
    title: "अपना व्यक्तिगत रोडमैप बनाएँ",
    goal: "सीखने का लक्ष्य",
    goalPlaceholder: "उदाहरण: Java सीखें और inventory app बनाएँ",
    skillLevel: "कौशल स्तर",
    beginner: "शुरुआती",
    intermediate: "मध्यवर्ती",
    advanced: "उन्नत",
    duration: "लक्ष्य अवधि",
    twoWeeks: "2 सप्ताह",
    oneMonth: "1 महीना",
    threeMonths: "3 महीने",
    sixMonths: "6 महीने",
    daily: "दैनिक अध्ययन समय",
    minutes15: "15 मिनट",
    minutes30: "30 मिनट",
    hour1: "1 घंटा",
    hours2: "2 घंटे",
    preferredLanguage: "पसंदीदा भाषा",
    generate: "मेरा रोडमैप बनाएँ",
    generating: "रोडमैप बन रहा है…",
    personalized: "व्यक्तिगत रोडमैप",
    save: "रोडमैप सेव करें",
    module: "मॉड्यूल",
    completed: "पूर्ण",
    markComplete: "पूर्ण चिन्हित करें",
    minutesEstimated: "मिनट अनुमानित",
    prerequisites: "पूर्व आवश्यकताएँ",
    none: "कोई नहीं",
    exercises: "अभ्यास",
    project: "प्रोजेक्ट",
    saved: "सेव किए गए रोडमैप",
    goalError: "कम से कम 3 अक्षरों का सीखने का लक्ष्य लिखें।",
    translateRoadmap: "रोडमैप का अनुवाद करें",
    translatingRoadmap: "रोडमैप का अनुवाद हो रहा है…",
    translationFailed: "रोडमैप अनुवाद विफल रहा। मूल रोडमैप अभी दिखाया गया है।",
    speakGoal: "अपना सीखने का लक्ष्य बोलें",
    voiceInstructions: "माइक टैप करें, स्पष्ट बोलें, फिर रोडमैप बनाने से पहले लक्ष्य देखें या संपादित करें।",
    voiceAsk: "अपना सीखने का लक्ष्य बोलें",
    voiceTap: "बोलने के लिए टैप करें",
    voiceLanguages: "अंग्रेज़ी • तेलुगु • हिन्दी",
  },
} as const;

type StoredRoadmap = {
  roadmap: Roadmap;
  completedModules: string[];
  goal: string;
  savedAt: string;
};

function loadSavedRoadmaps() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = z.array(z.object({
      roadmap: RoadmapSchema,
      completedModules: z.array(z.string()),
      goal: z.string(),
      savedAt: z.string(),
    })).safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function RoadmapStudio({ initialLanguage, onContinue }: Props) {
  const copy = uiCopy[initialLanguage as "English" | "Telugu" | "Hindi"] ?? uiCopy.English;
  const [initialActive] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(ACTIVE_ROADMAP_KEY) ?? "null");
      const parsed = z.object({ roadmap: RoadmapSchema, completedModules: z.array(z.string()), goal: z.string() }).safeParse(saved);
      return parsed.success ? parsed.data : null;
    } catch { return null; }
  });
  const [goal, setGoal] = useState(initialActive?.goal ?? "");
  const [skillLevel, setSkillLevel] = useState("Beginner");
  const [duration, setDuration] = useState("1 month");
  const [dailyMinutes, setDailyMinutes] = useState(30);
  const [language, setLanguage] = useState<MayuraLanguage>(initialLanguage);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(initialActive?.roadmap ?? null);
  const [completedModules, setCompletedModules] = useState<string[]>(initialActive?.completedModules ?? []);
  const [savedRoadmaps, setSavedRoadmaps] = useState<StoredRoadmap[]>(loadSavedRoadmaps);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [roadmapSourceLanguage, setRoadmapSourceLanguage] = useState<MayuraLanguage>(initialLanguage);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => setLanguage(initialLanguage), 0);
    return () => window.clearTimeout(timeout);
  }, [initialLanguage]);

  useEffect(() => {
    if (!roadmap) return;
    try {
      localStorage.setItem(ACTIVE_ROADMAP_KEY, JSON.stringify({ roadmap, completedModules, goal }));
    } catch {}
  }, [roadmap, completedModules, goal]);

  async function generate() {
    if (goal.trim().length < 3) {
      setError(copy.goalError);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: goal.trim(), skillLevel, duration, dailyMinutes, language }),
      });
      const payload = await response.json() as { roadmap?: Roadmap; error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Roadmap generation failed.");
      const parsed = RoadmapSchema.safeParse(payload.roadmap);
      if (!parsed.success) throw new Error("The roadmap returned by the service was invalid.");
      setRoadmap(parsed.data);
      setRoadmapSourceLanguage(language);
      setCompletedModules([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Roadmap generation failed.");
    } finally {
      setLoading(false);
    }
  }

  function persist(next: Roadmap, completed = completedModules) {
    const entry: StoredRoadmap = {
      roadmap: next,
      completedModules: completed,
      goal,
      savedAt: new Date().toISOString(),
    };
    const nextSaved = [entry, ...savedRoadmaps.filter((item) => item.goal !== goal)].slice(0, 10);
    setSavedRoadmaps(nextSaved);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSaved));
    } catch {
      setError("The roadmap could not be saved in this browser.");
    }
  }

  function toggleModule(moduleId: string) {
    const next = completedModules.includes(moduleId)
      ? completedModules.filter((id) => id !== moduleId)
      : [...completedModules, moduleId];
    setCompletedModules(next);
    if (roadmap) persist(roadmap, next);
  }

  function loadSaved(entry: StoredRoadmap) {
    setGoal(entry.goal);
    setRoadmap(entry.roadmap);
    setCompletedModules(entry.completedModules);
    setRoadmapSourceLanguage(language);
  }

  async function translateRoadmap() {
    if (!roadmap || roadmapSourceLanguage === language) return;
    setTranslating(true);
    setError(null);
    try {
      const translated = await translateEducationalObject(
        roadmap,
        roadmapSourceLanguage,
        language,
      );
      const parsed = RoadmapSchema.safeParse(translated);
      if (!parsed.success) throw new Error("Invalid translated roadmap.");
      setRoadmap(parsed.data);
      setRoadmapSourceLanguage(language);
    } catch {
      setError(copy.translationFailed);
    } finally {
      setTranslating(false);
    }
  }

  const progress = roadmap?.modules.length
    ? Math.round((completedModules.length / roadmap.modules.length) * 100)
    : 0;

  return (
    <div className="roadmap-studio">
      <section className="roadmap-generator box">
        <div className="roadmap-tour-heading">
          <h2>{copy.title}</h2>
          <button type="button" className="studio-back" onClick={() => window.dispatchEvent(new CustomEvent("skillsathi:start-tour", { detail: { kind: "roadmap" } }))}>{initialLanguage === "Telugu" ? "టూర్ తీసుకోండి" : initialLanguage === "Hindi" ? "टूर लें" : "Take a Tour"}</button>
        </div>
        <div className="roadmap-form-grid">
          <label className="roadmap-goal">{copy.goal}
            <input data-tour="roadmap-goal" value={goal} maxLength={180} onChange={(event) => setGoal(event.target.value)} placeholder={copy.goalPlaceholder} />
          </label>
          <div className="roadmap-goal-voice">
            <strong>{copy.speakGoal}</strong>
            <p>{copy.voiceInstructions}</p>
            <VoiceInput
              variant="roadmap"
              languageCode={language === "Telugu" ? "te-IN" : language === "Hindi" ? "hi-IN" : "en-IN"}
              labels={{ ask: copy.voiceAsk, tap: copy.voiceTap, languages: copy.voiceLanguages }}
              onTranscript={(transcript) => setGoal(transcript.slice(0, 180))}
            />
          </div>
          <label>{copy.skillLevel}
            <select value={skillLevel} onChange={(event) => setSkillLevel(event.target.value)}>
              <option value="Beginner">{copy.beginner}</option><option value="Intermediate">{copy.intermediate}</option><option value="Advanced">{copy.advanced}</option>
            </select>
          </label>
          <label>{copy.duration}
            <select value={duration} onChange={(event) => setDuration(event.target.value)}>
              <option value="2 weeks">{copy.twoWeeks}</option><option value="1 month">{copy.oneMonth}</option><option value="3 months">{copy.threeMonths}</option><option value="6 months">{copy.sixMonths}</option>
            </select>
          </label>
          <label>{copy.daily}
            <select value={dailyMinutes} onChange={(event) => setDailyMinutes(Number(event.target.value))}>
              <option value={15}>{copy.minutes15}</option><option value={30}>{copy.minutes30}</option><option value={60}>{copy.hour1}</option><option value={120}>{copy.hours2}</option>
            </select>
          </label>
          <label>{copy.preferredLanguage}
            <select data-tour="roadmap-language" value={language} onChange={(event) => setLanguage(event.target.value as typeof language)}>
              <option value="English">{initialLanguage === "Telugu" ? "ఇంగ్లీష్" : initialLanguage === "Hindi" ? "अंग्रेज़ी" : "English"}</option>
              <option value="Telugu">{initialLanguage === "Telugu" ? "తెలుగు" : initialLanguage === "Hindi" ? "तेलुगु" : "Telugu"}</option>
              <option value="Hindi">{initialLanguage === "Telugu" ? "హిందీ" : initialLanguage === "Hindi" ? "हिन्दी" : "Hindi"}</option>
            </select>
          </label>
        </div>
        {error && <p className="roadmap-error" role="alert">{error}</p>}
        <button type="button" className="roadmap-primary" onClick={() => void generate()} disabled={loading}>
          {loading ? <><LoaderCircle className="animate-spin" /> {copy.generating}</> : <>{copy.generate} <ArrowRight /></>}
        </button>
        {roadmap && <button type="button" className="studio-back" onClick={() => {
          setRoadmap(null);
          setCompletedModules([]);
          setGoal("");
          try { localStorage.removeItem(ACTIVE_ROADMAP_KEY); } catch {}
        }}>Start new roadmap</button>}
      </section>

      {roadmap && (
        <section className="roadmap-results">
          <div className="roadmap-results-heading">
            <div>
              <span className="eyebrow">{copy.personalized}</span>
              <h2>{roadmap.title}</h2>
              <p>{roadmap.summary}</p>
            </div>
            <div className="roadmap-progress" aria-label={`${progress}% complete`}>
              <strong>{progress}%</strong>
              <progress value={progress} max={100} />
              {roadmapSourceLanguage !== language && (
                <button type="button" onClick={() => void translateRoadmap()} disabled={translating}>
                  {translating ? copy.translatingRoadmap : copy.translateRoadmap}
                </button>
              )}
              <button type="button" onClick={() => persist(roadmap)}><Save /> {copy.save}</button>
            </div>
          </div>
          <div className="roadmap-modules">
            {roadmap.modules.map((module, index) => (
              <article className={`roadmap-module ${completedModules.includes(module.id) ? "completed" : ""}`} key={module.id}>
                <div className="roadmap-module-heading">
                  <span>{copy.module} {index + 1}</span>
                  <button type="button" aria-pressed={completedModules.includes(module.id)} onClick={() => toggleModule(module.id)}>
                    <Check /> {completedModules.includes(module.id) ? copy.completed : copy.markComplete}
                  </button>
                </div>
                <h3>{module.title}</h3>
                <p>{module.description}</p>
                <small>{module.estimatedMinutes} {copy.minutesEstimated} · {copy.prerequisites}: {module.prerequisites.join(", ") || copy.none}</small>
                <div className="roadmap-subtopics">
                  {module.subtopics.map((subtopic) => (
                    <button type="button" key={subtopic.id} onClick={() => onContinue(subtopic.title)}>
                      <strong>{subtopic.title}</strong>
                      <span>{subtopic.estimatedMinutes} min <ArrowRight /></span>
                    </button>
                  ))}
                </div>
                <div className="roadmap-module-details">
                  <p><strong>{copy.exercises}:</strong> {module.exercises.join(" · ")}</p>
                  <p><strong>{copy.project}:</strong> {module.project}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {savedRoadmaps.length > 0 && (
        <section className="saved-roadmaps">
          <h3>{copy.saved}</h3>
          {savedRoadmaps.map((entry) => (
            <button type="button" key={`${entry.goal}-${entry.savedAt}`} onClick={() => loadSaved(entry)}>
              <strong>{entry.roadmap.title}</strong><span>{entry.goal}</span>
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
