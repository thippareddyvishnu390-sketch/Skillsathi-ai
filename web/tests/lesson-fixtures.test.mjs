import assert from "node:assert/strict";
import test from "node:test";
import {
  GenerateSectionRequestSchema,
  GeneratedSectionSchema,
  LessonSchema,
} from "../app/lib/lesson-schema.ts";
import {
  LearningHistorySchema,
  LearningRecordSchema,
} from "../app/lib/learning-history.ts";
import { POST } from "../app/api/lesson/route.ts";
import { hasRequestedLanguage, sectionUsesLanguage } from "../app/lib/lesson-language.ts";

const direct = { type: "direct-answer", text: "A concise, topic-specific answer." };
const graph = (type, title) => ({
  type,
  title,
  rootId: "root",
  nodes: [
    { id: "root", label: "Start", detail: "The main idea." },
    { id: "middle", label: "Core step", detail: "What happens next." },
    { id: "end", label: "Outcome", detail: "The result." },
  ],
  edges: [
    { from: "root", to: "middle", label: "leads to" },
    { from: "middle", to: "end", label: "produces" },
  ],
});

const paragraph = (subject) => Array.from({ length: 4 }, (_, index) => (
  `${subject} connects core ideas to practical program behavior. Learners use this model to reason about design choices and trace outcomes in realistic examples ${index + 1}.`
)).join(" ");

const quizQuestions = (count, offset = 0) => Array.from({ length: count }, (_, index) => ({
  id: `question-${offset + index + 1}`,
  question: `Which Java learning concept is tested in question ${offset + index + 1}?`,
  options: ["Compiler phase", "Object reference", "Runtime behavior", "Source syntax"],
  correctAnswerIndex: index % 4,
  explanation: `This answer explains the concept and why the other options do not fit question ${offset + index + 1}.`,
  difficulty: index % 3 === 0 ? "beginner" : index % 3 === 1 ? "intermediate" : "advanced",
  conceptId: `concept-${(offset + index) % 8 + 1}`,
}));

function javaOverview() {
  return {
    id: "overview",
    title: "Java overview",
    parts: ["Definition", "Background", "Importance", "Prerequisites", "Key concepts", "Features", "Analogy", "Objectives"]
      .map((heading) => ({ heading, body: paragraph(`Java ${heading}`) })),
  };
}

function javaVisual() {
  return {
    id: "visual",
    title: "Java architecture",
    diagrams: [
      graph("architecture-diagram", "Java execution architecture"),
      graph("hierarchy-tree", "JDK, JRE, and JVM"),
    ],
  };
}

const fixtures = [
  {
    topic: "How does machine learning work?",
    intent: "explanation",
    visual: graph("mind-map", "Learning loop"),
  },
  {
    topic: "Python vs Java.",
    intent: "comparison",
    visual: {
      type: "comparison-table",
      title: "Language comparison",
      headers: ["Aspect", "Python", "Java"],
      rows: [
        { cells: ["Syntax", "Concise", "Explicit"] },
        { cells: ["Common use", "Automation", "Large applications"] },
      ],
    },
  },
  {
    topic: "Explain neural networks.",
    intent: "explanation",
    visual: graph("architecture-diagram", "Network layers"),
  },
  {
    topic: "How does binary search work?",
    intent: "process",
    visual: graph("flowchart", "Binary search"),
  },
  {
    topic: "Explain the water cycle.",
    intent: "process",
    visual: graph("cycle-diagram", "Water cycle"),
  },
  {
    topic: "History of artificial intelligence.",
    intent: "timeline",
    visual: {
      type: "timeline",
      title: "AI milestones",
      events: [
        { date: "1950", title: "Early questions", detail: "Researchers explore machine intelligence." },
        { date: "1956", title: "Field named", detail: "The Dartmouth workshop popularizes the field." },
      ],
    },
  },
  {
    topic: "Government structure of Andhra Pradesh.",
    intent: "explanation",
    visual: graph("hierarchy-tree", "State government"),
  },
  {
    topic: "Explain machine learning in Telugu.",
    intent: "explanation",
    language: "Telugu",
    visual: {
      type: "concept",
      title: "నేర్చుకునే విధానం",
      explanation: "డేటా నుంచి నమూనాలను గుర్తించి అంచనా వేయడం.",
      terms: [],
    },
  },
  {
    topic: "Generate Python flashcards.",
    intent: "flashcards",
    visual: {
      type: "flashcards",
      cards: [
        { id: "card-1", front: "What does len() return?", back: "The number of items in a sequence." },
        { id: "card-2", front: "What is a list?", back: "An ordered, mutable collection." },
      ],
    },
  },
];

