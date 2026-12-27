"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { driver, type DriveStep, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { useLearningLanguage } from "./lib/learning-history";

const WELCOME_KEY = "skillsathi.onboarding.welcome.v1";

const tourCopy = {
  0: {
    welcomeTitle: "Welcome to SkillSathi AI",
    welcomeText: "Take a quick tour of learning, voice, roadmaps and document features.",
    start: "Start Tour",
    skip: "Skip Tour",
    dontShow: "Don't Show Again",
    close: "Close",
    takeTour: "Take a Tour",
    next: "Next",
    back: "Back",
    finish: "Finish",
    languageTitle: "Choose your language",
    languageText: "Use the language selector to switch interface and learning language.",
    topicTitle: "Start with a topic",
    topicText: "Type a topic here, or use the Saaras microphone to speak it.",
    voiceTitle: "Ask with your voice",
    voiceText: "The microphone uses Saaras and stops automatically after silence.",
    modesTitle: "Choose how to learn",
    modesText: "Pick a visual lesson, quiz or flashcards.",
    difficultyTitle: "Set the difficulty",
    difficultyText: "Choose beginner, intermediate or advanced.",
    generateTitle: "Generate your lesson",
    generateText: "Create a lesson from the topic and preferences.",
    documentsTitle: "Learn from documents",
    documentsText: "Upload and explore document-based learning.",
    roadmapTitle: "Plan a learning roadmap",
    roadmapText: "Create a roadmap or use voice for the learning goal.",
    dashboardTitle: "Track your learning",
    dashboardText: "Open My Learning to revisit saved lessons and progress.",
    voiceExplainTitle: "Listen with Bulbul",
    voiceExplainText: "Generate audio for the displayed lesson when requested.",
    sectionsTitle: "Explore 11 sections",
    sectionsText: "Use the sidebar or mobile section selector.",
    quizTitle: "Practice with quizzes",
    quizText: "Answer questions and review your progress.",
    flashcardsTitle: "Review flashcards",
    flashcardsText: "Reveal cards and mark them known or for practice.",
    adaptiveTitle: "Adaptive learning",
    adaptiveText: "Retake weak concepts or start personalized practice.",
    roadmapVoiceTitle: "Speak a roadmap goal",
    roadmapVoiceText: "Voice input fills the editable goal field.",
    documentTitle: "Choose document content",
    documentText: "Select extracted chapters or topics for document-grounded learning.",
  },
  1: {
    welcomeTitle: "SkillSathi AI కి స్వాగతం",
    welcomeText: "అభ్యాసం, వాయిస్, మార్గాలు మరియు డాక్యుమెంట్ లక్షణాల గురించి త్వరగా తెలుసుకోండి.",
    start: "టూర్ ప్రారంభించండి",
    skip: "టూర్ వదిలేయండి",
    dontShow: "మళ్లీ చూపవద్దు",
    close: "మూసివేయండి",
    takeTour: "టూర్ తీసుకోండి",
    next: "తదుపరి",
    back: "వెనుక",
    finish: "పూర్తి",
    languageTitle: "భాష ఎంచుకోండి",
    languageText: "ఇంటర్ఫేస్ మరియు అభ్యాస భాష మార్చడానికి సెలెక్టర్ ఉపయోగించండి.",
    topicTitle: "ఒక అంశంతో ప్రారంభించండి",
    topicText: "ఇక్కడ టైప్ చేయండి లేదా Saaras మైక్రోఫోన్‌తో మాట్లాడండి.",
    voiceTitle: "మీ వాయిస్‌తో అడగండి",
    voiceText: "మైక్రోఫోన్ Saaras ఉపయోగించి నిశ్శబ్దం తర్వాత ఆటోమేటిక్గా ఆగుతుంది.",
    modesTitle: "అభ్యాస విధానం ఎంచుకోండి",
    modesText: "దృశ్య పాఠం, క్విజ్ లేదా ఫ్లాష్‌కార్డులు ఎంచుకోండి.",
    difficultyTitle: "స్థాయి ఎంచుకోండి",
    difficultyText: "ప్రారంభ, మధ్యస్థ లేదా ఉన్నత స్థాయి ఎంచుకోండి.",
    generateTitle: "పాఠాన్ని రూపొందించండి",
    generateText: "అంశం మరియు ఎంపికలతో పాఠం రూపొందించండి.",
    documentsTitle: "డాక్యుమెంట్లతో నేర్చుకోండి",
    documentsText: "డాక్యుమెంట్ ఆధారిత అభ్యాసం కోసం అప్లోడ్ చేసి అన్వేషించండి.",
    roadmapTitle: "అభ్యాస మార్గం రూపొందించండి",
    roadmapText: "మార్గం రూపొందించండి లేదా లక్ష్యం కోసం వాయిస్ ఉపయోగించండి.",
    dashboardTitle: "అభ్యాసం ట్రాక్ చేయండి",
    dashboardText: "సేవ్ చేసిన పాఠాలు మరియు పురోగతి చూడటానికి నా అభ్యాసం తెరవండి.",
    voiceExplainTitle: "Bulbul‌తో వినండి",
    voiceExplainText: "అభ్యాస కంటెంట్‌కు అడిగినప్పుడు మాత్రమే ఆడియో రూపొందించండి.",
    sectionsTitle: "11 విభాగాలను అన్వేషించండి",
    sectionsText: "సైడ్బార్ లేదా మొబైల్ విభాగ సెలెక్టర్ ఉపయోగించండి.",
    quizTitle: "క్విజ్‌తో అభ్యాసం",
    quizText: "ప్రశ్నలకు సమాధానం ఇచ్చి పురోగతి పరిశీలించండి.",
    flashcardsTitle: "ఫ్లాష్‌కార్డులు",
    flashcardsText: "కార్డులు తిప్పి తెలిసిన/అభ్యాసం కావాలి అని గుర్తించండి.",
    adaptiveTitle: "అనుకూల అభ్యాసం",
    adaptiveText: "బలహీన అంశాలను మళ్లీ నేర్చుకోండి లేదా వ్యక్తిగత అభ్యాసం ప్రారంభించండి.",
    roadmapVoiceTitle: "మార్గ లక్ష్యాన్ని మాట్లాడండి",
    roadmapVoiceText: "వాయిస్ ఇన్‌పుట్ సవరించదగిన లక్ష్య ఫీల్డ్ని भरుతుంది.",
    documentTitle: "డాక్యుమెంట్ కంటెంట్ ఎంచుకోండి",
    documentText: "డాక్యుమెంట్ ఆధారిత అభ్యాసానికి సంగ్రహించిన అధ్యాయాలు/అంశాలు ఎంచుకోండి.",
  },
  2: {
    welcomeTitle: "SkillSathi AI में आपका स्वागत है",
    welcomeText: "लर्निंग, वॉइस, रोडमैप और डॉक्यूमेंट सुविधाओं का छोटा टूर लें।",
    start: "टूर शुरू करें",
    skip: "टूर छोड़ें",
    dontShow: "फिर न दिखाएँ",
    close: "बंद करें",
    takeTour: "टूर लें",
    next: "आगे",
    back: "पीछे",
    finish: "समाप्त",
    languageTitle: "भाषा चुनें",
    languageText: "इंटरफ़ेस और सीखने की भाषा बदलने के लिए भाषा चयनकर्ता उपयोग करें।",
    topicTitle: "किसी विषय से शुरू करें",
    topicText: "यहाँ लिखें या Saaras माइक्रोफ़ोन से बोलें।",
    voiceTitle: "अपनी आवाज़ से पूछें",
    voiceText: "माइक्रोफ़ोन Saaras उपयोग करता है और मौन के बाद अपने आप रुकता है।",
    modesTitle: "सीखने का तरीका चुनें",
    modesText: "विज़ुअल पाठ, क्विज़ या फ्लैशकार्ड चुनें।",
    difficultyTitle: "कठिनाई चुनें",
    difficultyText: "शुरुआती, मध्यवर्ती या उन्नत चुनें।",
    generateTitle: "पाठ बनाएँ",
    generateText: "विषय और विकल्पों से पाठ बनाएँ।",
    documentsTitle: "डॉक्यूमेंट से सीखें",
    documentsText: "डॉक्यूमेंट-आधारित सीखने के लिए अपलोड और खोजें।",
    roadmapTitle: "सीखने का रोडमैप बनाएँ",
    roadmapText: "रोडमैप बनाएँ या लक्ष्य बोलने के लिए वॉइस उपयोग करें।",
    dashboardTitle: "अपनी पढ़ाई ट्रैक करें",
    dashboardText: "सेव किए गए पाठ और प्रगति देखने के लिए मेरी पढ़ाई खोलें।",
    voiceExplainTitle: "Bulbul से सुनें",
    voiceExplainText: "दिखाए गए पाठ के लिए केवल अनुरोध पर ऑडियो बनाएँ।",
    sectionsTitle: "11 भाग खोजें",
    sectionsText: "साइडबार या मोबाइल भाग चयनकर्ता उपयोग करें।",
    quizTitle: "क्विज़ से अभ्यास",
    quizText: "प्रश्नों के जवाब दें और प्रगति देखें।",
    flashcardsTitle: "फ्लैशकार्ड देखें",
    flashcardsText: "कार्ड पलटें और ज्ञात या अभ्यास में रखें।",
    adaptiveTitle: "अनुकूली सीखना",
    adaptiveText: "कमज़ोर अवधारणाएँ फिर सीखें या व्यक्तिगत अभ्यास शुरू करें।",
    roadmapVoiceTitle: "रोडमैप लक्ष्य बोलें",
    roadmapVoiceText: "वॉइस इनपुट संपादन योग्य लक्ष्य भरता है।",
    documentTitle: "डॉक्यूमेंट सामग्री चुनें",
    documentText: "डॉक्यूमेंट-आधारित सीखने के लिए निकाले गए अध्याय/विषय चुनें।",
  },
} as const;

