# SkillSathi AI

### Stop memorizing. Start understanding.

SkillSathi AI is a multilingual, voice-enabled AI learning
platform built for the Sarvam AI Year-End Hackathon.

It helps students understand complex topics through structured
lessons, interactive diagrams, quizzes, flashcards, personalized
roadmaps and voice explanations in English, Telugu and Hindi.

## Live Demo

https://skillsathi-ai.vercel.app/

## The Problem

Traditional learning platforms often rely on memorization,
lengthy explanations and English-first content.

SkillSathi makes learning more accessible by transforming
a learner's questions into personalized, visual and
interactive educational experiences.

## Key Features

- AI-powered lesson generation for educational topics.
- English, Telugu and Hindi language support.
- Voice-based topic input with automatic silence detection.
- Interactive visual diagrams and programming simulations.
- Beginner, intermediate and advanced difficulty levels.
- Personalized quizzes with 10, 15 or 20 questions.
- Flashcards and adaptive learning recommendations.
- Personalized learning roadmaps with voice input.
- PDF-based learning using Sarvam Document AI.
- Voice explanations with playback and speed controls.
- Follow-up questions and bookmarked lessons.
- Browser-local learning history and progress restoration.
- Responsive mobile interface and interactive guided tours.

## 11-Section Learning Studio

1. Overview
2. Visual Explanation
3. How It Works
4. Real-World Examples
5. Deep Dive
6. Common Mistakes
7. Applications
8. Interview Questions
9. Quick Quiz
10. Flashcards
11. Mini Project Ideas

## Sarvam AI Integrations

| Product | Purpose |
|---|---|
| Sarvam 105B | Lesson generation, quizzes, roadmaps and adaptive learning |
| Saaras | Multilingual speech-to-text input |
| Bulbul | Natural voice explanations |
| Mayura | Translation across supported languages |
| Document AI | PDF extraction and document-grounded learning |

## Technology Stack

- Frontend: Next.js, React, TypeScript
- Backend: Next.js server-side API routes
- Styling: CSS, Neo-Brutalism design
- Interactive diagrams: React Flow
- Guided onboarding: Driver.js
- Validation: Zod
- Storage: Browser local storage
- Deployment: Vercel
- AI services: Sarvam AI

## Application Architecture

    Learner
       |
       v
    SkillSathi AI Frontend
       |
       v
    Next.js Server API Routes
       |
       +-- Sarvam 105B
       +-- Saaras
       +-- Bulbul
       +-- Mayura
       +-- Document AI
       |
       v
    Validated Learning Content
       |
       v
    Interactive Learning Studio

## Latest Improvements

- Selected-language validation for all 11 generated lesson sections: mismatched responses are retried, and invalid cached sections are regenerated rather than displayed. Older requests cannot overwrite a section after switching languages.

- Increased the initial lesson output token budget.
- Added a bounded automatic retry for truncated lesson responses.
- Improved voice generation recovery from temporary failures.
- Implemented quiz batching for 10, 15 and 20 questions.
- Improved localization of generated lesson content and UI labels.
- Preserved structured response validation.
- Preserved existing learning history and session restoration.

## Run Locally

Requirements: Node.js 22 or 24 and a valid Sarvam API key.

```powershell
cd web
npm ci
```

Create `web/.env.local` and configure:

```env
SARVAM_API_KEY=your_api_key_here
```

Start the application:

```powershell
npm run dev
```

Open http://localhost:3000.

## Code Quality and Validation

```powershell
npm run test:fixtures
npm run lint
npm run typecheck
npm run build
```

The latest local production build and TypeScript checks passed.

Live API functionality depends on valid credentials,
available credits and Sarvam service availability.

## Security and Privacy

- API keys remain server-side.
- Generated structured content is validated with Zod.
- Model-generated executable markup is never executed.
- Learning history is stored locally in the browser.
- Uploaded PDFs are not permanently stored by the app.
- Rate limiting is applied to protect public API routes.

## Current Limitations

- AI-generated content may require factual verification.
- Some translations may retain necessary technical terminology.
- Large AI requests may require additional processing time.
- Learning progress is currently browser-local.
- Live API workflows require ongoing verification.

## Project Structure

    skillsathi-ai/
    ├── web/          # Next.js application
    ├── chat.py       # Python Sarvam API smoke test
    ├── README.md
    └── .gitignore

See [Web Application Documentation](./web/README.md)
for additional implementation details.

## Built For

Sarvam AI Year-End Hackathon

Developed by Vishnu Thippareddy

Making AI-powered education more accessible through
Indian languages, visual learning and voice technology.