test("topic fixtures validate distinct intent-appropriate visual blocks", () => {
  for (const fixture of fixtures) {
    const localizedDirect = fixture.language === "Telugu"
      ? { type: "direct-answer", text: "యంత్ర అభ్యాసం డేటా నుంచి నమూనాలను నేర్చుకుంటుంది." }
      : direct;
    const lesson = LessonSchema.parse({
      topic: fixture.topic,
      title: fixture.topic,
      intent: fixture.intent,
      difficulty: "beginner",
      verification: "not-required",
      blocks: [localizedDirect, fixture.visual],
    });
    assert.equal(lesson.blocks[0].type, "direct-answer", fixture.topic);
    assert.equal(lesson.blocks[1].type, fixture.visual.type, fixture.topic);
    if (fixture.language === "Telugu") {
      assert.match(lesson.blocks[0].text, /[\u0c00-\u0c7f]/);
    }
  }
});

test("section fixtures enforce complete Java learning content and generalize diagrams", () => {
  const javaStages = Array.from({ length: 5 }, (_, index) => ({
    id: `stage-${index + 1}`,
    title: `Compilation stage ${index + 1}`,
    explanation: `This stage transforms Java source through a defined compiler or runtime operation ${index + 1}.`,
    example: `A Java example demonstrates the state at stage ${index + 1}.`,
    input: "Source or bytecode input",
    output: "Validated next-stage representation",
  }));
  const examples = Array.from({ length: 5 }, (_, index) => ({
    title: `Java example ${index + 1}`,
    scenario: `A practical Java scenario applies the concept in a common application context ${index + 1}.`,
    explanation: `The example explains the mechanism and why this implementation fits its scenario ${index + 1}.`,
    implementation: `public class Example${index + 1} { public static void main(String[] args) { System.out.println("Hello"); } }`,
    outcome: "The program produces a predictable and useful result.",
    expectedOutput: "Hello",
  }));
  const javaSections = [
    javaOverview(),
    javaVisual(),
    { id: "how-it-works", title: "Java execution", stages: javaStages },
    { id: "examples", title: "Examples", examples },
    {
      id: "deep-dive",
      title: "Runtime internals",
      concepts: Array.from({ length: 5 }, (_, index) => ({
        title: `JVM mechanism ${index + 1}`,
        explanation: `The mechanism explains an internal Java runtime behavior with technical detail and relevant trade-offs ${index + 1}.`,
        workedExample: `A worked Java example illustrates mechanism ${index + 1} and its effect.`,
        limitation: "The mechanism has a workload-dependent trade-off.",
      })),
    },
    {
      id: "mistakes",
      title: "Common mistakes",
      mistakes: Array.from({ length: 5 }, (_, index) => ({
        misconception: `A learner assumes Java mechanism ${index + 1} always behaves in one way.`,
        correction: `The correct explanation depends on the runtime context for case ${index + 1}.`,
        reason: `The confusion comes from omitting a relevant language or runtime rule ${index + 1}.`,
        prevention: "Check the rule and verify with a small example.",
      })),
    },
    {
      id: "applications",
      title: "Applications",
      applications: Array.from({ length: 5 }, (_, index) => ({
        domain: `Application domain ${index + 1}`,
        problem: `A real problem in this domain needs a reliable software solution ${index + 1}.`,
        solution: `Java provides a maintainable implementation approach for the problem ${index + 1}.`,
        benefit: "Teams gain portability and a broad ecosystem.",
      })),
    },
    {
      id: "interview",
      title: "Interview questions",
      questions: Array.from({ length: 10 }, (_, index) => ({
        id: `interview-${index + 1}`,
        question: `How does Java mechanism ${index + 1} behave under this condition?`,
        answer: `The answer describes the language or runtime rule for mechanism ${index + 1}.`,
        explanation: `This matters because the rule changes how an application behaves ${index + 1}.`,
        difficulty: "intermediate",
      })),
    },
    { id: "quiz", title: "Java quiz", questions: quizQuestions(10) },
    {
      id: "flashcards",
      title: "Java flashcards",
      cards: Array.from({ length: 15 }, (_, index) => ({
        id: `card-${index + 1}`,
        front: `What does Java concept ${index + 1} mean?`,
        back: `Java concept ${index + 1} describes a distinct language or runtime behavior.`,
      })),
    },
    {
      id: "projects",
      title: "Projects",
      projects: Array.from({ length: 3 }, (_, index) => ({
        title: `Java project ${index + 1}`,
        objective: `Build a small Java tool that solves a real learner problem ${index + 1}.`,
        difficulty: "beginner",
        prerequisites: ["Java basics"],
        freeTools: ["OpenJDK"],
        steps: ["Create the project structure and entry point.", "Implement and test the core behavior.", "Review results and document the outcome."],
        expectedResult: "A working program with a clear, testable result.",
        learningOutcomes: ["Practice Java syntax", "Apply problem decomposition"],
      })),
    },
  ];
  for (const section of javaSections) {
    assert.equal(GeneratedSectionSchema.safeParse(section).success, true, section.id);
    assert.equal(sectionUsesLanguage(section, "English"), true, section.id);
    assert.equal(sectionUsesLanguage(section, "Telugu"), false, section.id);
    assert.equal(sectionUsesLanguage(section, "Hindi"), false, section.id);
  }

  for (const [topic, diagram] of [
    ["Machine Learning", graph("architecture-diagram", "Training and inference")],
    ["Water Cycle", graph("cycle-diagram", "Water cycle")],
    ["Binary Search", graph("flowchart", "Search narrowing")],
  ]) {
    assert.equal(
      GeneratedSectionSchema.safeParse({
        id: "visual",
        title: `${topic} visual`,
        diagrams: [diagram, graph("mind-map", `${topic} concepts`)],
      }).success,
      true,
      topic,
    );
  }

  for (const count of [10, 15, 20]) {
    assert.equal(
      GeneratedSectionSchema.safeParse({ id: "quiz", title: "Quiz", questions: quizQuestions(count) }).success,
      true,
      `${count} quiz questions`,
    );
  }
});