type TourKind = "main" | "lesson" | "roadmap" | "documents";

function isVisible(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return style.display !== "none" &&
    style.visibility !== "hidden" &&
    rect.width > 0 &&
    rect.height > 0;
}

function tourTarget(selectors: string): () => Element {
  return () => {
    const candidates = Array.from(document.querySelectorAll(selectors));
    return (candidates.find(isVisible) as HTMLElement | undefined) as Element;
  };
}

function existingSteps(steps: DriveStep[]) {
  return steps.filter((step) => {
    if (!step.element) return true;
    if (typeof step.element === "string") {
      return Array.from(document.querySelectorAll(step.element)).some(isVisible);
    }
    if (typeof step.element === "function") return isVisible(step.element() as Element);
    return isVisible(step.element);
  });
}

export default function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const lang = useLearningLanguage();
  const copy = tourCopy[lang as 0 | 1 | 2] ?? tourCopy[0];
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const activeTour = useRef<Driver | null>(null);
  const welcomeStarted = useRef(false);

  function markWelcome() {
    try { localStorage.setItem(WELCOME_KEY, JSON.stringify({ seen: true, dontShow: false })); } catch {}
  }

  function markDontShow() {
    try { localStorage.setItem(WELCOME_KEY, JSON.stringify({ seen: true, dontShow: true })); } catch {}
  }

  function closeTour() {
    activeTour.current?.destroy();
    activeTour.current = null;
  }

  const startTour = useCallback((kind: TourKind = "main") => {
    closeTour();
    const common = {
      nextBtnText: copy.next,
      prevBtnText: copy.back,
      doneBtnText: copy.finish,
      closeBtnLabel: copy.skip,
      showProgress: true,
      side: (window.innerWidth < 768 ? "bottom" : "right") as "bottom" | "right",
      align: "start" as const,
      popoverClass: "skillsathi-tour",
    };
    let steps: DriveStep[] = [];
    if (kind === "main") {
      steps = [
        { element: tourTarget('[data-tour="language-select"]'), popover: { ...common, title: copy.languageTitle, description: copy.languageText } },
        { element: tourTarget('[data-tour="topic-input"]'), popover: { ...common, title: copy.topicTitle, description: copy.topicText } },
        { element: tourTarget('[data-tour="voice-microphone"]'), popover: { ...common, title: copy.voiceTitle, description: copy.voiceText } },
        { element: tourTarget('[data-tour="learning-modes"]'), popover: { ...common, title: copy.modesTitle, description: copy.modesText } },
        { element: tourTarget('[data-tour="difficulty-select"]'), popover: { ...common, title: copy.difficultyTitle, description: copy.difficultyText } },
        { element: tourTarget('[data-tour="generate-lesson"]'), popover: { ...common, title: copy.generateTitle, description: copy.generateText } },
        { element: tourTarget('[data-tour="explore-section"]'), onHighlightStarted: () => document.getElementById("explore")?.scrollIntoView({ behavior: "smooth", block: "center" }), popover: { ...common, title: copy.modesTitle, description: copy.topicText } },
        { element: tourTarget('[data-tour="roadmap-preview-action"]'), onHighlightStarted: () => document.getElementById("roadmap-intro")?.scrollIntoView({ behavior: "smooth", block: "center" }), popover: { ...common, title: copy.roadmapTitle, description: copy.roadmapText } },
        { element: tourTarget('[data-tour="bulbul-preview"]'), onHighlightStarted: () => document.getElementById("voice")?.scrollIntoView({ behavior: "smooth", block: "center" }), popover: { ...common, title: copy.voiceExplainTitle, description: copy.voiceExplainText } },
        { element: tourTarget('[data-tour="nav-documents"], [data-tour="mobile-menu"]'), popover: { ...common, title: copy.documentsTitle, description: copy.documentsText } },
        { element: tourTarget('[data-tour="nav-dashboard"], [data-tour="mobile-menu"]'), popover: { ...common, title: copy.dashboardTitle, description: copy.dashboardText } },
      ];
    } else if (kind === "lesson") {
      steps = [
        { element: tourTarget('[data-tour="lesson-sections"], [data-tour="lesson-sections-mobile"]'), popover: { ...common, title: copy.sectionsTitle, description: copy.sectionsText } },
        { element: tourTarget('[data-tour="language-select"]'), popover: { ...common, title: copy.languageTitle, description: copy.languageText } },
        { element: tourTarget('[data-tour="bulbul-voice"]'), popover: { ...common, title: copy.voiceExplainTitle, description: copy.voiceExplainText } },
        { element: tourTarget('[data-tour="quiz"]'), popover: { ...common, title: copy.quizTitle, description: copy.quizText } },
        { element: tourTarget('[data-tour="flashcards"]'), popover: { ...common, title: copy.flashcardsTitle, description: copy.flashcardsText } },
        { element: tourTarget('[data-tour="adaptive-learning"]'), popover: { ...common, title: copy.adaptiveTitle, description: copy.adaptiveText } },
      ];
    } else if (kind === "roadmap") {
      steps = [
        { element: tourTarget('[data-tour="roadmap-goal"]'), popover: { ...common, title: copy.topicTitle, description: copy.topicText } },
        { element: tourTarget('[data-tour="voice-microphone"]'), popover: { ...common, title: copy.roadmapVoiceTitle, description: copy.roadmapVoiceText } },
        { element: tourTarget('[data-tour="roadmap-language"]'), popover: { ...common, title: copy.roadmapTitle, description: copy.roadmapText } },
      ];
    } else {
      steps = [
        { element: tourTarget('[data-tour="document-settings"], [data-tour="document-language"]'), popover: { ...common, title: copy.languageTitle, description: copy.languageText } },
        { element: tourTarget('[data-tour="document-chapter"]'), popover: { ...common, title: copy.documentTitle, description: copy.documentText } },
        { element: tourTarget('[data-tour="document-preview"]'), popover: { ...common, title: copy.documentsTitle, description: copy.documentsText } },
      ];
    }

    const launch = () => {
      const filtered = existingSteps(steps);
      if (!filtered.length) return;
      const driverInstance = driver({
        animate: true,
        smoothScroll: true,
        allowClose: true,
        allowScroll: true,
        disableActiveInteraction: true,
        overlayColor: "#151512",
        overlayOpacity: 0.72,
        stagePadding: 8,
        stageRadius: 8,
        scrollIntoView: { block: "center", inline: "center" },
        popoverClass: "skillsathi-tour",
        showButtons: ["previous", "next", "close"],
        showProgress: true,
        nextBtnText: copy.next,
        prevBtnText: copy.back,
        doneBtnText: copy.finish,
        closeBtnLabel: copy.skip,
        skipMissingElement: true,
        steps: filtered,
        onDestroyed: () => {
          activeTour.current = null;
        },
      });
      activeTour.current = driverInstance;
      driverInstance.drive();
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(launch));
  }, [copy]);

  useEffect(() => {
    const start = (event: Event) => {
      const custom = event as CustomEvent<{ kind?: TourKind }>;
      startTour(custom.detail?.kind ?? "main");
    };
    window.addEventListener("skillsathi:start-tour", start);
    return () => window.removeEventListener("skillsathi:start-tour", start);
  }, [startTour]);

  useEffect(() => {
    if (welcomeStarted.current) return;
    welcomeStarted.current = true;
    const timeout = window.setTimeout(() => {
      const hash = window.location.hash;
      if (hash.startsWith("#lesson-session-") || localStorage.getItem(ACTIVE_SESSION_KEY)) return;
      try {
        const raw = localStorage.getItem(WELCOME_KEY);
        if (!raw) {
          setWelcomeOpen(true);
          return;
        }
        const prefs = JSON.parse(raw) as { seen?: boolean; dontShow?: boolean };
        if (!prefs.seen && !prefs.dontShow) setWelcomeOpen(true);
      } catch {
        setWelcomeOpen(true);
      }
    }, 350);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <>
      {children}
      {welcomeOpen && (
        <div className="onboarding-welcome-backdrop" role="presentation">
          <section className="onboarding-welcome box" role="dialog" aria-modal="true" aria-labelledby="onboarding-welcome-title">
            <h2 id="onboarding-welcome-title">{copy.welcomeTitle}</h2>
            <p>{copy.welcomeText}</p>
            <div className="onboarding-welcome-actions">
              <button type="button" className="btn yellow" onClick={() => { markWelcome(); setWelcomeOpen(false); startTour("main"); }}>{copy.start}</button>
              <button type="button" className="btn" onClick={() => { markWelcome(); setWelcomeOpen(false); }}>{copy.skip}</button>
              <button type="button" className="btn plain" onClick={() => { markDontShow(); setWelcomeOpen(false); }}>{copy.dontShow}</button>
              <button type="button" className="onboarding-close" aria-label={copy.close} onClick={() => { markWelcome(); setWelcomeOpen(false); }}>×</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

const ACTIVE_SESSION_KEY = "skillsathi.active-learning-session";
