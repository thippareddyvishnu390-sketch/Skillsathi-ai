"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, LoaderCircle, Upload } from "lucide-react";
import Link from "next/link";
import { GeneratedLessonView } from "../generated-lesson";
import { copy } from "../lib/copy";
import { LessonResponseSchema, type Lesson, type LessonLanguage } from "../lib/lesson-schema";

type ParsedBlock = { text: string; heading: string };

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
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<LessonLanguage>("English");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [documentLanguage, setDocumentLanguage] = useState("en-IN");
  const [status, setStatus] = useState("Choose a PDF");
  const [error, setError] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<ParsedBlock[]>([]);
  const [selectedTopic, setSelectedTopic] = useState("");
  const [lesson, setLesson] = useState<Lesson | null>(null);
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

  async function submitDocument() {
    if (!file || submitRef.current) return;
    submitRef.current = true;
    cancelRef.current = false;
    setSubmitting(true);
    setError(null);
    setBlocks([]);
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
          <button type="button" className="studio-back" onClick={() => setLesson(null)}><ArrowLeft /> Back to document</button>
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
          savedAnswers={{}}
          savedQuizQuestionCount={10}
          documentContext={blocks.slice(0, 35).map((block) => block.text).join("\n").slice(0, 6000)}
        />
      </main>
    );
  }

  return (
    <main className="document-learning-page wrap">
      <Link href="/" className="studio-back"><ArrowLeft /> Back home</Link>
      <section className="document-hero box">
        <span className="eyebrow"><FileText /> Document Learning Studio</span>
        <h1>Turn study PDFs into grounded lessons.</h1>
        <p>Upload notes or syllabus material, choose a chapter, then create a lesson from the document excerpt.</p>
      </section>
      <section className="document-card box">
        <label className="document-upload">
          <Upload />
          <span>{file ? file.name : "Choose PDF (maximum 4 MB)"}</span>
          <input type="file" accept="application/pdf,.pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        </label>
        <div className="document-settings">
          <label>Document language<select value={documentLanguage} onChange={(event) => setDocumentLanguage(event.target.value)}><option value="en-IN">English</option><option value="te-IN">Telugu</option><option value="hi-IN">Hindi</option></select></label>
          <label>Lesson language<select value={language} onChange={(event) => setLanguage(event.target.value as LessonLanguage)}><option>English</option><option>Telugu</option><option>Hindi</option></select></label>
          <label>Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select></label>
        </div>
        <div className="document-actions">
          <button type="button" className="document-primary" disabled={!file || submitting} onClick={() => void submitDocument()}>{submitting ? <LoaderCircle className="animate-spin" /> : <Upload />} Parse document</button>
          {submitting && <button type="button" className="studio-back" onClick={() => { cancelRef.current = true; }}>Cancel polling</button>}
        </div>
        <p className="document-status" role="status">{status}</p>
        {error && <p className="document-error" role="alert">{error}</p>}
      </section>
      {blocks.length > 0 && (
        <section className="document-card box">
          <h2>Extracted document</h2>
          <label>Chapter or topic
            <select value={selectedTopic} onChange={(event) => setSelectedTopic(event.target.value)}>
              {topicOptions.map((topic) => <option key={topic} value={topic}>{topic}</option>)}
            </select>
          </label>
          <div className="document-preview">{blocks.slice(0, 40).map((block, index) => block.heading ? <h3 key={index}>{block.heading}</h3> : <p key={index}>{block.text}</p>)}</div>
          <button type="button" className="document-primary" disabled={submitting} onClick={() => void generateLesson()}>Generate document-grounded lesson</button>
        </section>
      )}
    </main>
  );
}
