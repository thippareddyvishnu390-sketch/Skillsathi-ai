"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Atom,
  BookOpen,
  BookmarkCheck,
  Brain,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  Code2,
  Database,
  GraduationCap,
  Globe,
  LayoutDashboard,
  Lightbulb,
  LoaderCircle,
  Menu,
  Orbit,
  Play,
  Rocket,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { lessons } from "./data";
import { Art, Highlight } from "./art";
import { Button } from "./button";
import { GeneratedLessonView, type StudioSectionId } from "./generated-lesson";
import { VoiceInput } from "./voice-input";
import { VoiceTeacher } from "./voice-teacher";
import { RoadmapStudio } from "./roadmap-studio";
import { copy } from "./lib/copy";
import {
  saveLearningLanguage,
  saveLearningHistory,
  saveSampleCompletions,
  useLearningHistory,
  useLearningLanguage,
  useSampleCompletions,
  type LearningRecord,
} from "./lib/learning-history";
import {
  LessonErrorSchema,
  lessonDifficulties,
  lessonLanguages,
  LessonResponseSchema,
  type LearningMode,
  type LessonDifficulty,
  type Lesson,
} from "./lib/lesson-schema";

const colors = ["#bcf584", "#ffabd1", "#82e5e2", "#ffdc67", "#bca9ff"];
const categories = [
  { key: "categoryAI", topic: "artificial intelligence", icon: Brain },
  { key: "categoryML", topic: "machine learning", icon: TrendingUp },
  { key: "categoryProgramming", topic: "programming fundamentals", icon: Code2 },
  { key: "categoryWeb", topic: "web development", icon: Globe },
  { key: "categoryData", topic: "data science", icon: Database },
  { key: "categoryCareer", topic: "career skills", icon: BriefcaseBusiness },
  { key: "categoryBusiness", topic: "business and finance", icon: Rocket },
  { key: "categoryScience", topic: "science and technology", icon: Atom },
  { key: "categoryAnything", topic: "a surprising science fact", icon: Lightbulb },
] as const;

function LoadingLesson({ labels }: { labels: (typeof copy)[number] }) {
  return (
    <section className="loading-panel box" aria-live="polite" aria-busy="true">
      <span className="loading-mark">
        <Sparkles aria-hidden="true" />
      </span>
      <div>
        <h2>{labels.loadingTitle}</h2>
        <p>{labels.loadingText}</p>
      </div>
      <div className="loading-bars" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </section>
  );
}

