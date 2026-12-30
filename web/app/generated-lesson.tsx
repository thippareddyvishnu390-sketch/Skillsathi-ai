"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  LoaderCircle,
  Maximize2,
  Send,
} from "lucide-react";
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import {
  FollowUpResponseSchema,
  GeneratedSectionResponseSchema,
  GeneratedSectionSchema,
  LessonErrorSchema,
  type LearningMode,
  type Lesson,
  type LessonBlock,
  type LessonLanguage,
  type GeneratedSection,
  type GeneratedSectionId,
} from "./lib/lesson-schema";
import type { Copy } from "./lib/copy";
import { Button } from "./button";
import { VoiceTeacher } from "./voice-teacher";
import {
  calculateConceptPerformance,
  type ConceptPerformance,
  PracticeQuestionSchema,
  ReteachResponseSchema,
} from "./lib/adaptive";
import { z } from "zod";
import { translateEducationalObject, type MayuraLanguage } from "./lib/mayura";
import { hasRequestedLanguage, sectionUsesLanguage } from "./lib/lesson-language";

const studioTranslations: Record<string, [string, string]> = {
  "Regenerate section": ["విభాగాన్ని మళ్లీ రూపొందించండి", "अनुभाग फिर बनाएँ"],
  "Questions": ["ప్రశ్నలు", "प्रश्न"],
  "Retry section": ["మళ్లీ ప్రయత్నించండి", "फिर कोशिश करें"],
  "Retrying…": ["ప్రయత్నిస్తున్నాము…", "फिर कोशिश हो रही है…"],
  "Worked example:": ["వివరణాత్మక ఉదాహరణ:", "हल किया गया उदाहरण:"],
  "Limitation:": ["పరిమితి:", "सीमा:"],
  "Misconception": ["అపోహ", "गलत धारणा"],
  "Correction": ["సవరణ", "सुधार"],
  "Why and prevention": ["కారణం మరియు నివారణ", "कारण और रोकथाम"],
  "Problem:": ["సమస్య:", "समस्या:"],
  "Solution:": ["పరిష్కారం:", "समाधान:"],
  "Benefit:": ["ప్రయోజనం:", "लाभ:"],
  "Project": ["ప్రాజెక్ట్", "परियोजना"],
  "Objective:": ["లక్ష్యం:", "उद्देश्य:"],
  "Prerequisites:": ["ముందస్తు పరిజ్ఞానం:", "पूर्व आवश्यकताएँ:"],
  "Free tools:": ["ఉచిత సాధనాలు:", "मुफ्त उपकरण:"],
  "Implementation": ["అమలు విధానం", "कार्यान्वयन"],
  "Expected result:": ["ఆశించిన ఫలితం:", "अपेक्षित परिणाम:"],
  "Learning outcomes:": ["అభ్యాస ఫలితాలు:", "सीखने के परिणाम:"],
  "Scenario:": ["సందర్భం:", "परिदृश्य:"],
  "Expected output:": ["ఆశించిన అవుట్‌పుట్:", "अपेक्षित आउटपुट:"],
  "Outcome:": ["ఫలితం:", "परिणाम:"],
  "Answer:": ["సమాధానం:", "उत्तर:"],
  "Why:": ["ఎందుకు:", "क्यों:"],
  "Example": ["ఉదాహరణ", "उदाहरण"],
  "Question": ["ప్రశ్న", "प्रश्न"],
  "Answered": ["సమాధానమిచ్చినవి", "उत्तर दिए गए"],
  "All questions correct.": ["అన్ని సమాధానాలు సరైనవి.", "सभी उत्तर सही हैं।"],
};

function studioText(text: string, language: LessonLanguage) {
  const translation = studioTranslations[text];

  if (!translation || language === "English") {
    return text;
  }

  return language === "Telugu"
    ? translation[0]
    : translation[1];
}

type GraphBlock = Extract<
  LessonBlock,
  { type: "flowchart" | "mind-map" | "hierarchy-tree" | "cycle-diagram" | "architecture-diagram" }
>;
type VisualDiagram = Extract<GeneratedSection, { id: "visual" }>["diagrams"][number];

function sectionNarration(section: GeneratedSection | undefined): string {
  if (!section) return "";
  switch (section.id) {
    case "overview":
      return [section.title, ...section.parts.flatMap((part) => [part.heading, part.body])].join(". ");
    case "visual":
      return [section.title, ...section.diagrams.map((diagram) => {
        if ("rootId" in diagram) {
          const nodes = new Map(diagram.nodes.map((node) => [node.id, node.label]));
          const relationships = diagram.edges.map((edge) =>
            `${nodes.get(edge.from) ?? edge.from} ${edge.label} ${nodes.get(edge.to) ?? edge.to}`,
          );
          return [diagram.title, ...relationships].join(". ");
        }
        if (diagram.type === "comparison-table") {
          return [diagram.title, diagram.headers.join(", "), ...diagram.rows.map((row) => row.cells.join(", "))].join(". ");
        }
        return [diagram.title, ...diagram.events.map((event) => `${event.date}. ${event.title}. ${event.detail}`)].join(". ");
      })].join(". ");
    case "how-it-works":
      return [section.title, ...section.stages.flatMap((stage) => [stage.title, stage.explanation, stage.example, stage.input, stage.output].filter(Boolean))].join(". ");
    case "examples":
      return [section.title, ...section.examples.flatMap((example) => [example.title, example.scenario, example.explanation, example.implementation, example.expectedOutput, example.outcome].filter(Boolean))].join(". ");
    case "deep-dive":
      return [section.title, ...section.concepts.flatMap((concept) => [concept.title, concept.explanation, `Worked example: ${concept.workedExample}`, `Limitation: ${concept.limitation}`])].join(". ");
    case "mistakes":
      return [section.title, ...section.mistakes.flatMap((mistake) => [`Misconception: ${mistake.misconception}`, `Correction: ${mistake.correction}`, mistake.reason, mistake.prevention])].join(". ");
    case "applications":
      return [section.title, ...section.applications.flatMap((application) => [application.domain, `Problem: ${application.problem}`, `Solution: ${application.solution}`, `Benefit: ${application.benefit}`])].join(". ");
    case "interview":
      return [section.title, ...section.questions.map((item) => `Question: ${item.question}. Answer: ${item.answer}. ${item.explanation}`)].join(". ");
    case "quiz":
      return [section.title, ...section.questions.flatMap((question, index) => [`Question ${index + 1}: ${question.question}`, ...question.options.map((option, optionIndex) => `Option ${optionIndex + 1}: ${option}`)])].join(". ");
    case "flashcards":
      return [section.title, ...section.cards.flatMap((card) => [card.front, card.back])].join(". ");
    case "projects":
      return [section.title, ...section.projects.flatMap((project) => [project.title, project.objective, `Prerequisites: ${project.prerequisites.join(", ")}`, `Tools: ${project.freeTools.join(", ")}`, ...project.steps, `Expected result: ${project.expectedResult}`, `Learning outcomes: ${project.learningOutcomes.join(", ")}`])].join(". ");
  }
}

function isGraphDiagram(block: VisualDiagram): block is Extract<VisualDiagram, { rootId: string }> {
  return "rootId" in block;
}

const intentLabelKeys: Record<Lesson["intent"], keyof Copy> = {
  "direct-question": "intentDirect",
  explanation: "intentExplanation",
  comparison: "intentComparison",
  process: "intentProcess",
  timeline: "intentTimeline",
  programming: "intentProgramming",
  roadmap: "intentRoadmap",
  mathematics: "intentMathematics",
  quiz: "intentQuiz",
  flashcards: "intentFlashcards",
  "current-fact": "intentCurrentFact",
};