test("section schemas reject incomplete practice and unsafe graph relationships", () => {
  assert.equal(
    GeneratedSectionSchema.safeParse({
      id: "flashcards",
      title: "Incomplete deck",
      cards: Array.from({ length: 1 }, (_, index) => ({
        id: `card-${index + 1}`,
        front: "A complete question prompt",
        back: "A useful answer with enough detail.",
      })),
    }).success,
    false,
  );
  const duplicateOptionQuiz = quizQuestions(10);
  duplicateOptionQuiz[0].options[3] = duplicateOptionQuiz[0].options[0];
  assert.equal(
    GeneratedSectionSchema.safeParse({
      id: "quiz",
      title: "Invalid quiz",
      questions: duplicateOptionQuiz,
    }).success,
    false,
  );
  assert.equal(
    GeneratedSectionSchema.safeParse({
      id: "visual",
      title: "Invalid graph",
      diagrams: [{
        ...graph("flowchart", "Broken links"),
        edges: [{ from: "root", to: "missing", label: "invalid" }],
      }],
    }).success,
    false,
  );
  assert.equal(
    GenerateSectionRequestSchema.safeParse({
      action: "generate-section",
      topic: "Java",
      language: "English",
      difficulty: "beginner",
      sectionId: "quiz",
      questionCount: 12,
    }).success,
    false,
  );
});

test("Java bare-topic classification does not collapse to a direct answer", async () => {
  const oldKey = process.env.SARVAM_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.SARVAM_API_KEY = "fixture-key";
  let sentRequest;
  globalThis.fetch = async (_url, options) => {
    sentRequest = JSON.parse(options.body);
    return new Response(JSON.stringify({
      choices: [{
        finish_reason: "stop",
        message: {
          content: JSON.stringify({
            topic: "Java",
            title: "Java",
            intent: "direct-question",
            difficulty: "beginner",
            verification: "not-required",
            blocks: [{ type: "direct-answer", text: "Java is a general-purpose programming language." }],
          }),
        },
      }],
    }), { status: 200 });
  };
  try {
    const response = await POST(new Request("http://localhost/api/lesson", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "java-topic-fixture" },
      body: JSON.stringify({ topic: "Java", language: "English", mode: "visual-lesson", difficulty: "beginner" }),
    }));
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(payload.lesson.intent, "explanation");
    assert.equal(sentRequest.model, "sarvam-105b-conversations");
    assert.equal(sentRequest.max_tokens, 2000);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = oldKey;
  }
});

