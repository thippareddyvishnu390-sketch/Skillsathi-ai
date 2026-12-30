# SkillSathi AI

SkillSathi AI turns a learner's question into a concise, multilingual learning studio. Sarvam AI classifies intent and returns validated visual blocks; the interface keeps the direct answer visible and organizes supporting material into Overview, Visualize, Examples, and Practice tabs.

## Run locally

Use Node.js 22.6+ or 24. From the `web` directory:

```powershell
npm ci
npm run dev
```

Open <http://localhost:3000>. Set `SARVAM_API_KEY` in `web/.env.local` before requesting a lesson, then restart the dev server. The key is read only by the server route; never use a `NEXT_PUBLIC_` variable or commit the environment file.

The interface supports English, Telugu and Hindi. Language choice is stored centrally and restored across navigation and browser restarts. The supported Sarvam language codes are `en-IN`, `te-IN` and `hi-IN`. Static copy dictionaries share one key set across these three locales. Dynamic lesson, roadmap and document content continues to use the existing educational-object translation routes. Translation completeness is checked with `tests/languages.test.mjs`.

Enter an open-ended topic, select English, Telugu, or Hindi, choose a difficulty and learning mode, and generate a lesson. Lessons and quiz answers are saved in browser local storage; existing saved lessons are migrated when read. Bookmarks are local to this browser. A binary-search topic also offers a fixed, interactive search simulation. Roadmaps and voice explanations use live Sarvam-backed routes when configured.

The Personalized Roadmap Studio's learning-goal field includes the existing Saaras voice input. It uses automatic silence detection, recording status/waveform, cancellation and transcription, and fills the editable 180-character goal field. The selected roadmap output language is not changed by voice recognition/detected language callbacks.

## Guided onboarding

The application includes a Driver.js main tour and contextual tours for the Learning Studio, Roadmap Studio and Document Learning. A welcome dialog appears only for a first unseen visit unless “Don’t Show Again” is selected; skip, close and tour completion preferences are stored locally. Header/mobile navigation include a permanent localized “Take a Tour” replay option. Tours spotlight existing elements, handle missing targets safely and never start AI requests, recording or playback.

The welcome preference check runs after client hydration and only presents the dialog for a first-time browser with no completed/dismissed preference. Mobile “Take a Tour” closes the hamburger menu and waits for menu/target rendering before Driver.js starts.

Tour steps target visible, stable `data-tour` attributes on rendered controls rather than display-wrapper containers. Driver.js scrolls targets into view and uses responsive side/bottom popover placement; hidden, missing or unmounted targets are skipped.

When a main-tour feature has a homepage section, the tour scrolls to that section before spotlighting its preview card or action (for example `#roadmap-intro` and `#voice`) instead of relying on a header navigation link.

Generated lessons use an 11-section explorer. Desktop layouts retain the Neo-Brutalist sidebar navigation; mobile layouts use a full-width, yellow, strongly bordered section dropdown with the section count, current section number, helper text, and prominent chevron. The labels are localized in English, Telugu, and Hindi, and the control supports native keyboard and touch interaction.

## Multilingual Mayura translation

The app shares the existing persisted language preference and localizes static interface copy in English, Telugu, and Hindi. Generated lesson and roadmap content uses the secure `/api/translate` route and Sarvam Mayura (`mayura:v1`) on demand. Translations preserve original records, identifiers, progress, formulas, code, and structural connections; if translation fails, original content remains displayed. Requests are Zod-validated, split at natural boundaries around the 1,000-character limit, bounded for concurrency, cached, and rate-protected. Roadmaps can be translated without regeneration, and document extracted text can be translated while the original document is retained. Voice playback follows the displayed content language and stale audio should be stopped when language changes.

Mayura live API behavior depends on valid `SARVAM_API_KEY` credentials and Sarvam service availability. This repository uses mocked/automated checks for request and response handling; live account/credit and real-language quality tests remain external.

The lesson endpoint explicitly requests the selected output language and checks learner-facing script usage before returning each of the 11 generated sections. A wrong-language response gets one bounded generation retry; a second mismatch returns a retryable error rather than displaying content in the wrong language. The browser validates cached sections on restoration, retains compatible cached content, and cancels/discards obsolete requests when the learner switches language or lesson context. Section requests and cache keys retain the original topic and difficulty, and translation preserves internal schema identifiers and enums. These checks permit programming syntax, proper names, formulas and brief quotations, and are script-based safeguards rather than guarantees of perfect translation or English language detection. Offline regression fixtures cover English, Telugu and Hindi mismatch/recovery, section validation and quiz batching.

## Session persistence

Generated learning sessions use stable history IDs and URL hashes for refresh restoration. Lightweight active-section and quiz state is validated and stored locally; completed section responses remain in the existing section caches. Roadmap state and document extracted text are restored locally when available. Uploaded PDFs are not persisted. Processing jobs may resume status polling only while an authorized owner token remains usable; expired or failed jobs are reported without resubmission. Voice preferences are restored without starting recording or playback. LocalStorage limits/corruption may prevent restoration, and live AI content is never regenerated automatically on refresh.

Rendering and scrolling are stabilized by memoizing parsed learning-history snapshots, guarding lesson state updates by content identity, cancelling stale translation responses, and separating session restoration from normal typing/state updates. Hash scrolling runs only for an actual navigation/hash change; normal autosave, translation and input updates do not reposition the page.

The homepage topic voice control uses the existing Web Audio analyser for voice activity detection. After the microphone is tapped, speech is detected with an adaptive noise threshold and smoothing; recording automatically stops after about 1.8 seconds of continuous silence following speech. If no speech begins within 10 seconds, the recording is cancelled without an empty transcription request. Manual stop and cancel controls, the 30-second maximum, and the existing Sarvam/Saaras transcription flow remain available.

## Visual blocks and safety

The validated block schema supports direct answers, concepts, React Flow diagrams (flowcharts, mind maps, hierarchies, cycles, and architectures), comparison tables, timelines, interactive steps, code examples rendered as text, formulas, charts, real-world examples, quizzes, flashcards, and summaries. Graph nodes and edges have size limits; edge references and table dimensions are validated. Model-generated markup and code are never executed.

The server calls `POST https://api.sarvam.ai/v2/chat/completions` with `sarvam-105b-conversations` and `api-subscription-key`. Current-fact requests are answered with an explicit live-verification notice instead of an unverified name or citation. Request bodies, topics, output tokens, timeouts, and request rates are bounded. Rate counters are in memory and reset when the server process restarts. Live generation uses Sarvam API credits; changing lesson tabs does not make API requests.

## Checks

```powershell
npm run test:fixtures
npm test
npm run lint
npm run typecheck
npm run build
```

The fixtures cover the requested intent/layout cases, invalid graph links, current-fact transparency, and migration of saved history. Use a small number of live requests to check model behavior in addition to these offline tests.