function GraphDiagram({ block }: { block: GraphBlock }) {
  const [selectedId, setSelectedId] = useState(block.rootId);
  const nodes = useMemo<Node[]>(
    () =>
      block.nodes.map((node, index) => {
        const columns = Math.min(3, block.nodes.length);
        return {
          id: node.id,
          position: {
            x: (index % columns) * 235,
            y: Math.floor(index / columns) * 145,
          },
          data: { label: node.label },
          ariaLabel: `${node.label}. Select to read details.`,
          style: {
            border: "2px solid #151512",
            borderRadius: 10,
            background: node.id === block.rootId ? "#ffda39" : ["#bcf584", "#82e5e2", "#ffabd1"][index % 3],
            color: "#151512",
            fontWeight: 750,
            minWidth: 145,
            maxWidth: 190,
            padding: "10px 14px",
            boxShadow: "3px 3px #151512",
          },
        };
      }),
    [block],
  );
  const edges = useMemo<Edge[]>(
    () =>
      block.edges.map((edge, index) => ({
        id: `${edge.from}-${edge.to}-${index}`,
        source: edge.from,
        target: edge.to,
        label: edge.label,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed, color: "#151512" },
        style: { stroke: "#151512", strokeWidth: 2 },
        labelStyle: { fill: "#151512", fontWeight: 650, fontSize: 11 },
      })),
    [block],
  );
  const selected = block.nodes.find((node) => node.id === selectedId) ?? block.nodes[0];

  return (
    <section className="diagram-panel" aria-label={block.title}>
      <h3>{block.title}</h3>
      <div className="diagram-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.24 }}
          minZoom={0.35}
          maxZoom={1.4}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          zoomOnDoubleClick={false}
          attributionPosition="bottom-left"
          onNodeClick={(_, node) => setSelectedId(node.id)}
        >
          <Background color="#9f9789" gap={24} />
          <MiniMap
            pannable
            zoomable
            nodeColor={(node) => String(node.style?.background ?? "#82e5e2")}
          />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="diagram-detail" aria-live="polite">
        <strong>{selected.label}</strong>
        <p>{selected.detail}</p>
      </div>
    </section>
  );
}