export default function Home() {
  const [view, show] = useState("home");
  const lang = useLearningLanguage();
  const [topic, type] = useState("");
  const [mode, setMode] = useState<LearningMode>("visual-lesson");
  const [difficulty, setDifficulty] = useState<LessonDifficulty>("beginner");
  const [error, report] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [busy, load] = useState(false);
  const [open, toggle] = useState(false);
  const [step, move] = useState(0);
  const sampleDone = useSampleCompletions();
  const history = useLearningHistory();
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);
  const ACTIVE_SESSION_KEY = "skillsathi.active-learning-session";
  const [previewStep, setPreviewStep] = useState(0);
  const labels = copy[lang] ?? copy[0];
  const selectedLanguage = lessonLanguages[lang] ?? lessonLanguages[0];
  const activeRecord = history.find((record) => record.id === activeRecordId);
  const t = (value: string) => value.split("|")[lang] ?? value.split("|")[0];

  function go(nextStep: number) {
    move(nextStep);
  }

  function persistHistory(next: LearningRecord[]) {
    const saved = saveLearningHistory(next);
    setStorageWarning(saved ? null : labels.storageWarning);
    return saved;
  }

  async function generateLesson(
    requestedTopic = topic,
    requestedMode = mode,
  ) {
    const normalizedTopic = requestedTopic.trim();
    if (!normalizedTopic) {
      report("Enter a topic to learn.");
      return;
    }

    type(normalizedTopic);
    report(null);
    setStorageWarning(null);
    load(true);
    try {
      const response = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: normalizedTopic,
          language: selectedLanguage,
          mode: requestedMode,
          difficulty,
        }),
      });
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        report("The lesson service returned an unreadable response. Please retry.");
        return;
      }

      if (!response.ok) {
        const errorResponse = LessonErrorSchema.safeParse(payload);
        report(
          errorResponse.success
            ? errorResponse.data.error
            : "Lesson generation failed. Please retry.",
        );
        return;
      }

      const lessonResponse = LessonResponseSchema.safeParse(payload);
      if (!lessonResponse.success) {
        report("The lesson service returned an invalid lesson. Please retry.");
        return;
      }

      const lesson = lessonResponse.data.lesson;
      const record: LearningRecord = {
        id: crypto.randomUUID(),
        topic: normalizedTopic,
        language: selectedLanguage,
        mode: requestedMode,
        lesson,
        createdAt: new Date().toISOString(),
        answered: 0,
        correct: 0,
        quizQuestionCount: 10,
        completed: false,
        bookmarked: false,
        quizAnswers: {},
      };
      const next = [record, ...history.filter((entry) => entry.topic !== normalizedTopic)].slice(0, 50);
      persistHistory(next);
      setActiveLesson(lesson);
      setActiveRecordId(record.id);
      show("generated");
      window.history.pushState(null, "", `#lesson-session-${record.id}`);
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({ recordId: record.id }));
      window.scrollTo(0, 0);
    } catch {
      report("Could not reach the lesson service. Check your connection and retry.");
    } finally {
      load(false);
    }
  }

  function openSavedLesson(record: LearningRecord) {
    setActiveLesson(record.lesson);
    setActiveRecordId(record.id);
    type(record.topic);
    setMode(record.mode);
    show("generated");
    window.history.pushState(null, "", `#lesson-session-${record.id}`);
    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({ recordId: record.id }));
    window.scrollTo(0, 0);
  }

  function updateProgress(progress: {
    answered: number;
    correct: number;
    completed: boolean;
    quizQuestionCount: 10 | 15 | 20;
    quizAnswers: Record<string, number>;
  }) {
    if (!activeRecordId) return;
    persistHistory(
      history.map((record) =>
        record.id === activeRecordId
          ? { ...record, ...progress }
          : record,
      ),
    );
  }

  function toggleBookmark() {
    if (!activeRecordId) return;
    persistHistory(
      history.map((record) =>
        record.id === activeRecordId
          ? { ...record, bookmarked: !record.bookmarked }
          : record,
      ),
    );
  }

  useEffect(() => {
    let lastHandledHash = "";
    let initialized = false;
    function route() {
      const hash = location.hash.slice(1);
      const hashChanged = hash !== lastHandledHash;
      if (hash.startsWith("lesson-session-")) {
        const session = hash.slice("lesson-session-".length);
        const [recordId] = session.split(":");
        const record = history.find((item) => item.id === recordId);
        if (record) {
          setActiveLesson((current) => {
            if (current && JSON.stringify(current) === JSON.stringify(record.lesson)) return current;
            return record.lesson;
          });
          setActiveRecordId((current) => current === record.id ? current : record.id);
          type((current) => current === record.topic ? current : record.topic);
          setMode((current) => current === record.mode ? current : record.mode);
          show((current) => current === "generated" ? current : "generated");
        } else {
          show((current) => current === "home" ? current : "home");
        }
      } else {
        const nextView = /^(dashboard|completed|roadmap|lesson[0-3])$/.test(hash) ? hash : "home";
        show((current) => current === nextView ? current : nextView);
      }
      setRestoringSession((current) => current ? false : current);
      toggle(false);
      go(0);
      load(false);
      report(null);
      if (!initialized || hashChanged) {
        initialized = true;
        requestAnimationFrame(() => {
          const target = document.getElementById(hash);
          if (target && !hash.startsWith("lesson-session-") && !/^(dashboard|completed|roadmap|lesson[0-3])$/.test(hash)) {
            target.scrollIntoView({ behavior: "smooth" });
          } else if (!hash.startsWith("lesson-session-")) {
            window.scrollTo(0, 0);
          }
        });
      }
      lastHandledHash = hash;
    }
    route();
    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", route);
    return () => {
      window.removeEventListener("hashchange", route);
      window.removeEventListener("popstate", route);
    };
  }, [history]);

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        toggle(false);
        document.querySelector<HTMLButtonElement>(".mobile")?.focus();
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  const isDashboard = view === "dashboard" || view === "completed";
  const sampleId = Number(view.at(-1)) || 0;
  const sampleLesson = lessons[sampleId];
  const previewLesson = lessons[2];

  if (view === "roadmap") {
    return (
      <main lang={["en", "te", "hi"][lang]}>
        <header>
          <div className="wrap header-inner">
            <a href="#home" className="brand flex items-center">
              <span className="logo"><BookOpen size={25} /></span>
              SkillSathi <b>AI</b>
            </a>
            <label className="language">
              <Globe size={19} />
              <select
                id="global-language-select"
                data-tour="language-select"
                aria-label={labels.language}
                value={lang}
                onChange={(event) => {
                  saveLearningLanguage(Number(event.target.value));
                }}
              >
                <option value="0">English</option>
                <option value="1">తెలుగు</option>
                <option value="2">हिन्दी</option>
              </select>
              <ChevronDown size={16} />
            </label>
            <button type="button" className="tour-nav-button" onClick={() => window.dispatchEvent(new CustomEvent("skillsathi:start-tour", { detail: { kind: "roadmap" } }))}>{labels.takeTour}</button>
          </div>
        </header>
        <section className="wrap roadmap-page">
          <h1>{labels.roadmapPageTitle}</h1>
          <p>{labels.roadmapPageText}</p>
          <RoadmapStudio
            initialLanguage={selectedLanguage}
            onContinue={(topic) => void generateLesson(topic)}
          />
        </section>
      </main>
    );
  }

  return (
    <>
      {restoringSession && <div className="session-restoring" role="status">Restoring session…</div>}
      <header>
        <div className="wrap header-inner">
          <a href="#home" className="brand flex items-center">
            <span className="logo"><BookOpen size={25} strokeWidth={2.6} /></span>
            SkillSathi <b>AI</b>
          </a>
          <nav className={open ? "open" : ""} onClick={() => toggle(false)}>
            <a href="#home" className={view === "home" ? "active" : ""}>{labels.home}</a>
            <a href="#explore">{labels.explore}</a>
            <Link href="/documents" data-tour="nav-documents">Documents</Link>
            <a href="#roadmap-intro" data-tour="nav-roadmap">{labels.roadmap}</a>
            <a href="#voice">{labels.voice}</a>
            <button type="button" className="tour-nav-button" onClick={(event) => {
              event.stopPropagation();
              toggle(false);
              window.setTimeout(() => {
                window.dispatchEvent(new CustomEvent("skillsathi:start-tour", { detail: { kind: "main" } }));
              }, 220);
            }}>{labels.takeTour}</button>
          </nav>
          <div className="header-actions">
            <label className="language">
              <Globe size={19} />
              <select
                id="global-language-select"
                data-tour="language-select"
                aria-label={labels.language}
                value={lang}
                onChange={(event) => {
                  saveLearningLanguage(Number(event.target.value));
                }}
              >
                <option value="0">English</option>
                <option value="1">తెలుగు</option>
                <option value="2">हिन्दी</option>
              </select>
              <ChevronDown size={16} />
            </label>
            <Button asChild>
              <a href="#dashboard" data-tour="nav-dashboard" aria-label={labels.dashboard}>
                <LayoutDashboard size={19} />
                <span className="dashText">{labels.dashboard}</span>
              </a>
            </Button>
            <button className="mobile" data-tour="mobile-menu" aria-label="Menu" aria-expanded={open} onClick={() => toggle(!open)}>
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>

      <main lang={["en", "te", "hi"][lang]} aria-busy={restoringSession}>
        {!restoringSession && (
          view === "generated" && activeLesson ? (
          <GeneratedLessonView
            key={activeRecordId ?? "generated"}
            lesson={activeLesson}
            labels={labels}
            mode={mode}
            storageWarning={storageWarning}
            bookmarked={activeRecord?.bookmarked ?? false}
            onToggleBookmark={toggleBookmark}
            language={selectedLanguage}
            sourceLanguage={activeRecord?.language ?? selectedLanguage}
            savedAnswers={activeRecord?.quizAnswers ?? {}}
            savedQuizQuestionCount={activeRecord?.quizQuestionCount ?? 10}
            sessionKey={`skillsathi.learning-session:${activeRecordId}`}
            initialSection={(location.hash.split(":")[1] as StudioSectionId) || undefined}
            onNewSession={() => {
              if (activeRecordId) localStorage.removeItem(`skillsathi.learning-session:${activeRecordId}`);
              localStorage.removeItem(ACTIVE_SESSION_KEY);
              show("home");
              window.history.pushState(null, "", "#home");
              setActiveLesson(null);
              setActiveRecordId(null);
            }}
            onBack={() => {
              show("home");
              location.hash = "home";
            }}
            onProgress={updateProgress}
          />
        ) : isDashboard ? (
          <section className="wrap dashboard-page" data-tour="dashboard-section">
            <aside className="dashboard-nav">
              <a href="#dashboard" className={view === "dashboard" ? "yellow" : ""}><BookOpen /> {labels.dashboard}</a>
              <a href="#completed" className={view === "completed" ? "yellow" : ""}><GraduationCap /> {labels.completed}</a>
              <a href="#roadmap"><ArrowRight /> {labels.roadmap}</a>
            </aside>
            <div>
              <span className="eyebrow"><Sparkles size={16} /> Your learning, in one place</span>
              <h1>{view === "completed" ? labels.completed : labels.dashboard}</h1>
              <p className="dashboard-count">{history.length} saved {history.length === 1 ? "lesson" : "lessons"} · stored on this device</p>
              {storageWarning && <p className="lesson-storage-warning" role="alert">{storageWarning}</p>}
              {history.length === 0 ? (
                <div className="empty-state box">
                  <span className="empty-icon"><BookOpen size={34} /></span>
                  <h2>{labels.historyEmptyTitle}</h2>
                  <p>{labels.historyEmptyText}</p>
                  <Button asChild><a href="#home">{labels.finalAction}<ArrowRight /></a></Button>
                </div>
              ) : (
                <div className="history-list">
                  {history
                    .filter((record) => view !== "completed" || record.completed)
                    .map((record, index) => (
                      <button
                        className="history-row box"
                        key={record.id}
                        onClick={() => openSavedLesson(record)}
                        style={{ background: colors[index % colors.length] }}
                      >
                        <span className="history-icon"><BookOpen /></span>
                        <span className="history-info">
                          <strong>{record.lesson.title}</strong>
                          <small>{record.topic} · {record.language} · {new Date(record.createdAt).toLocaleDateString()}</small>
                          <small>{labels.progress}: {record.answered} answered · {record.correct} {labels.correctAnswers}</small>
                        </span>
                        <span className="history-status">
                          {record.bookmarked && <BookmarkCheck aria-label={labels.bookmarked} />}
                          {record.completed ? <Check aria-label={labels.completed} /> : <ArrowUpRight aria-hidden="true" />}
                        </span>
                      </button>
                    ))}
                  {view === "completed" && !history.some((record) => record.completed) && (
                    <div className="empty-state box">
                      <h2>{labels.historyEmptyTitle}</h2>
                      <p>{labels.historyEmptyText}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        ) : view.startsWith("lesson") ? (
          <section className="classroom wrap sample-classroom">
            <a href="#home#explore" className="inline-flex gap-2 mb-6" onClick={(event) => {
              event.preventDefault();
              location.hash = "home";
              setTimeout(() => document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" }), 0);
            }}>
              <ArrowRight className="rotate-180" /> {labels.backHome}
            </a>
            <p>Sample lesson · {labels.classroom}</p>
            <h2>{t(sampleLesson[0])}</h2>
            <div className="flex gap-2 my-6">
              {["1", "2", "3", "Quiz"].map((label, index) => (
                <button
                  key={label}
                  className={"step flex-1 " + (index <= step ? "yellow" : "plain")}
                  aria-current={step === index ? "step" : undefined}
                  onClick={() => go(index)}
                >{label}</button>
              ))}
            </div>
            <article className="box overflow-hidden bg-white">
              <div className="sample-art" style={{ background: colors[sampleId] }}>
                <Art id={sampleId} step={Math.min(step, 2)} />
              </div>
              <div className="p-6">
                <h3>{t(sampleLesson[step + 1])}</h3>
                {step === 3 && (
                  <div className="grid gap-3 mt-4">
                    {(sampleId % 2 ? [6, 5] : [5, 6]).map((answerIndex) => (
                      <Button
                        variant="plain"
                        key={answerIndex}
                        onClick={() => {
                          if (answerIndex === 5 && !sampleDone.includes(sampleId)) {
                            const next = [...sampleDone, sampleId];
                            saveSampleCompletions(next);
                          }
                          report(answerIndex === 5 ? "Correct!" : "Try again or review the steps.");
                        }}
                      >{t(sampleLesson[answerIndex])}</Button>
                    ))}
                    {error && <p role="status">{error}</p>}
                  </div>
                )}
                <div className="flex justify-between mt-6">
                  <Button variant="plain" disabled={!step} onClick={() => go(step - 1)}>{labels.back}</Button>
                  {step < 3 && <Button onClick={() => go(step + 1)}>{step === 2 ? labels.takeQuiz : labels.next}<ArrowRight size={18} /></Button>}
                  {step === 3 && sampleDone.includes(sampleId) && <Button asChild><a href="#completed">{labels.completed}<ArrowRight /></a></Button>}
                </div>
              </div>
            </article>
          </section>
        ) : (
          <>
            <section className="hero premium-hero">
              <div className="wrap relative hero-grid">
                <div className="hero-copy">
                  <div className="badge"><Sparkles size={16} fill="currentColor" /> {labels.heroTag}</div>
                  <h1>{labels.tagline.split(".")[0]}.<br /><Highlight>{labels.tagline.split(".").slice(1).join(".").trim()}</Highlight></h1>
                  <p>{labels.heroText}</p>
                  <div className="hero-proof">
                    <span><Check size={16} /> Your own topic</span>
                    <span><Check size={16} /> Interactive practice</span>
                  </div>
                </div>
                <div className="hero-illustration" aria-hidden="true">
                  <div className="hero-sun" />
                  <div className="hero-book"><BookOpen size={86} strokeWidth={1.4} /></div>
                  <span className="hero-orbit orbit-one" />
                  <span className="hero-orbit orbit-two" />
                  <span className="hero-sticker sticker-pink">IDEAS!</span>
                  <span className="hero-sticker sticker-lime">✦</span>
                  <span className="hero-sticker sticker-lavender">01 → 02 → 03</span>
                </div>
                <form
                  id="topic-form"
                  className="box lesson-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void generateLesson();
                  }}
                >
                  <label className="topic-label" htmlFor="learning-topic"><Lightbulb size={23} /> {labels.tryLabel}</label>
                  <div className="topic-entry">
                    <input
                      id="learning-topic"
                      data-tour="topic-input"
                      disabled={busy}
                      aria-label={labels.topicPlaceholder}
                      maxLength={120}
                      placeholder={labels.topicPlaceholder}
                      value={topic}
                      onChange={(event) => {
                        type(event.target.value);
                        report(null);
                      }}
                    />
                    <VoiceInput
                      languageCode={selectedLanguage === "Telugu" ? "te-IN" : selectedLanguage === "Hindi" ? "hi-IN" : "en-IN"}
                      labels={{
                        ask: labels.voiceAsk,
                        tap: labels.voiceTap,
                        languages: labels.voiceLanguages,
                      }}
                      onTranscript={(transcript) => {
                        type(transcript);
                        report(null);
                      }}
                      onDetectedLanguage={(code) => {
                        if (code === "te-IN") saveLearningLanguage(1);
                        else if (code === "hi-IN") saveLearningLanguage(2);
                        else if (code?.startsWith("en-")) saveLearningLanguage(0);
                      }}
                    />
                  </div>
                  <div className="mode-row" data-tour="learning-modes">
                    <span>{labels.modeLabel}</span>
                    <div className="mode-options" role="group" aria-label={labels.modeLabel}>
                      {([
                        ["visual-lesson", labels.visualMode],
                        ["quick-quiz", labels.quizMode],
                        ["flashcards", labels.flashcardMode],
                      ] as const).map(([value, text]) => (
                        <button
                          type="button"
                          aria-pressed={mode === value}
                          className={mode === value ? "mode-choice selected" : "mode-choice"}
                          key={value}
                          onClick={() => setMode(value)}
                        >
                          {value === "visual-lesson" ? <BookOpen size={16} /> : value === "quick-quiz" ? <GraduationCap size={16} /> : <Sparkles size={16} />}
                          {text}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="difficulty-row">
                    <label htmlFor="learning-difficulty">{labels.difficultyLabel}</label>
                    <select
                      id="learning-difficulty"
                      data-tour="difficulty-select"
                      disabled={busy}
                      value={difficulty}
                      onChange={(event) => {
                        const next = lessonDifficulties.find(
                          (value) => value === event.target.value,
                        );
                        if (next) setDifficulty(next);
                      }}
                    >
                      <option value="beginner">{labels.difficulty_beginner}</option>
                      <option value="intermediate">{labels.difficulty_intermediate}</option>
                      <option value="advanced">{labels.difficulty_advanced}</option>
                    </select>
                  </div>
                  <div className="lesson-submit-row">
                    <Button data-tour="generate-lesson" disabled={busy}>
                      {busy ? <><LoaderCircle className="animate-spin" /> {labels.generating}</> : <><Sparkles size={20} /> {labels.generate}</>}
                    </Button>
                  </div>
                </form>
                {error && (
                  <div className="hero-error" role="alert" aria-live="polite">
                    <span>{error}</span>
                    {topic.trim() && <Button variant="plain" disabled={busy} onClick={() => void generateLesson()}>{labels.retry}</Button>}
                  </div>
                )}
                {busy && <LoadingLesson labels={labels} />}
              </div>
            </section>

            <section id="explore" className="wrap blockSection categories-section" data-tour="explore-section">
              <div className="section-heading">
                <div><span className="eyebrow"><Sparkles size={16} /> Start anywhere</span><h2>{labels.categories}</h2></div>
                <p>{labels.categoriesText}</p>
              </div>
              <div className="category-grid">
                {categories.map((category, index) => {
                  const Icon = category.icon;
                  return (
                    <button
                      className="category-card box"
                      key={category.key}
                      style={{ background: colors[index % colors.length] }}
                      disabled={busy}
                      onClick={() => void generateLesson(category.topic)}
                    >
                      <span className="category-icon"><Icon size={25} /></span>
                      <strong>{labels[category.key]}</strong>
                      <span className="category-action">{labels.categoryAction}<ArrowUpRight size={17} /></span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="wrap blockSection preview-section">
              <div className="preview-copy">
                <span className="eyebrow"><Play size={15} /> Sample preview · prewritten</span>
                <h2>{labels.preview}</h2>
                <p>{labels.previewText}</p>
                <ol className="preview-steps">
                  {[labels.previewStep1, labels.previewStep2, labels.previewStep3].map((text, index) => (
                    <li className={previewStep === index ? "preview-step active" : "preview-step"} key={text} onClick={() => setPreviewStep(index)}>
                      <button aria-current={previewStep === index ? "step" : undefined}>{`0${index + 1}`}</button>{text}
                    </li>
                  ))}
                </ol>
                <Button asChild><a href="#topic-form" onClick={(event) => { event.preventDefault(); document.getElementById("topic-form")?.scrollIntoView({ behavior: "smooth" }); document.getElementById("learning-topic")?.focus(); }}>{labels.generate}<ArrowRight /></a></Button>
              </div>
              <div className="preview-art box" style={{ background: colors[(previewStep + 2) % colors.length] }}>
                <span className="preview-caption">SAMPLE · {t(previewLesson[0])}</span>
                <Art id={2} step={previewStep} />
                <p>{t(previewLesson[previewStep + 1])}</p>
                <div className="preview-controls">
                  <button disabled={previewStep === 0} aria-label="Previous preview step" onClick={() => setPreviewStep((current) => Math.max(0, current - 1))}>←</button>
                  <span>0{previewStep + 1} / 03</span>
                  <button disabled={previewStep === 2} aria-label="Next preview step" onClick={() => setPreviewStep((current) => Math.min(2, current + 1))}>→</button>
                </div>
              </div>
            </section>

            <section id="roadmap-intro" className="wrap blockSection feature-split roadmap-section" data-tour="roadmap-preview">
              <div className="roadmap-graphic box">
                <span className="roadmap-graphic-title"><Rocket /> {labels.roadmapLearningGoal}</span>
                {[labels.roadmapFoundation, labels.roadmapPractice, labels.roadmapApply].map((item, index) => (
                  <div className="roadmap-step" key={item}><span>{`0${index + 1}`}</span><strong>{item}</strong><ArrowRight size={17} /></div>
                ))}
              </div>
              <div>
                <span className="eyebrow">{labels.roadmapPersonalized}</span>
                <h2>{labels.roadmapTitle}</h2>
                <p>{labels.roadmapText}</p>
                <Button asChild><a href="#roadmap" data-tour="roadmap-preview-action">{labels.roadmapGenerate}<ArrowRight /></a></Button>
              </div>
            </section>

            <section id="voice" className="wrap blockSection feature-split voice-section">
              <div>
                <span className="eyebrow">{labels.voice}</span>
                <h2>{labels.voiceTitle}</h2>
                <p>{labels.voiceText}</p>
                <Button asChild><a href="#topic-form" onClick={(event) => {
                  event.preventDefault();
                  document.getElementById("topic-form")?.scrollIntoView({ behavior: "smooth" });
                  document.getElementById("learning-topic")?.focus();
                }}><GraduationCap /> {labels.voiceStart}</a></Button>
              </div>
              <div className="voice-card box voice-card-functional" data-tour="bulbul-preview" aria-label="Voice learning preview">
                <VoiceTeacher
                  key={selectedLanguage}
                  text={
                    selectedLanguage === "Telugu"
                      ? "స్కిల్ సాథి AI కి స్వాగతం. వాయిస్ లెర్నింగ్ ఒక అంశాన్ని స్పష్టమైన వివరణగా వినిపిస్తుంది. ఒక విషయం ఎంచుకుని గమనంగా వినండి, అర్థం చేసుకున్నదాన్ని అభ్యసించండి."
                      : selectedLanguage === "Hindi"
                        ? "स्किलसाथी AI में आपका स्वागत है। वॉयस लर्निंग किसी विषय को स्पष्ट बोलकर समझाती है। एक विषय चुनें, ध्यान से सुनें और जो समझा उसे अभ्यास करें।"
                        : "Welcome to SkillSathi AI. Voice learning turns a topic into a clear spoken explanation. Choose a subject, listen carefully, and practice what you understood."
                  }
                  languageCode={({
                    English: "en-IN", Telugu: "te-IN", Hindi: "hi-IN",
                  } as const)[selectedLanguage]}
                  allowLanguageSelection
                  onLanguageChange={(languageCode) => {
                    const languageIndexByCode: Record<string, number> = {
                      "en-IN": 0, "te-IN": 1, "hi-IN": 2,
                    };
                    saveLearningLanguage(languageIndexByCode[languageCode] ?? 0);
                  }}
                />
              </div>
            </section>

            <section className="comparison-section blockSection">
              <div className="wrap">
                <span className="eyebrow">{labels.compareTitle}</span>
                <h2>{labels.compareTitle}</h2>
                <div className="comparison-grid">
                  <article className="comparison-panel old-panel box">
                    <span className="comparison-icon"><BookOpen /></span><h3>{labels.oldWay}</h3>
                    {[labels.old1, labels.old2, labels.old3].map((item) => <p key={item}><X size={18} /> {item}</p>)}
                  </article>
                  <article className="comparison-panel new-panel box">
                    <span className="comparison-icon"><Sparkles /></span><h3>{labels.newWay}</h3>
                    {[labels.new1, labels.new2, labels.new3].map((item) => <p key={item}><Check size={18} /> {item}</p>)}
                  </article>
                </div>
              </div>
            </section>

            <section className="wrap blockSection workflow-section">
              <span className="eyebrow">{labels.heroTag}</span>
              <h2>{labels.workflowTitle}</h2>
              <div className="workflow-grid">
                {[
                  [labels.workflow1, labels.workflow1Text, Lightbulb],
                  [labels.workflow2, labels.workflow2Text, Orbit],
                  [labels.workflow3, labels.workflow3Text, GraduationCap],
                  [labels.workflow4, labels.workflow4Text, Brain],
                ].map(([title, description, Icon], index) => {
                  const StepIcon = Icon as typeof Lightbulb;
                  return <article className="workflow-card" key={title as string}><span className="workflow-number">0{index + 1}</span><span className="workflow-icon"><StepIcon /></span><h3>{title as string}</h3><p>{description as string}</p></article>;
                })}
              </div>
            </section>

            <section id="how" className="wrap blockSection faq-section">
              <div><span className="eyebrow">{labels.howTitle}</span><h2>{labels.faqTitle}</h2></div>
              <div className="faq-list">
                {[
                  [labels.faq1, labels.faq1Text],
                  [labels.faq2, labels.faq2Text],
                  [labels.faq3, labels.faq3Text],
                  [labels.faq4, labels.faq4Text],
                ].map(([question, answerText]) => <details className="faq-item" key={question}><summary>{question}<ChevronDown size={19} /></summary><p>{answerText}</p></details>)}
              </div>
            </section>

            <section className="wrap final-cta box">
              <div><span className="eyebrow">{labels.heroTag}</span><h2>{labels.finalTitle}</h2><p>{labels.finalText}</p></div>
              <Button asChild><a href="#topic-form" onClick={(event) => { event.preventDefault(); document.getElementById("topic-form")?.scrollIntoView({ behavior: "smooth" }); document.getElementById("learning-topic")?.focus(); }}>{labels.finalAction}<ArrowRight /></a></Button>
              <span className="cta-sparkle" aria-hidden="true">✦</span>
            </section>
          </>
        )
        )}
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <a href="#home" className="brand flex items-center"><span className="logo"><BookOpen size={22} /></span>SkillSathi <b>AI</b></a>
          <p>{labels.footerText}</p>
          <div><a href="#explore">{labels.explore}</a><a href="#dashboard">{labels.dashboard}</a><a href="#how">FAQ</a></div>
        </div>
      </footer>
    </>
  );
}
