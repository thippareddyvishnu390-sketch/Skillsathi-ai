# SkillSathi AI

**Stop memorizing. Start understanding.**

SkillSathi AI is a multilingual visual-learning studio for the Sarvam AI Year-End Hackathon. It classifies learning intent, answers questions directly, and turns the request into concise, validated diagrams and practice in English, Telugu, or Hindi.

## What works today

- Sarvam 105B intent-aware lesson generation, with beginner/intermediate/advanced levels.
- An Overview / Visualize / Examples / Practice workspace, with interactive React Flow diagrams, quizzes, and flashcards.
- A predefined binary-search simulation, follow-up questions, bookmarks, and browser-local learning history.
- A current-fact safety response when live verification is unavailable.
- Clearly labeled sample lessons that do not use the API.
- Improved lesson navigation with an accessible 11-section selector, localized section explorer labels, and a prominent mobile dropdown while preserving the desktop sidebar.
- Shared, persisted English/Telugu/Hindi language preferences with local static dictionaries and on-demand Mayura (`mayura:v1`) translation for generated lesson, roadmap, and document content. The secure `/api/translate` route validates input/output, splits text near the 1,000-character limit, bounds concurrency, caches results, and retains original content on failure.
- Learning sessions, lesson section responses and quiz state use URL/local-storage restoration; roadmaps persist active state and document extracted text can be restored locally (PDF uploads are not stored). Restoring is validated and never regenerates saved AI content automatically.
- Centralized support for English, Telugu and Hindi, with persistent global selection and Sarvam language codes.
- React/scroll stability: learning-history snapshots are memoized, lesson route restoration compares content before updating state, translation responses are cancelled when stale, and hash navigation scrolls only for actual hash/page changes rather than typing or persistence updates.
- The Personalized Roadmap Studio accepts learning goals by the existing Saaras voice input, including automatic silence detection and editable transcripts, while the explicitly selected roadmap output language remains unchanged.
- Professional Driver.js onboarding with a first-visit welcome dialog, persisted welcome preferences and manual “Take a Tour” replay. Main and contextual tours cover learning, roadmaps and documents without triggering AI, microphone or audio actions.
- Welcome preferences are initialized after hydration and returning/dismissed users are not prompted again. Mobile manual replay closes the hamburger menu before Driver.js initializes.
- Driver.js tour targets use stable `data-tour` attributes on visible controls; missing/hidden targets are omitted and steps scroll the actual control into view with responsive popover placement.
- Homepage feature tours scroll to the corresponding `#explore`, `#roadmap-intro` and `#voice` sections and spotlight the rendered feature card or action, rather than only header navigation links.
- Homepage voice input with Web Audio voice activity detection: recording starts on tap, automatically stops after approximately 1.8 seconds of silence following speech, and cancels silently without sending audio if no speech is detected within 10 seconds. Manual stop/cancel controls remain available, and the existing 30-second limit is preserved.

The lesson API key stays server-side. Generated content is validated with Zod; model-generated HTML, SVG, and code are never executed. Sarvam-backed roadmap, adaptive-learning, translation, transcription, TTS and Document AI routes are implemented behind the server API; live behavior requires valid credentials and service availability.

## Run the web app

Use Node.js 22 or 24. In PowerShell:

```powershell
cd .\web
npm ci
npm run dev
```

Set `SARVAM_API_KEY` in `web/.env.local` before starting the app. Never expose it through a `NEXT_PUBLIC_` variable, client code, logs, or source control. Live lesson generation uses Sarvam API credits. See [the web app README](./web/README.md) for details and validation commands.

Run the offline fixtures and code checks from `web` with `npm run test:fixtures`, `npm run lint`, `npm run typecheck`, and `npm run build`.

## Python API smoke test

The original Python API test remains available and reads `SARVAM_API_KEY` from the project `.env` file:

```powershell
.\venv\Scripts\python.exe .\chat.py
```

Keep the root `.env` and `web/.env.local` private and excluded by `.gitignore`.