function ComparisonTable({
  block,
}: {
  block: Extract<LessonBlock, { type: "comparison-table" }>;
}) {
  return (
    <section className="studio-block">
      <h3>{block.title}</h3>
      <div className="comparison-scroll" role="region" aria-label={block.title} tabIndex={0}>
        <table className="studio-table">
          <thead>
            <tr>{block.headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={`${rowIndex}-${row.cells[0]}`}>
                {row.cells.map((cell, cellIndex) => (
                  cellIndex === 0
                    ? <th key={`${rowIndex}-${cellIndex}`} scope="row">{cell}</th>
                    : <td key={`${rowIndex}-${cellIndex}`}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Timeline({ block }: { block: Extract<LessonBlock, { type: "timeline" }> }) {
  return (
    <section className="timeline-studio">
      <h3>{block.title}</h3>
      <ol>
        {block.events.map((event, index) => (
          <li key={`${event.date}-${event.title}`}>
            <span className="timeline-date">{event.date}</span>
            <article className="studio-block">
              <span className="timeline-index">{String(index + 1).padStart(2, "0")}</span>
              <h4>{event.title}</h4>
              <p>{event.detail}</p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ProcessSteps({
  block,
  labels,
}: {
  block: Extract<LessonBlock, { type: "steps" }>;
  labels: Copy;
}) {
  const [active, setActive] = useState(0);
  const step = block.steps[active];
  return (
    <section className="studio-block process-panel">
      <h3>{block.title}</h3>
      <div className="process-step-list" role="group" aria-label={block.title}>
        {block.steps.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={active === index ? "process-step active" : "process-step"}
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          >
            <span>{String(index + 1).padStart(2, "0")}</span>
            {item.title}
          </button>
        ))}
      </div>
      <div className="process-step-detail" aria-live="polite">
        <span>{labels.step} {active + 1} / {block.steps.length}</span>
        <h4>{step.title}</h4>
        <p>{step.detail}</p>
      </div>
    </section>
  );
}

function BubbleSortSimulation({ labels }: { labels: Copy }) {
  const [values, setValues] = useState([5, 1, 4, 2, 8]);
  const [pair, setPair] = useState<[number, number]>([0, 1]);
  const [done, setDone] = useState(false);

  function reset() {
    setValues([5, 1, 4, 2, 8]);
    setPair([0, 1]);
    setDone(false);
  }

  function advance() {
    if (done) return;
    const next = [...values];
    const [left, right] = pair;
    if (next[left] > next[right]) [next[left], next[right]] = [next[right], next[left]];
    setValues(next);
    let nextLeft = left;
    let nextRight = right + 1;
    if (nextRight >= next.length) {
      nextLeft = 0;
      nextRight = 1;
    }
    if (left === next.length - 2 && right === next.length - 1) setDone(true);
    else setPair([nextLeft, nextRight]);
  }

  return (
    <section className="studio-block bubble-simulation">
      <h3>Bubble sort simulation</h3>
      <ol className="search-array">
        {values.map((value, index) => (
          <li
            key={`${value}-${index}`}
            className={index === pair[0] || index === pair[1] ? "current-middle" : ""}
          >
            <strong>{value}</strong><small>{index}</small>
          </li>
        ))}
      </ol>
      <div className="simulation-actions">
        <Button onClick={advance} disabled={done}>Run step</Button>
        <Button variant="plain" onClick={reset}>{labels.reset}</Button>
      </div>
      {done && <p className="simulation-result" role="status">Sorting complete</p>}
    </section>
  );
}

function BinarySearchSimulation({ labels }: { labels: Copy }) {
  const values = [2, 5, 8, 12, 16, 23, 38, 56, 72];
  const [target, setTarget] = useState(23);
  const [search, setSearch] = useState({
    low: 0,
    high: values.length - 1,
    middle: -1,
    found: -1,
    done: false,
  });

  function reset(nextTarget = target) {
    setTarget(nextTarget);
    setSearch({ low: 0, high: values.length - 1, middle: -1, found: -1, done: false });
  }

  function advance() {
    if (search.done) return;
    const middle = Math.floor((search.low + search.high) / 2);
    if (values[middle] === target) {
      setSearch({ ...search, middle, found: middle, done: true });
      return;
    }
    const low = values[middle] < target ? middle + 1 : search.low;
    const high = values[middle] > target ? middle - 1 : search.high;
    setSearch({
      low,
      high,
      middle,
      found: -1,
      done: low > high,
    });
  }

  return (
    <section className="studio-block binary-simulation">
      <div className="simulation-heading">
        <div><h3>{labels.simulationTitle}</h3><p>{labels.simulationText}</p></div>
        <Maximize2 aria-hidden="true" />
      </div>
      <label className="simulation-target">
        {labels.target}
        <input
          type="number"
          min={0}
          max={100}
          value={target}
          onChange={(event) => reset(Number(event.target.value))}
        />
      </label>
      <ol className="search-array" aria-label={labels.simulationTitle}>
        {values.map((value, index) => (
          <li
            key={value}
            className={[
              index < search.low || index > search.high ? "outside-range" : "",
              index === search.middle ? "current-middle" : "",
              index === search.found ? "found-value" : "",
            ].filter(Boolean).join(" ")}
            aria-current={index === search.middle ? "step" : undefined}
          >
            <strong>{value}</strong><small>{index}</small>
          </li>
        ))}
      </ol>
      <div className="simulation-actions">
        <Button onClick={advance} disabled={search.done}>{labels.runStep}</Button>
        <Button variant="plain" onClick={() => reset()}>{labels.reset}</Button>
      </div>
      {search.done && (
        <p className="simulation-result" role="status">
          {search.found >= 0
            ? `${labels.found}: ${values[search.found]}`
            : labels.notFound}
        </p>
      )}
    </section>
  );
}

function ConceptDetails({
  blocks,
  labels,
}: {
  blocks: Extract<LessonBlock, { type: "concept" }>[];
  labels: Copy;
}) {
  return (
    <section className="studio-section">
      <h3>{labels.concepts}</h3>
      <div className="concept-details">
        {blocks.map((block, index) => (
          <details key={`${index}-${block.title}`}>
            <summary>
              <span className="concept-index">{String(index + 1).padStart(2, "0")}</span>
              <strong>{block.title}</strong>
              <ChevronDown aria-hidden="true" />
            </summary>
            <div className="concept-body">
              <p>{block.explanation}</p>
              {block.terms.length > 0 && (
                <dl>{block.terms.map((term) => (
                  <div key={term.term}><dt>{term.term}</dt><dd>{term.meaning}</dd></div>
                ))}</dl>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function AdaptiveResults({
  section,
  answers,
  topic,
  language,
  labels,
}: {
  section: Extract<GeneratedSection, { id: "quiz" }>;
  answers: Record<number, number>;
  topic: string;
  language: LessonLanguage;
  labels: Copy;
}) {
  const [reteach, setReteach] = useState<z.infer<typeof ReteachResponseSchema> | null>(null);
  const [practice, setPractice] = useState<z.infer<typeof PracticeQuestionSchema>[] | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<number, number>>({});
  const [adaptiveError, setAdaptiveError] = useState<string | null>(null);
  const [loading, setLoading] = useState<"reteach" | "practice" | null>(null);
  const performance = useMemo(
    () =>
      calculateConceptPerformance(
        section.questions,
        answers,
        section.questions.map((question) => question.correctAnswerIndex),
      ),
    [answers, section.questions],
  );
  const weak = performance.filter((concept) => concept.needsImprovement);
  const practiceConcepts = weak.length ? weak : performance.slice(0, 3);
  const practiceComplete = practice !== null && Object.keys(practiceAnswers).length === 5;
  const practiceCorrect = practice?.filter((question, index) => practiceAnswers[index] === question.correctAnswerIndex).length ?? 0;

  useEffect(() => {
    try {
      localStorage.setItem(
        `skillsathi.adaptive.v1:${topic.toLocaleLowerCase()}:${language}`,
        JSON.stringify({
          topic,
          language,
          completedAt: new Date().toISOString(),
          answers,
          concepts: performance,
        }),
      );
    } catch {
      // Adaptive progress remains usable when browser storage is unavailable.
    }
  }, [answers, language, performance, topic]);

  useEffect(() => {
    if (!practice || !practiceComplete) return;
    try {
      localStorage.setItem(
        `skillsathi.adaptive-practice.v1:${topic.toLocaleLowerCase()}:${language}`,
        JSON.stringify({
          topic,
          language,
          completedAt: new Date().toISOString(),
          score: practiceCorrect,
          answers: practiceAnswers,
          concepts: practice.map((question) => question.conceptId),
        }),
      );
    } catch {
      // Practice progress remains usable when browser storage is unavailable.
    }
  }, [language, practice, practiceAnswers, practiceComplete, practiceCorrect, topic]);

  async function requestAdaptive(action: "reteach" | "practice") {
    setLoading(action);
    setAdaptiveError(null);
    try {
      const response = await fetch("/api/adaptive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          language,
          topic,
          concepts: practiceConcepts.map((concept) => ({
            conceptId: concept.conceptId,
            conceptName: concept.conceptName,
            accuracy: concept.accuracy,
            sufficientEvidence: concept.sufficientEvidence,
          })),
          originalQuestions: section.questions.map((question) => question.question),
        }),
      });
      const payload = await response.json() as {
        reteaching?: z.infer<typeof ReteachResponseSchema>["reteaching"];
        questions?: z.infer<typeof PracticeQuestionSchema>[];
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Adaptive generation failed.");
      if (action === "reteach") setReteach({ reteaching: payload.reteaching ?? [] });
      if (action === "practice") {
        setPractice(payload.questions ?? null);
        setPracticeAnswers({});
      }
    } catch (caught) {
      setAdaptiveError(caught instanceof Error ? caught.message : "Adaptive generation failed.");
    } finally {
      setLoading(null);
    }
  }

  function conceptRow(concept: ConceptPerformance) {
    return (
      <div className="adaptive-concept-row" key={concept.conceptId}>
        <strong>{concept.conceptName}</strong>
        <span>{concept.correct}/{concept.attempted} correct</span>
        <span>
          {concept.sufficientEvidence
            ? `${Math.round(concept.accuracy ?? 0)}% accuracy`
            : "Insufficient evidence"}
        </span>
        {concept.needsImprovement && <b>Needs improvement</b>}
      </div>
    );
  }

  return (
    <div className="adaptive-results" data-tour="adaptive-learning">
      <h3>Adaptive learning results</h3>
      <div className="adaptive-actions">
        <button type="button" className="studio-back" onClick={() => void requestAdaptive("reteach")} disabled={loading !== null}>
          {loading === "reteach" ? "Preparing…" : "Reteach weak concepts"}
        </button>
        <button type="button" className="studio-back" onClick={() => void requestAdaptive("practice")} disabled={loading !== null}>
          {loading === "practice" ? "Building…" : weak.length ? "Start personalized practice" : "Start challenging practice"}
        </button>
      </div>
      {adaptiveError && <p className="adaptive-error" role="alert">{adaptiveError}</p>}
      <div className="adaptive-concepts">
        {performance.length ? performance.map(conceptRow) : <p>No concept metadata was available. Precise concept mastery cannot be calculated.</p>}
      </div>
      {weak.length === 0 && performance.length > 0 && <p>No concept met sufficient evidence for a weak-concept recommendation. You can take optional challenging practice.</p>}
      {reteach && (
        <div className="adaptive-reteach">
          {reteach.reteaching.map((item) => {
            const narration = [
              item.simpleExplanation,
              `Why it is important: ${item.importance}`,
              `Possible misunderstanding: ${item.misunderstanding}`,
              `Alternative analogy: ${item.analogy}`,
              `Real-world example: ${item.realWorldExample}`,
              item.visualExplanation,
              `Key points: ${item.keyPoints.join(". ")}`,
            ].filter((value): value is string => typeof value === "string" && value.length > 0).join(". ");
            return (
              <article key={item.conceptId}>
                <h4>{item.conceptName}</h4>
                <p><strong>Simple explanation:</strong> {item.simpleExplanation}</p>
                <p><strong>Why important:</strong> {item.importance}</p>
                <p><strong>Misunderstanding:</strong> {item.misunderstanding}</p>
                <p><strong>Analogy:</strong> {item.analogy}</p>
                <p><strong>Real-world example:</strong> {item.realWorldExample}</p>
                {item.visualExplanation && <p><strong>Visual explanation:</strong> {item.visualExplanation}</p>}
                <ul>{item.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul>
                <VoiceTeacher text={narration} languageCode={({
                  English: "en-IN", Telugu: "te-IN", Hindi: "hi-IN",
                } as const)[language]} />
              </article>
            );
          })}
        </div>
      )}
      {practice && (
        <section className="adaptive-practice">
          <h3>Personalized practice</h3>
          {practice.map((question, index) => (
            <fieldset key={question.id}>
              <legend>{index + 1}. {question.question}</legend>
              {question.options.map((option, optionIndex) => (
                <button
                  type="button"
                  className={practiceAnswers[index] === optionIndex ? "selected" : ""}
                  key={`${question.id}-${optionIndex}`}
                  onClick={() => setPracticeAnswers((current) => ({ ...current, [index]: optionIndex }))}
                >
                  {option}
                </button>
              ))}
              {practiceComplete && <p>{practiceAnswers[index] === question.correctAnswerIndex ? "Correct. " : "Review: "}{question.explanation}</p>}
            </fieldset>
          ))}
          {practiceComplete && (
            <div className="adaptive-comparison">
              <strong>Practice score: {practiceCorrect} / 5</strong>
              {practice.map((question, index) => {
                const previous = performance.find((concept) => concept.conceptId === question.conceptId);
                if (!previous) return null;
                return (
                  <p key={`comparison-${question.id}`}>
                    {previous.conceptName}: previous accuracy {previous.sufficientEvidence ? `${Math.round(previous.accuracy ?? 0)}%` : "insufficient evidence"}; practice result {practiceAnswers[index] === question.correctAnswerIndex ? "correct" : "incorrect"}. No improvement claim unless enough evidence is available.
                  </p>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function GeneratedQuiz({
  section,
  answers,
  setAnswers,
  onProgress,
  topic,
  language,
  labels,
}: {
  section: Extract<GeneratedSection, { id: "quiz" }>;
  answers: Record<number, number>;
  setAnswers: (answers: Record<number, number>) => void;
  onProgress: (progress: {
    answered: number;
    correct: number;
    completed: boolean;
    quizQuestionCount: 10 | 15 | 20;
    quizAnswers: Record<string, number>;
  }) => void;
  topic: string;
  language: LessonLanguage;
  labels: Copy;
}) {
  const [active, setActive] = useState(0);
  const [reviewIncorrect, setReviewIncorrect] = useState(false);
  const correctCount = Object.entries(answers).filter(
    ([index, answer]) => section.questions[Number(index)]?.correctAnswerIndex === answer,
  ).length;
  const wrongIndexes = section.questions
    .map((question, index) => answers[index] !== undefined && answers[index] !== question.correctAnswerIndex ? index : -1)
    .filter((index) => index >= 0);
  const visibleIndexes = reviewIncorrect && wrongIndexes.length ? wrongIndexes : section.questions.map((_, index) => index);
  const currentIndex = visibleIndexes[Math.min(active, visibleIndexes.length - 1)] ?? 0;
  const question = section.questions[currentIndex];
  const complete = Object.keys(answers).length === section.questions.length;

  function recordAnswer(optionIndex: number) {
    const next = { ...answers, [currentIndex]: optionIndex };
    const answered = Object.keys(next).length;
    const correct = Object.entries(next).filter(
      ([index, answer]) => section.questions[Number(index)]?.correctAnswerIndex === answer,
    ).length;
    setAnswers(next);
    onProgress({
      answered,
      correct,
      completed: answered === section.questions.length,
      quizQuestionCount: section.questions.length as 10 | 15 | 20,
      quizAnswers: Object.fromEntries(Object.entries(next).map(([index, answer]) => [index, answer])),
    });
  }

  function retry() {
    setAnswers({});
    setActive(0);
    setReviewIncorrect(false);
    onProgress({
      answered: 0,
      correct: 0,
      completed: false,
      quizQuestionCount: section.questions.length as 10 | 15 | 20,
      quizAnswers: {},
    });
  }

  return (
    <section className="studio-section">
      <h3>{section.title}</h3>
      <div className="quiz-navigation">
        <span>Question {currentIndex + 1} of {section.questions.length}</span>
        <progress value={Object.keys(answers).length} max={section.questions.length} aria-label="Quiz progress" />
        <span>{correctCount} correct</span>
      </div>
      <fieldset className="quiz-question">
        <legend>{question.question}</legend>
        <small>{question.difficulty} · {question.conceptId}</small>
        <div className="quiz-answer-grid">
          {question.options.map((option, index) => {
            const selected = answers[currentIndex] === index;
            const isCorrect = answers[currentIndex] !== undefined && index === question.correctAnswerIndex;
            return (
              <button
                type="button"
                key={`${question.id}-${index}`}
                className={`quiz-answer${selected ? " selected" : ""}${isCorrect ? " correct" : ""}${selected && !isCorrect ? " wrong" : ""}`}
                aria-pressed={selected}
                onClick={() => recordAnswer(index)}
              >
                <span>{String.fromCharCode(65 + index)}</span>{option}
              </button>
            );
          })}
        </div>
        {answers[currentIndex] !== undefined && <p className="quiz-feedback">{question.explanation}</p>}
      </fieldset>
      <div className="quiz-controls">
        <button type="button" className="studio-back" disabled={active === 0} onClick={() => setActive((value) => value - 1)}>Previous</button>
        <span>{complete ? `Result: ${correctCount} / ${section.questions.length}` : `${Object.keys(answers).length} answered`}</span>
        <button type="button" className="studio-back" disabled={active >= visibleIndexes.length - 1} onClick={() => setActive((value) => value + 1)}>Next</button>
      </div>
      {complete && (
        <div className="quiz-results" role="status">
          <strong>Score: {correctCount} / {section.questions.length}</strong>
          <p>{wrongIndexes.length ? `${wrongIndexes.length} concepts need another look.` : "All questions correct."}</p>
          <div className="quiz-controls">
            {wrongIndexes.length > 0 && <button type="button" className="studio-back" onClick={() => { setReviewIncorrect(true); setActive(0); }}>Review incorrect answers ({wrongIndexes.length})</button>}
            <button type="button" className="studio-back" onClick={retry}>{labels.retry}</button>
              </div>
              <AdaptiveResults section={section} answers={answers} topic={topic} language={language} labels={labels} />
        </div>
      )}
    </section>
  );
}

function GeneratedFlashcards({
  section,
  topic,
  onVisibleText,
}: {
  section: Extract<GeneratedSection, { id: "flashcards" }>;
  topic: string;
  onVisibleText?: (text: string) => void;
}) {
  const storageKey = `skillsathi.flashcards.v2:${topic.toLocaleLowerCase()}`;
  const [index, setIndex] = useState(0);
  const [order, setOrder] = useState(section.cards.map((_, cardIndex) => cardIndex));
  const [revealed, setRevealed] = useState(false);
  const [progress, setProgress] = useState<Record<string, "known" | "practice">>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      return saved && typeof saved === "object" ? saved as Record<string, "known" | "practice"> : {};
    } catch {
      return {};
    }
  });
  const card = section.cards[order[index]];

  useEffect(() => {
    onVisibleText?.(revealed ? card.back : card.front);
  }, [card.back, card.front, onVisibleText, revealed]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
    } catch {
      // Flashcard progress remains usable when browser storage is unavailable.
    }
  }, [progress, storageKey]);

  function move(next: number) {
    setIndex((next + order.length) % order.length);
    setRevealed(false);
  }

  function shuffle() {
    const shuffled = [...order];
    for (let position = shuffled.length - 1; position > 0; position -= 1) {
      const swap = Math.floor(Math.random() * (position + 1));
      [shuffled[position], shuffled[swap]] = [shuffled[swap], shuffled[position]];
    }
    setOrder(shuffled);
    setIndex(0);
    setRevealed(false);
  }

  return (
    <section className="studio-section">
      <h3>{section.title}</h3>
      <div className="flashcard-actions" data-tour="flashcards">
        <span>Card {index + 1} of {section.cards.length} · {Object.values(progress).filter((value) => value === "known").length} known · {Object.values(progress).filter((value) => value === "practice").length} to practice</span>
        <button type="button" className="studio-back" onClick={shuffle}>Shuffle deck</button>
      </div>
      <button
        type="button"
        className={`studio-flashcard active-flashcard${revealed ? " is-revealed" : ""}`}
        aria-pressed={revealed}
        onClick={() => setRevealed((value) => !value)}
      >
        <span>{revealed ? "Answer" : "Question"}</span>
        <strong>{revealed ? card.back : card.front}</strong>
        <small>Tap to {revealed ? "see question" : "reveal answer"}</small>
      </button>
      <div className="flashcard-progress">
        <button type="button" onClick={() => setProgress((current) => ({ ...current, [card.id]: "practice" }))}>Needs practice</button>
        <button type="button" onClick={() => setProgress((current) => ({ ...current, [card.id]: "known" }))}>Known</button>
      </div>
      <div className="quiz-controls">
        <button type="button" className="studio-back" onClick={() => move(index - 1)}>Previous</button>
        <button type="button" className="studio-back" onClick={() => move(index + 1)}>Next</button>
      </div>
    </section>
  );
}

export type StudioSectionId =
  | "overview"
  | "visual"
  | "how-it-works"
  | "examples"
  | "deep-dive"
  | "mistakes"
  | "applications"
  | "interview"
  | "quiz"
  | "flashcards"
  | "projects";

export function GeneratedLessonView({
  lesson: sourceLesson,
  onBack,
  labels,
  mode,
  onProgress,
  storageWarning,
  bookmarked,
  onToggleBookmark,
  language,
  sourceLanguage,
  savedAnswers,
  savedQuizQuestionCount,
  documentContext,
  sessionKey,
  initialSection,
  onNewSession,
}: {
  lesson: Lesson;
  onBack: () => void;
  labels: Copy;
  mode: LearningMode;
  onProgress: (progress: {
    answered: number;
    correct: number;
    completed: boolean;
    quizQuestionCount: 10 | 15 | 20;
    quizAnswers: Record<string, number>;
  }) => void;
  storageWarning: string | null;
  bookmarked: boolean;
  onToggleBookmark: () => void;
  language: LessonLanguage;
  sourceLanguage?: LessonLanguage;
  savedAnswers: Record<string, number>;
  savedQuizQuestionCount: 10 | 15 | 20;
  documentContext?: string;
  sessionKey?: string;
  initialSection?: StudioSectionId;
  onNewSession?: () => void;
}) {
  const ui = (text: string) => studioText(text, language);
  const [lesson, setLesson] = useState(sourceLesson);
  const [translationLoading, setTranslationLoading] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);
  const sourceLessonSignature = useMemo(() => JSON.stringify(sourceLesson), [sourceLesson]);
  useEffect(() => {
    let active = true;
    if ((sourceLanguage ?? language) === language) {
      setLesson((current) => JSON.stringify(current) === sourceLessonSignature ? current : sourceLesson);
      setTranslationLoading(false);
      setTranslationError(null);
      return;
    }
    setTranslationLoading(true);
    setTranslationError(null);
    void translateEducationalObject(
      sourceLesson,
      (sourceLanguage ?? "English") as MayuraLanguage,
      language as MayuraLanguage,
    ).then((translated) => {
      if (!active) return;
      setLesson((current) => JSON.stringify(current) === JSON.stringify(translated) ? current : translated as Lesson);
      setTranslationLoading(false);
    }).catch(() => {
      if (!active) return;
      setLesson((current) => JSON.stringify(current) === sourceLessonSignature ? current : sourceLesson);
      setTranslationError(labels.translationLessonFailed);
      setTranslationLoading(false);
    });
    return () => { active = false; };
  }, [sourceLesson, sourceLessonSignature, sourceLanguage, language, labels.translationLessonFailed]);
  const directAnswer = lesson.blocks.find((block) => block.type === "direct-answer");
  const concepts = lesson.blocks.filter((block) => block.type === "concept");
  const [activeTab, setActiveTab] = useState<StudioSectionId>(
    initialSection ?? (mode === "quick-quiz" ? "quiz" : mode === "flashcards" ? "flashcards" : "overview"),
  );
  const [autosaved, setAutosaved] = useState(true);
  useEffect(() => {
    if (!sessionKey) return;
    try {
      const saved = localStorage.getItem(sessionKey);
      if (!saved) return;
      const parsed = z.object({
        activeTab: z.string(),
        quizAnswers: z.record(z.string(), z.number()).optional(),
        quizQuestionCount: z.union([z.literal(10), z.literal(15), z.literal(20)]).optional(),
      }).safeParse(JSON.parse(saved));
      if (parsed.success) {
        const tab = parsed.data.activeTab as StudioSectionId;
        if (["overview","visual","how-it-works","examples","deep-dive","mistakes","applications","interview","quiz","flashcards","projects"].includes(tab)) setActiveTab(tab);
        if (parsed.data.quizAnswers) setAnswers(parsed.data.quizAnswers);
        if (parsed.data.quizQuestionCount) setQuizQuestionCount(parsed.data.quizQuestionCount);
      }
    } catch {}
  }, [sessionKey]);
  const [generatedSections, setGeneratedSections] = useState<Partial<Record<GeneratedSectionId, GeneratedSection>>>({});
  const generatedSectionsRef = useRef(generatedSections);
  useEffect(() => {
    generatedSectionsRef.current = generatedSections;
  }, [generatedSections]);
  const quizSection = generatedSections.quiz && sectionUsesLanguage(generatedSections.quiz, language)
    ? generatedSections.quiz : undefined;
  const quizQuestions = quizSection?.id === "quiz" ? quizSection.questions : [];
  const [sectionLoading, setSectionLoading] = useState(false);
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<GeneratedSectionId, string>>>({});
  const sectionScopeKey = JSON.stringify([sourceLesson.topic, sourceLesson.difficulty, language, documentContext ?? "", sessionKey ?? ""]);
  const sectionScopeRef = useRef({ key: sectionScopeKey, controller: new AbortController() });
  const sectionLoads = useRef(new Map<string, Promise<void>>());
  useEffect(() => {
    const previous = sectionScopeRef.current;
    if (previous.key !== sectionScopeKey || previous.controller.signal.aborted) {
      previous.controller.abort();
      sectionScopeRef.current = { key: sectionScopeKey, controller: new AbortController() };
      sectionLoads.current.clear();
      setGeneratedSections({});
      generatedSectionsRef.current = {};
      setSectionErrors({});
      setSectionLoading(false);
      setFlashcardNarration("");
    }
  }, [sectionScopeKey]);
  useEffect(() => () => sectionScopeRef.current.controller.abort(), []);
  const [quizQuestionCount, setQuizQuestionCount] = useState<10 | 15 | 20>(savedQuizQuestionCount);
  const [answers, setAnswers] = useState<Record<number, number>>(() =>
    Object.fromEntries(Object.entries(savedAnswers)
      .filter(([index]) => Number(index) < savedQuizQuestionCount)
      .map(([index, answer]) => [Number(index), answer])),
  );
  useEffect(() => {
    if (!sessionKey) return;
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(sessionKey, JSON.stringify({ activeTab, quizAnswers: answers, quizQuestionCount }));
        setAutosaved(true);
      } catch {
        setAutosaved(false);
      }
    }, 250);
    setAutosaved(false);
    return () => window.clearTimeout(timeout);
  }, [activeTab, answers, quizQuestionCount, sessionKey]);
  const [followUp, setFollowUp] = useState("");
  const [followUpAnswer, setFollowUpAnswer] = useState<string | null>(null);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUpBusy, setFollowUpBusy] = useState(false);
  const [flashcardNarration, setFlashcardNarration] = useState("");
  const stepBlocks = lesson.blocks.filter((block) => block.type === "steps").length;
  const correctAnswers = Object.entries(answers).filter(
    ([index, answer]) => quizQuestions[Number(index)]?.correctAnswerIndex === answer,
  ).length;
  const supportsBinarySearch = /binary\s+search/i.test(lesson.topic);
  const supportsBubbleSort = /bubble\s+sort/i.test(lesson.topic);

  const loadSection = useCallback(async (sectionId: GeneratedSectionId, force = false) => {
    const scope = sectionScopeRef.current;
    const isCurrent = () => sectionScopeRef.current === scope && !scope.controller.signal.aborted;
    if (scope.key !== sectionScopeKey || !isCurrent()) return;
    const cacheKey = `skillsathi.lesson-section.v2:${sourceLesson.topic.toLocaleLowerCase()}:${language}:${sourceLesson.difficulty}:${sectionId}${sectionId === "quiz" ? `:${quizQuestionCount}` : ""}`;
    if (!force) {
      const existing = generatedSectionsRef.current[sectionId];
      if (existing && sectionUsesLanguage(existing, language) && (sectionId !== "quiz" || (existing.id === "quiz" && existing.questions.length === quizQuestionCount))) {
        return;
      }
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          const parsed = GeneratedSectionSchema.safeParse(JSON.parse(cached));
          if (
            parsed.success &&
            parsed.data.id === sectionId &&
            sectionUsesLanguage(parsed.data, language) &&
            (sectionId !== "quiz" || (parsed.data.id === "quiz" && parsed.data.questions.length === quizQuestionCount))
          ) {
            setGeneratedSections((current) => {
              const next = { ...current, [sectionId]: parsed.data };
              generatedSectionsRef.current = next;
              return next;
            });
            return;
          }
          localStorage.removeItem(cacheKey);
        }
      } catch {
        setSectionErrors((current) => ({
          ...current,
          [sectionId]: "Saved section data is unavailable. Retry to generate a fresh section.",
        }));
      }
    }
    const inFlightKey = force ? `${cacheKey}:retry` : cacheKey;
    const inFlight = sectionLoads.current.get(inFlightKey);
    if (inFlight) return inFlight;

    const task = (async () => {
      setSectionLoading(true);
      setSectionErrors((current) => ({ ...current, [sectionId]: undefined }));
      try {
        const direct = lesson.blocks.find((block) => block.type === "direct-answer");
        const contextMatchesLanguage = direct?.type === "direct-answer" && hasRequestedLanguage(direct.text, language);
        const conceptsContext = lesson.blocks
          .filter((block) => block.type === "concept")
          .map((block) => block.type === "concept" ? `${block.title}: ${block.explanation}` : "")
          .join("\n")
          .slice(0, 700);
        const overview = generatedSectionsRef.current.overview;
        const learningObjectives = overview?.id === "overview"
          ? overview.parts.filter((part) => /objective|learn|goal/i.test(part.heading)).map((part) => part.heading).slice(0, 8)
          : [];
        const response = await fetch("/api/lesson", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "generate-section",
            topic: sourceLesson.topic,
            language,
            difficulty: sourceLesson.difficulty,
            sectionId,
            questionCount: sectionId === "quiz" ? quizQuestionCount : undefined,
            learningObjectives,
            lessonContext: contextMatchesLanguage ? `${direct.text}\n${conceptsContext}`.trim().slice(0, 1200) : "",
            documentContext,
          }),
          signal: scope.controller.signal,
        });
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          throw new Error("The section service returned an unreadable response. Please retry.");
        }
        if (!isCurrent()) return;
        if (!response.ok) {
          const parsedError = LessonErrorSchema.safeParse(payload);
          throw new Error(parsedError.success ? parsedError.data.error : "Section generation failed. Please retry.");
        }
        const parsed = GeneratedSectionResponseSchema.safeParse(payload);
        if (!parsed.success || parsed.data.section.id !== sectionId) {
          throw new Error("The section service returned incomplete or invalid content. Please retry.");
        }
        if (!sectionUsesLanguage(parsed.data.section, language)) {
          throw new Error(`The generated section did not match the selected language (${language}). Please retry.`);
        }
        if (sectionId === "quiz" && parsed.data.section.id === "quiz" && parsed.data.section.questions.length !== quizQuestionCount) {
          throw new Error(`The quiz did not contain exactly ${quizQuestionCount} questions. Retry generation.`);
        }
        try {
          localStorage.setItem(cacheKey, JSON.stringify(parsed.data.section));
        } catch {
          setSectionErrors((current) => ({
            ...current,
            [sectionId]: "Section generated, but browser storage is unavailable; it will not be cached.",
          }));
        }
        setGeneratedSections((current) => {
          const next = { ...current, [sectionId]: parsed.data.section };
          generatedSectionsRef.current = next;
          return next;
        });
      } catch (error) {
        if (!isCurrent()) return;
        setSectionErrors((current) => ({
          ...current,
          [sectionId]: error instanceof Error ? error.message : "Could not generate this section. Please retry.",
        }));
      } finally {
        if (isCurrent()) setSectionLoading(false);
      }
    })();
    sectionLoads.current.set(inFlightKey, task);
    try {
      await task;
    } finally {
      if (sectionLoads.current.get(inFlightKey) === task) sectionLoads.current.delete(inFlightKey);
    }
  }, [documentContext, language, lesson, quizQuestionCount, sectionScopeKey, sourceLesson.topic, sourceLesson.difficulty]);

  useEffect(() => {
    void loadSection(activeTab);
  }, [activeTab, loadSection]);

  async function askFollowUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = followUp.trim();
    if (!question || !directAnswer || directAnswer.type !== "direct-answer") return;

    setFollowUpBusy(true);
    setFollowUpAnswer(null);
    setFollowUpError(null);
    try {
      const response = await fetch("/api/lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "follow-up",
          topic: lesson.topic,
          question,
          context: directAnswer.text.slice(0, 450),
          language,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const error = LessonErrorSchema.safeParse(payload);
        setFollowUpError(error.success ? error.data.error : labels.followupError);
        return;
      }
      const parsed = FollowUpResponseSchema.safeParse(payload);
      if (!parsed.success) {
        setFollowUpError(labels.followupError);
        return;
      }
      setFollowUpAnswer(parsed.data.answer);
      setFollowUp("");
    } catch {
      setFollowUpError(labels.followupError);
    } finally {
      setFollowUpBusy(false);
    }
  }

  const sectionTitles: Record<StudioSectionId, string> = {
    overview: labels.sectionOverview,
    visual: labels.sectionVisual,
    "how-it-works": labels.sectionHowItWorks,
    examples: labels.sectionExamples,
    "deep-dive": labels.sectionDeepDive,
    mistakes: labels.sectionMistakes,
    applications: labels.sectionApplications,
    interview: labels.sectionInterview,
    quiz: labels.sectionQuiz,
    flashcards: labels.sectionFlashcards,
    projects: labels.sectionProjects,
  };
  const tabs = ([
    "overview",
    "visual",
    "how-it-works",
    "examples",
    "deep-dive",
    "mistakes",
    "applications",
    "interview",
    "quiz",
    "flashcards",
    "projects",
  ] as StudioSectionId[]).map((id) => [
    id,
    sectionTitles[id],
  ] as const);
  const cachedActiveSection = generatedSections[activeTab];
  const activeGenerated = cachedActiveSection && sectionUsesLanguage(cachedActiveSection, language) &&
      (cachedActiveSection.id !== "quiz" || cachedActiveSection.questions.length === quizQuestionCount)
    ? cachedActiveSection : undefined;
  const activeNarration = !activeGenerated ? "" : activeTab === "flashcards"
    ? flashcardNarration
    : sectionNarration(activeGenerated);
  const ttsLanguage = ({
    English: "en-IN", Telugu: "te-IN", Hindi: "hi-IN",
  } as const)[language];

  return (
    <section className="learning-studio wrap">
      <div className="studio-topbar">
        <button type="button" className="studio-back" onClick={onBack}>
          <ArrowLeft aria-hidden="true" /> {labels.backHome}
        </button>
        <div className="studio-top-actions">
          <button type="button" className="studio-back" onClick={() => window.dispatchEvent(new CustomEvent("skillsathi:start-tour", { detail: { kind: "lesson" } }))}>Take a Tour</button>
          <VoiceTeacher key={`${ttsLanguage}-${activeTab}`} text={activeNarration} languageCode={ttsLanguage} />
          <button
            type="button"
            className={bookmarked ? "studio-bookmark saved" : "studio-bookmark"}
            aria-pressed={bookmarked}
            onClick={onToggleBookmark}
          >
            {bookmarked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
            {bookmarked ? labels.bookmarked : labels.bookmark}
          </button>
        </div>
      </div>

      <div className="studio-heading">
        <div>
          <div className="studio-meta">
            <span className="studio-topic">{lesson.topic}</span>
            <span className="studio-category">{labels[intentLabelKeys[lesson.intent]]}</span>
            <span className="difficulty-chip">{labels.difficultyLabel}: {labels[`difficulty_${lesson.difficulty}`]}</span>
          </div>
          <h1>{lesson.title}</h1>
        </div>
        {storageWarning && <p className="lesson-storage-warning" role="alert">{storageWarning}</p>}
      </div>
      <div className="session-autosave" role="status">
        {autosaved ? "✓ Autosaved" : "Saving…"}
        {onNewSession && <button type="button" className="studio-back" onClick={onNewSession}>Start new session</button>}
      </div>
      {translationLoading && <p className="lesson-storage-warning" role="status">{labels.translatingLesson}</p>}
      {translationError && <p className="lesson-storage-warning" role="alert">{translationError}</p>}

      {directAnswer?.type === "direct-answer" && (
        <article className="direct-answer-panel">
          <div>
            <span className="direct-answer-label">{labels.directAnswer}</span>
            {lesson.verification === "not-live-verified" && (
              <span className="verification-notice">{labels.currentFactNotice}</span>
            )}
          </div>
          <p>{directAnswer.text}</p>
        </article>
      )}

      <div className="studio-progress-row">
        <div>
          <strong>{labels.learningProgress}</strong>
          <span>{quizQuestions.length ? `${Object.keys(answers).length} / ${quizQuestions.length}` : labels.progressStarted}</span>
        </div>
        <progress
          max={quizQuestions.length || 1}
          value={quizQuestions.length ? Object.keys(answers).length : 0}
          aria-label={labels.learningProgress}
        />
        {quizQuestions.length > 0 && (
          <small>{correctAnswers} {labels.correctAnswers}</small>
        )}
      </div>

      <div className="studio-layout">
      <aside className="studio-sidebar" aria-label={labels.lessonSections}>
      <div className="studio-section-heading">
        <h2>{labels.exploreLessonSections}</h2>
        <div className="studio-section-meta">
          <span>{labels.sectionsCount}</span>
          <span>{labels.selectedSection.replace("{number}", String(tabs.findIndex(([tab]) => tab === activeTab) + 1))}</span>
        </div>
        <p>{labels.sectionHelper}</p>
      </div>
      <label className="studio-mobile-section" data-tour="lesson-sections-mobile">
        <span className="studio-mobile-heading">{labels.exploreLessonSections}</span>
        <span className="studio-mobile-meta">
          <span>{labels.sectionsCount}</span>
          <span>{labels.selectedSection.replace("{number}", String(tabs.findIndex(([tab]) => tab === activeTab) + 1))}</span>
        </span>
        <span className="studio-mobile-helper">{labels.sectionHelper}</span>
        <span className="studio-mobile-select">
          <select
            aria-label={labels.exploreLessonSections}
            value={activeTab}
            onChange={(event) => setActiveTab(event.target.value as StudioSectionId)}
          >
            {tabs.map(([tab, title]) => <option key={tab} value={tab}>{title}</option>)}
          </select>
          <ChevronDown aria-hidden="true" />
        </span>
      </label>
      <nav className="studio-tabs" data-tour="lesson-sections" aria-label={labels.lessonSections} role="tablist">
        {tabs.map(([tab, title]) => (
          <button
            key={tab}
            type="button"
            id={`studio-tab-${tab}`}
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`studio-panel-${tab}`}
            tabIndex={activeTab === tab ? 0 : -1}
            onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
              const currentIndex = tabs.findIndex(([key]) => key === tab);
              const nextIndex =
                event.key === "ArrowRight"
                  ? (currentIndex + 1) % tabs.length
                  : event.key === "ArrowLeft"
                    ? (currentIndex - 1 + tabs.length) % tabs.length
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? tabs.length - 1
                        : currentIndex;
              if (nextIndex !== currentIndex) {
                event.preventDefault();
                const nextTab = tabs[nextIndex][0];
                setActiveTab(nextTab);
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>(`#studio-tab-${nextTab}`)
                  ?.focus();
              }
            }}
            onClick={() => setActiveTab(tab)}
          >
            {title}
            {tab === "quiz" && quizQuestions.length > 0 && <span>{quizQuestions.length}</span>}
          </button>
        ))}
      </nav>
      </aside>

      <div className="studio-layout-content">
      {activeGenerated && (
        <div className="section-actions">
          {sectionLoading && <span role="status">Generating section…</span>}
          <button type="button" className="studio-back" disabled={sectionLoading} onClick={() => void loadSection(activeTab, true)}>
            {ui("Regenerate section")}
          </button>
        </div>
      )}
      <div
        id={`studio-panel-${activeTab}`}
        className="studio-panel"
        role="tabpanel"
        aria-labelledby={`studio-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === "quiz" && (
          <label className="quiz-count-select" data-tour="quiz">
  {ui("Questions")}
            <select
              value={quizQuestionCount}
              onChange={(event) => {
                const count = Number(event.target.value);
                if (count === 10 || count === 15 || count === 20) {
                  setQuizQuestionCount(count);
                  setAnswers({});
                  setSectionErrors((current) => ({ ...current, quiz: undefined }));
                  onProgress({
                    answered: 0,
                    correct: 0,
                    completed: false,
                    quizQuestionCount: count,
                    quizAnswers: {},
                  });
                }
              }}
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
              <option value={20}>20</option>
            </select>
          </label>
        )}
        {sectionLoading && !activeGenerated && (
          <div className="section-loading" role="status" aria-live="polite">
            <LoaderCircle className="animate-spin" />
            <p>{labels.generatingSection}</p>
          </div>
        )}
        {sectionErrors[activeTab] && (
          <div className="section-generation-error" role="alert">
            <p>{sectionErrors[activeTab]}</p>
            <button type="button" className="studio-back" disabled={sectionLoading} onClick={() => void loadSection(activeTab, true)}>
              {sectionLoading ? ui("Retrying…") : ui("Retry section")}
            </button>
          </div>
        )}
        {!activeGenerated && !sectionLoading && !sectionErrors[activeTab] && (
          <div className="section-generation-error" role="alert">
            <p>{ui("This section is not available yet.")}</p>
            <button type="button" className="studio-back" onClick={() => void loadSection(activeTab, true)}>
              {ui("Generate section")}
            </button>
          </div>
        )}
        {activeGenerated?.id === "overview" && (
          <section className="generated-overview">
            <h2>{activeGenerated.title}</h2>
            {activeGenerated.parts.map((part, index) => (
              <article className="overview-part" key={`${part.heading}-${index}`}>
                <h3>{part.heading}</h3>
                <p>{part.body}</p>
              </article>
            ))}
            {concepts.length > 0 && <ConceptDetails blocks={concepts} labels={labels} />}
          </section>
        )}
        {activeGenerated?.id === "visual" && (
          <div className="studio-content-grid">
            {activeGenerated.diagrams.map((diagram, index) => {
              if (isGraphDiagram(diagram)) {
                return <GraphDiagram block={diagram} key={`${diagram.type}-${index}`} />;
              }
              if (diagram.type === "comparison-table") return <ComparisonTable block={diagram} key={index} />;
              return <Timeline block={diagram} key={index} />;
            })}
            {supportsBinarySearch && <BinarySearchSimulation labels={labels} />}
            {supportsBubbleSort && <BubbleSortSimulation labels={labels} />}
          </div>
        )}
        {activeGenerated?.id === "how-it-works" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            <ProcessSteps
              block={{
                type: "steps",
                title: activeGenerated.title,
                steps: activeGenerated.stages.map((stage) => ({
                  id: stage.id,
                  title: stage.title,
                  detail: `${stage.explanation}\n\nExample: ${stage.example}${stage.input ? `\n\nInput: ${stage.input}` : ""}${stage.output ? `\nOutput: ${stage.output}` : ""}`,
                })),
              }}
              labels={labels}
            />
          </section>
        )}
        {activeGenerated?.id === "examples" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            {activeGenerated.examples.map((example, index) => (
              <article className="generated-example" key={`${example.title}-${index}`}>
                <span className="concept-index">Example {index + 1}</span>
                <h3>{example.title}</h3>
                <p><strong>{ui("Scenario:")}</strong> {example.scenario}</p>
                <p>{example.explanation}</p>
                <pre><code>{example.implementation}</code></pre>
                {example.expectedOutput && <p><strong>{ui("Expected output:")}</strong> <code>{example.expectedOutput}</code></p>}
                <p><strong>{ui("Outcome:")}</strong> {example.outcome}</p>
              </article>
            ))}
          </section>
        )}
        {activeGenerated?.id === "deep-dive" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            {activeGenerated.concepts.map((concept, index) => (
              <details className="deep-dive-item" key={`${concept.title}-${index}`}>
                <summary><strong>{concept.title}</strong><ChevronDown aria-hidden="true" /></summary>
                <p>{concept.explanation}</p>
                <p><strong>{ui("Worked example:")}</strong> {concept.workedExample}</p>
                <p><strong>{ui("Limitation:")}</strong> {concept.limitation}</p>
              </details>
            ))}
          </section>
        )}
        {activeGenerated?.id === "mistakes" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            {activeGenerated.mistakes.map((mistake, index) => (
              <article className="mistake-row" key={`${mistake.misconception}-${index}`}>
                <span className="concept-index">0{index + 1}</span>
                <div><h3>{ui("Misconception")}</h3><p>{mistake.misconception}</p></div>
                <div><h3>{ui("Correction")}</h3><p>{mistake.correction}</p></div>
                <div><h3>{ui("Why and prevention")}</h3><p>{mistake.reason}</p><p>{mistake.prevention}</p></div>
              </article>
            ))}
          </section>
        )}
        {activeGenerated?.id === "applications" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            <div className="applications-list">
              {activeGenerated.applications.map((application, index) => (
                <article className="application-row" key={`${application.domain}-${index}`}>
                  <h3>{application.domain}</h3>
                  <p><strong>{ui("Problem:")}</strong> {application.problem}</p>
                  <p><strong>{ui("Solution:")}</strong> {application.solution}</p>
                  <p><strong>{ui("Benefit:")}</strong> {application.benefit}</p>
                </article>
              ))}
            </div>
          </section>
        )}
        {activeGenerated?.id === "interview" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            <div className="concept-details">
              {activeGenerated.questions.map((item, index) => (
                <details key={item.id}>
                  <summary><span className="concept-index">{index + 1}</span><strong>{item.question}</strong><span className="difficulty-chip">{labels[`difficulty_${labels[`difficulty_${item.difficulty}`]}`]}</span><ChevronDown aria-hidden="true" /></summary>
                  <div className="concept-body"><p><strong>{ui("Answer:")}</strong> {item.answer}</p><p><strong>{ui("Why:")}</strong> {item.explanation}</p></div>
                </details>
              ))}
            </div>
          </section>
        )}
        {activeGenerated?.id === "quiz" && (
         <GeneratedQuiz
  section={activeGenerated}
  answers={answers}
  setAnswers={setAnswers}
  onProgress={onProgress}
  topic={lesson.topic}
  language={language}
  labels={labels}
/>
        )}
        {activeGenerated?.id === "flashcards" && (
          <GeneratedFlashcards section={activeGenerated} topic={lesson.topic} onVisibleText={setFlashcardNarration} />
        )}
        {activeGenerated?.id === "projects" && (
          <section className="studio-section">
            <h2>{activeGenerated.title}</h2>
            {activeGenerated.projects.map((project, index) => (
              <article className="project-guide" key={`${project.title}-${index}`}>
                <div className="project-heading"><span className="concept-index">{ui("Project")} {index + 1}</span><h3>{project.title}</h3><span className="difficulty-chip">{labels[`difficulty_${project.difficulty}`]}</span></div>
                <p><strong>{ui("Objective:")}</strong> {project.objective}</p>
                <p><strong>{ui("Prerequisites:")}</strong> {project.prerequisites.join(" · ")}</p>
                <p><strong>{ui("Free tools:")}</strong> {project.freeTools.join(" · ")}</p>
                <h4>{ui("Implementation")}</h4>
                <ol>{project.steps.map((step, stepIndex) => <li key={`${stepIndex}-${step}`}>{step}</li>)}</ol>
                <p><strong>{ui("Expected result:")}</strong> {project.expectedResult}</p>
                <p><strong>{ui("Learning outcomes:")}</strong> {project.learningOutcomes.join(" · ")}</p>
              </article>
            ))}
          </section>
        )}
      </div>
      </div>
      </div>

      {stepBlocks > 0 && (
        <p className="studio-process-hint"><ArrowRight aria-hidden="true" /> {labels.processInVisualize}</p>
      )}

      <section className="followup-panel">
        <div>
          <span className="followup-kicker">{labels.askMore}</span>
          <h2>{labels.followupTitle}</h2>
          <p>{labels.followupText}</p>
        </div>
        <form onSubmit={(event) => void askFollowUp(event)}>
          <label className="sr-only" htmlFor="followup-question">{labels.followupTitle}</label>
          <input
            id="followup-question"
            value={followUp}
            onChange={(event) => setFollowUp(event.target.value)}
            placeholder={labels.followupPlaceholder}
            maxLength={180}
            minLength={2}
            required
          />
          <Button type="submit" disabled={followUpBusy}>
            {followUpBusy ? <LoaderCircle className="animate-spin" /> : <Send />}
            {labels.sendFollowup}
          </Button>
        </form>
        {followUpError && <p className="followup-error" role="alert">{followUpError}</p>}
        {followUpAnswer && (
          <article className="followup-answer" role="status">
            <strong>{labels.followupAnswer}</strong>
            <p>{followUpAnswer}</p>
          </article>
        )}
      </section>
    </section>
  );
}

