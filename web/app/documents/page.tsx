"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, LoaderCircle, Upload } from "lucide-react";
import Link from "next/link";
import { GeneratedLessonView } from "../generated-lesson";
import { copy } from "../lib/copy";
import { LessonResponseSchema, type Lesson } from "../lib/lesson-schema";
import { translateTexts, type MayuraLanguage } from "../lib/mayura";
import { saveLearningLanguage, useLearningLanguage } from "../lib/learning-history";

type ParsedBlock = { text: string; heading: string };
const DOCUMENT_SESSION_KEY = "skillsathi.document-session.v1";

function collectText(value: unknown, depth = 0): ParsedBlock[] {
  if (depth > 8 || value == null) return [];
  if (typeof value === "string") {
    const text = value.trim();
    return text ? [{ text, heading: "" }] : [];
  }
  if (Array.isArray(value)) return value.flatMap((item) => collectText(item, depth + 1));
  if (typeof value === "object") {
    const object = value as Record<string, unknown>;
    const tag = typeof object.layout_tag === "string" ? object.layout_tag : "";
    const direct = typeof object.text === "string"
      ? object.text
      : typeof object.content === "string"
        ? object.content
        : typeof object.markdown === "string"
          ? object.markdown
          : "";
    const heading = /heading|title/i.test(tag) ? direct : "";
    const nested = direct ? [] : Object.values(object).flatMap((item) => collectText(item, depth + 1));
    return direct ? [{ text: direct, heading }] : nested;
  }
  return [];
}