test("quiz section generation batches long decks and repairs an invalid response", async () => {
  const oldKey = process.env.SARVAM_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.SARVAM_API_KEY = "fixture-key";
  let calls = 0;
  globalThis.fetch = async (_url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.model, "sarvam-105b-conversations");
    const userContent = JSON.parse(request.messages[1].content);
    assert.equal(request.max_tokens, calls === 0 ? 6000 : 8000);
    assert.equal(userContent.requestedQuestionCount, calls < 2 ? 10 : 5);
    assert.equal(userContent.requestedBatchSize, calls < 2 ? 10 : 5);
    calls += 1;
    const questions = calls === 1 ? quizQuestions(9) : quizQuestions(calls === 2 ? 10 : 5, calls === 2 ? 0 : 10);
    return new Response(JSON.stringify({
      choices: [{
        finish_reason: "stop",
        message: { content: JSON.stringify({ id: "quiz", title: "Java quiz", questions }) },
      }],
    }), { status: 200 });
  };
  try {
    const response = await POST(new Request("http://localhost/api/lesson", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "java-quiz-fixture" },
      body: JSON.stringify({
        action: "generate-section",
        topic: "Java",
        language: "English",
        difficulty: "beginner",
        sectionId: "quiz",
        questionCount: 15,
        learningObjectives: [],
        lessonContext: "Java programming language.",
      }),
    }));
    const payload = await response.json();
    assert.equal(response.status, 200);
    assert.equal(calls, 3);
    assert.equal(payload.section.questions.length, 15);
    assert.equal(new Set(payload.section.questions.map((item) => item.id)).size, 15);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = oldKey;
  }
});

const localizedOverview = (language) => {
  const samples = {
    English: ["Gaming overview", "Understanding games", "Playing a game involves rules, goals and decisions. Players learn how to solve problems by practicing and exploring different strategies."],
    Telugu: ["గేమింగ్ యొక్క అవలోకనం", "ఆటలను అర్థం చేసుకోవడం", "ఆటల్లో నియమాలు లక్ష్యాలు మరియు నిర్ణయాలు ఉంటాయి. ఆటగాళ్లు సాధన చేస్తూ సమస్యలను పరిష్కరించడం మరియు కొత్త వ్యూహాలను నేర్చుకుంటారు."],
    Hindi: ["गेमिंग का परिचय", "खेलों को समझना", "खेलों में नियम, लक्ष्य और निर्णय होते हैं। खिलाड़ी अभ्यास करते हुए समस्याओं को हल करना और नई रणनीतियाँ सीखते हैं।"],
  };
  const [title, heading, body] = samples[language];
  return { id: "overview", title, parts: Array.from({ length: 8 }, (_, index) => ({
    heading: `${heading} ${index + 1}`,
    body: Array.from({ length: 5 }, () => body).join(" "),
  })) };
};

test("section language checks ignore structural keys and code, allow brief quotes and neutral formulas", () => {
  for (const language of ["English", "Telugu", "Hindi"]) {
    const fixture = localizedOverview(language);
    assert.equal(GeneratedSectionSchema.safeParse(fixture).success, true);
    for (const selected of ["English", "Telugu", "Hindi"]) {
      assert.equal(sectionUsesLanguage(fixture, selected), language === selected, `${language} under ${selected}`);
    }
  }
  const english = localizedOverview("English");
  english.title = "గేమింగ్ యొక్క అవలోకనం";
  assert.equal(sectionUsesLanguage(english, "English"), false, "a Telugu heading must not slip into an English section");
  assert.equal(sectionUsesLanguage({ id: "example", title: "Programming", explanation: "This program prints a short greeting to the screen.", implementation: 'print("నమస్తే")' }, "English"), true);
  assert.equal(hasRequestedLanguage('In Telugu, the greeting "నమస్తే" means hello.', "English"), true);
  assert.equal(hasRequestedLanguage("2 + 2 = 4", "English"), true);
});

test("wrong-language Sarvam responses retry with the selected language and never return mismatched sections", async () => {
  const oldKey = process.env.SARVAM_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.SARVAM_API_KEY = "fixture-key";
  try {
    for (const [selected, wrong] of [["English", "Telugu"], ["Telugu", "Hindi"], ["Hindi", "English"]]) {
      for (const recovers of [true, false]) {
        let calls = 0;
        globalThis.fetch = async (_url, options) => {
          const request = JSON.parse(options.body);
          assert.equal(JSON.parse(request.messages[1].content).outputLanguage, selected);
          assert.match(request.messages[0].content, new RegExp(`selected output language is ${selected}`));
          calls += 1;
          const fixture = localizedOverview(recovers && calls === 2 ? selected : wrong);
          return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(fixture) } }] }), { status: 200 });
        };
        const response = await POST(new Request("http://localhost/api/lesson", {
          method: "POST",
          headers: { "content-type": "application/json", "x-real-ip": `language-${selected}-${recovers}` },
          body: JSON.stringify({ action: "generate-section", topic: "What is gaming?", language: selected, difficulty: "beginner", sectionId: "overview" }),
        }));
        const payload = await response.json();
        assert.equal(calls, 2);
        assert.equal(response.status, recovers ? 200 : 502, JSON.stringify(payload));
        if (recovers) assert.equal(sectionUsesLanguage(payload.section, selected), true);
        else {
          assert.match(payload.error, /requested language/);
          assert.equal(payload.section, undefined);
        }
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = oldKey;
  }
});

test("malformed graph references, comparison rows, and current-fact claims are rejected", () => {
  const base = {
    topic: "binary search",
    title: "Binary search",
    intent: "process",
    difficulty: "beginner",
    verification: "not-required",
    blocks: [direct, graph("flowchart", "Search")],
  };
  assert.equal(LessonSchema.safeParse(base).success, true);
  assert.equal(
    LessonSchema.safeParse({
      ...base,
      blocks: [direct, { ...graph("flowchart", "Search"), edges: [{ from: "root", to: "missing" }] }],
    }).success,
    false,
  );
  assert.equal(
    LessonSchema.safeParse({
      ...base,
      blocks: [
        direct,
        {
          type: "comparison-table",
          title: "Comparison",
          headers: ["A", "B"],
          rows: [{ cells: ["only one"] }, { cells: ["A", "B"] }],
        },
      ],
    }).success,
    false,
  );
  assert.equal(
    LessonSchema.safeParse({
      ...base,
      intent: "current-fact",
    }).success,
    false,
  );
});

test("existing local history migrates without dropping quiz progress or bookmarks", () => {
  const legacyLesson = {
    title: "Old lesson",
    introduction: "A preserved introduction.",
    visualFormat: "flowchart",
    keyConcepts: [1, 2, 3].map((n) => ({ title: `Concept ${n}`, description: `Description ${n}` })),
    steps: [1, 2, 3].map((n) => ({ title: `Step ${n}`, explanation: `Explanation ${n}` })),
    visualCards: [1, 2, 3].map((n) => ({ title: `Visual ${n}`, description: `Card detail ${n}`, iconId: "book" })),
    realWorldExamples: [1, 2].map((n) => ({ title: `Example ${n}`, description: `Example detail ${n}` })),
    summary: "Old summary.",
    quizQuestions: [1, 2, 3].map(() => ({
      question: "Question?",
      options: ["A", "B", "C", "D"],
      correctAnswerIndex: 0,
      explanation: "Because A.",
    })),
  };
  const parsed = LearningHistorySchema.parse([{
    id: "legacy-1",
    topic: "Legacy topic",
    language: "English",
    mode: "visual-lesson",
    lesson: legacyLesson,
    createdAt: "2026-01-01T00:00:00.000Z",
    answered: 2,
    correct: 1,
    completed: false,
    bookmarked: true,
  }]);
  assert.equal(parsed[0].lesson.blocks[0].type, "direct-answer");
  assert.equal(parsed[0].answered, 2);
  assert.equal(parsed[0].correct, 1);
  assert.equal(parsed[0].bookmarked, true);
  assert.equal(LearningRecordSchema.safeParse(parsed[0]).success, true);
});

test("current office-holder questions disclose that live verification is unavailable", async () => {
  const response = await POST(new Request("http://localhost/api/lesson", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      topic: "Who is the current Chief Minister of Andhra Pradesh?",
      language: "English",
      difficulty: "beginner",
    }),
  }));
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.lesson.intent, "current-fact");
  assert.equal(payload.lesson.verification, "not-live-verified");
  assert.match(payload.lesson.blocks[0].text, /can’t verify current facts live/i);
  assert.doesNotMatch(payload.lesson.blocks[0].text, /N\.?\s*Chandrababu|current Chief Minister is/i);
});