export default function DocumentsPage() {
  const langIndex = useLearningLanguage();
  const labels = copy[langIndex] ?? copy[0];
  const globalLanguage = (["English", "Telugu", "Hindi"] as const)[langIndex] ?? "English";
  const [file, setFile] = useState<File | null>(null);
  const language = globalLanguage;
  const documentLanguage = langIndex === 1 ? "te-IN" : langIndex === 2 ? "hi-IN" : "en-IN";
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [status, setStatus] = useState("Choose a PDF");
  const [error, setError] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<ParsedBlock[]>([]);
  const [displayBlocks, setDisplayBlocks] = useState<ParsedBlock[]>([]);
  const [translatingBlocks, setTranslatingBlocks] = useState(false);
  const [translationError, setTranslationError] = useState<string|null>(null);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const cancelRef = useRef(false);
  const submitRef = useRef(false);

  const topicOptions = Array.from(new Set([
    ...blocks
      .map((block) => block.heading.trim())
      .filter((topic): topic is string => topic.length > 0),
    ...blocks
      .slice(0, 12)
      .map((block) => block.text.slice(0, 120).trim())
      .filter((topic): topic is string => topic.length > 0),
  ])).slice(0, 30);

  useEffect(() => () => { cancelRef.current = true; }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(DOCUMENT_SESSION_KEY) ?? "null");
        if (saved && typeof saved === "object") {
          const restoredBlocks = (saved as { blocks?: unknown }).blocks;
          const restoredTopic = (saved as { selectedTopic?: unknown }).selectedTopic;
          const restoredLesson = (saved as { lesson?: unknown }).lesson;
          const restoredJobId = (saved as { jobId?: unknown }).jobId;
          const restoredOwnerToken = (saved as { ownerToken?: unknown }).ownerToken;
          if (Array.isArray(restoredBlocks)) {
            setBlocks(restoredBlocks as ParsedBlock[]);
            setDisplayBlocks(restoredBlocks as ParsedBlock[]);
          }
          if (typeof restoredTopic === "string") setSelectedTopic(restoredTopic);
          if (restoredLesson) {
            const parsedLesson = LessonResponseSchema.safeParse({ lesson: restoredLesson });
            if (parsedLesson.success) setLesson(parsedLesson.data.lesson);
          }
          if (!restoredLesson && typeof restoredJobId === "string" && typeof restoredOwnerToken === "string") {
            void (async () => {
              setSubmitting(true);
              setStatus("Resuming document processing…");
              try {
                const started = Date.now();
                let statusPayload: { status?: string; error?: string };
                do {
                  if (Date.now() - started > 5 * 60 * 1000) throw new Error("Document processing timed out.");
                  const statusResponse = await fetch(`/api/documents/${encodeURIComponent(restoredJobId)}/status`, {
                    headers: { "x-document-owner": restoredOwnerToken },
                    cache: "no-store",
                  });
                  statusPayload = await statusResponse.json() as { status?: string; error?: string };
                  if (!statusResponse.ok) throw new Error(statusPayload.error ?? "Could not resume document processing.");
                  if (["failed", "rejected", "expired"].includes(statusPayload.status ?? "")) throw new Error(`Document processing ${statusPayload.status}.`);
                  if (["completed", "partially_completed"].includes(statusPayload.status ?? "")) break;
                  setStatus(`Processing: ${statusPayload.status ?? "pending"}`);
                  await new Promise((resolve) => window.setTimeout(resolve, 2000));
                } while (cancelRef.current === false);
                if (["completed", "partially_completed"].includes(statusPayload.status ?? "")) {
                  const resultsResponse = await fetch(`/api/documents/${encodeURIComponent(restoredJobId)}/results`, {
                    headers: { "x-document-owner": restoredOwnerToken },
                    cache: "no-store",
                  });
                  const resultsPayload = await resultsResponse.json() as unknown;
                  if (!resultsResponse.ok) throw new Error("Could not fetch resumed document results.");
                  const extracted = collectText(resultsPayload).filter((block) => block.text.length > 0).slice(0, 500);
                  if (!extracted.length) throw new Error("No usable text was returned.");
                  setBlocks(extracted);
                  setDisplayBlocks(extracted);
                  setSelectedTopic(extracted.find((block) => block.heading)?.heading || extracted[0]?.text.slice(0, 120) || "");
                  setStatus(`Ready — ${extracted.length} text blocks`);
                }
              } catch (caught) {
                setError(caught instanceof Error ? caught.message : "Could not resume document processing.");
              } finally {
                setSubmitting(false);
              }
            })();
          }
        }
      } catch {
        localStorage.removeItem(DOCUMENT_SESSION_KEY);
      } finally {
        setSessionReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    try {
      if (blocks.length || lesson) {
        const existing = JSON.parse(localStorage.getItem(DOCUMENT_SESSION_KEY) ?? "{}") as Record<string, unknown>;
        localStorage.setItem(DOCUMENT_SESSION_KEY, JSON.stringify({ ...existing, blocks, selectedTopic, lesson }));
      }
    } catch {}
  }, [blocks, selectedTopic, lesson, sessionReady]);

  const translateExtracted = useCallback(async () => {
    if (!blocks.length) return;
    const source = (documentLanguage === "te-IN" ? "Telugu" : documentLanguage === "hi-IN" ? "Hindi" : "English") as MayuraLanguage;
    setTranslatingBlocks(true);
    setTranslationError(null);
    try {
      const strings = blocks.flatMap((block) => [block.heading, block.text].filter(Boolean));
      const translated = await translateTexts(strings, source, language);
      let index = 0;
      setDisplayBlocks(blocks.map((block) => ({
        heading: block.heading ? translated[index++] : "",
        text: translated[index++],
      })));
    } catch {
      setDisplayBlocks(blocks);
      setTranslationError("Translation failed. The original document text is still shown.");
    } finally {
      setTranslatingBlocks(false);
    }
  }, [blocks, documentLanguage, language]);

  useEffect(() => {
    if (!blocks.length) return;
    if ((documentLanguage === "en-IN" && language === "English") ||
        (documentLanguage === "te-IN" && language === "Telugu") ||
        (documentLanguage === "hi-IN" && language === "Hindi")) {
      return;
    } else {
      const timeout = window.setTimeout(() => { void translateExtracted(); }, 0);
      return () => window.clearTimeout(timeout);
    }
  }, [blocks, language, documentLanguage, translateExtracted]);

  async function submitDocument() {
    if (!file || submitRef.current) return;
    submitRef.current = true;
    cancelRef.current = false;
    setSubmitting(true);
    setError(null);
    setBlocks([]);
    setDisplayBlocks([]);
    setStatus("Submitting document…");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", documentLanguage);
      const submitResponse = await fetch("/api/documents/parse", { method: "POST", body: form });
      const submitPayload = await submitResponse.json() as { job_id?: string; owner_token?: string; error?: string };
      if (!submitResponse.ok || !submitPayload.job_id || !submitPayload.owner_token) {
        throw new Error(submitPayload.error ?? "Document submission failed.");
      }
      const { job_id: jobId, owner_token: ownerToken } = submitPayload;
      try {
        localStorage.setItem(DOCUMENT_SESSION_KEY, JSON.stringify({ jobId, ownerToken }));
      } catch {}
      const started = Date.now();
      let terminal = false;
      while (!terminal && !cancelRef.current) {
        if (Date.now() - started > 5 * 60 * 1000) throw new Error("Document processing timed out.");
        await new Promise((resolve) => setTimeout(resolve, 2000));
        if (cancelRef.current) return;
        const statusResponse = await fetch(`/api/documents/${encodeURIComponent(jobId)}/status`, { headers: { "x-document-owner": ownerToken }, cache: "no-store" });
        const statusPayload = await statusResponse.json() as { status?: string; error?: string };
        if (!statusResponse.ok) throw new Error(statusPayload.error ?? "Could not read document status.");
        setStatus(`Processing: ${statusPayload.status ?? "pending"}`);
        terminal = ["completed", "partially_completed", "failed", "rejected"].includes(statusPayload.status ?? "");
        if (terminal && ["failed", "rejected"].includes(statusPayload.status ?? "")) throw new Error(`Document processing ${statusPayload.status}.`);
      }
      if (cancelRef.current) return;
      setStatus("Fetching extracted text…");
      const resultsResponse = await fetch(`/api/documents/${encodeURIComponent(jobId)}/results`, { headers: { "x-document-owner": ownerToken }, cache: "no-store" });
      const resultsPayload = await resultsResponse.json() as unknown;
      if (!resultsResponse.ok) throw new Error((resultsPayload as { error?: string }).error ?? "Could not fetch document results.");
      const extracted = collectText(resultsPayload).filter((block) => block.text.length > 0).slice(0, 500);
      if (!extracted.length) throw new Error("No usable text was returned by the document parser.");
      setBlocks(extracted);
      setDisplayBlocks(extracted);
      setStatus(`Ready — ${extracted.length} text blocks`);
      setSelectedTopic(extracted.find((block) => block.heading)?.heading || extracted[0]?.text.slice(0, 120) || "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Document processing failed.");
      setStatus("Document processing failed");
    } finally {
      submitRef.current = false;
      setSubmitting(false);
    }
  }

  async function generateLesson() {
    if (!selectedTopic.trim() || !blocks.length) return;
    setSubmitting(true);
    setError(null);
    try {
      const chapterIndex = blocks.findIndex((block) => block.heading === selectedTopic || block.text === selectedTopic);
      const context = blocks.slice(Math.max(0, chapterIndex), Math.max(chapterIndex + 1, chapterIndex + 35))
        .map((block) => block.heading ? `Heading: ${block.heading}\n${block.text}` : block.text)
        .join("\n\n")
        .slice(0, 6000);
      const response = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: selectedTopic.slice(0, 120),
          language,
          difficulty,
          mode: "visual-lesson",
          documentContext: context,
        }),
      });
      const payload = await response.json() as unknown;
      const parsed = LessonResponseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) throw new Error((payload as { error?: string }).error ?? "Lesson generation failed.");
      setLesson(parsed.data.lesson);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Lesson generation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  if (lesson) {
    return (
      <main className="document-learning-page">
        <div className="document-studio-actions">
          <button type="button" className="studio-back" onClick={() => setLesson(null)}><ArrowLeft /> {labels.documentBackToDocument}</button>
        </div>
        <GeneratedLessonView
          lesson={lesson}
          onBack={() => setLesson(null)}
          labels={copy[language === "English" ? 0 : language === "Telugu" ? 1 : 2]}
          mode="visual-lesson"
          onProgress={() => {}}
          storageWarning={null}
          bookmarked={false}
          onToggleBookmark={() => {}}
          language={language}
          sourceLanguage={language}
          savedAnswers={{}}
          savedQuizQuestionCount={10}
          documentContext={blocks.slice(0, 35).map((block) => block.text).join("\n").slice(0, 6000)}
        />
      </main>
    );
  }

  return (
    <main className="document-learning-page wrap">
      <Link href="/" className="studio-back"><ArrowLeft /> {labels.documentBackHome}</Link>
      <button type="button" className="studio-back" onClick={() => window.dispatchEvent(new CustomEvent("skillsathi:start-tour", { detail: { kind: "documents" } }))}>{labels.documentTour}</button>
      <section className="document-hero box">
        <span className="eyebrow"><FileText /> {labels.documentStudio}</span>
        <h1>{labels.documentHeroTitle}</h1>
        <p>{labels.documentHeroText}</p>
      </section>
      <section className="document-card box" data-tour="document-content">
        <label className="document-upload">
          <Upload />
          <span>{file ? file.name : labels.documentChoosePdf}</span>
          <input type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <div className="document-settings">
          <label>{labels.documentLanguage}<select data-tour="document-settings" value={documentLanguage} onChange={(event) => saveLearningLanguage(event.target.value === "te-IN" ? 1 : event.target.value === "hi-IN" ? 2 : 0)}><option value="en-IN">English</option><option value="te-IN">తెలుగు</option><option value="hi-IN">हिन्दी</option></select></label>
          <label>{labels.documentLessonLanguage}<select data-tour="document-language" value={language} onChange={(event) => saveLearningLanguage(event.target.value === "Telugu" ? 1 : event.target.value === "Hindi" ? 2 : 0)}><option value="English">English</option><option value="Telugu">తెలుగు</option><option value="Hindi">हिन्दी</option></select></label>
          <label>{labels.documentDifficulty}<select value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}><option value="beginner">{labels.difficulty_beginner}</option><option value="intermediate">{labels.difficulty_intermediate}</option><option value="advanced">{labels.difficulty_advanced}</option></select></label>
        </div>
        <div className="document-actions">
          <button type="button" className="document-primary" disabled={!file || submitting} onClick={() => void submitDocument()}>{submitting ? <LoaderCircle className="animate-spin" /> : <Upload />} {labels.documentParse}</button>
          {submitting && <button type="button" className="studio-back" onClick={() => { cancelRef.current = true; }}>{labels.documentCancelPolling}</button>}
        </div>
        <p className="document-status" role="status">{status}</p>
        {error && <p className="document-error" role="alert">{error}</p>}
      </section>
      {blocks.length > 0 && (
        <section className="document-card box">
          <h2>{labels.documentExtracted}</h2>
            <p>{labels.documentExtractedText}</p>
            <button type="button" className="studio-back" onClick={() => {
              setBlocks([]);
              setDisplayBlocks([]);
              setLesson(null);
              setSelectedTopic("");
              try { localStorage.removeItem(DOCUMENT_SESSION_KEY); } catch {}
            }}>{labels.documentClearSaved}</button>
          <label>{labels.documentChapter}
            <select data-tour="document-chapter" value={selectedTopic} onChange={(event) => setSelectedTopic(event.target.value)}>
              {topicOptions.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
            </select>
          </label>
          {translationError && <p role="alert">{translationError}</p>}
          {translatingBlocks && <p role="status">{labels.documentTranslating}</p>}
          <div className="document-preview" data-tour="document-preview">{(displayBlocks.length ? displayBlocks : blocks).slice(0, 40).map((block, index) => block.heading ? <h3 key={index}>{block.heading}</h3> : <p key={index}>{block.text}</p>)}</div>
          <button type="button" className="document-primary" disabled={submitting} onClick={() => void generateLesson()}>{labels.documentGenerate}</button>
        </section>
      )}
    </main>
  );
}
