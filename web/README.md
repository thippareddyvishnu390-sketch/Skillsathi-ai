# SkillSathi AI

SkillSathi AI turns a learner's question into a concise, multilingual learning studio. Sarvam AI classifies intent and returns validated visual blocks; the interface keeps the direct answer visible and organizes supporting material into Overview, Visualize, Examples, and Practice tabs.

## Run locally

Use Node.js 22.6+ or 24. From the `web` directory:

```powershell
npm ci
npm run dev
```

Open <http://localhost:3000>. Set `SARVAM_API_KEY` in `web/.env.local` before requesting a lesson, then restart the dev server. The key is read only by the server route; never use a `NEXT_PUBLIC_` variable or commit the environment file.

Enter an open-ended topic, select English, Telugu, or Hindi, choose a difficulty and learning mode, and generate a lesson. Lessons and quiz answers are saved in browser local storage; existing saved lessons are migrated when read. Bookmarks are local to this browser. A binary-search topic also offers a fixed, interactive search simulation. Roadmap generation and voice explanations remain upcoming.

## Visual blocks and safety

The validated block schema supports direct answers, concepts, React Flow diagrams (flowcharts, mind maps, hierarchies, cycles, and architectures), comparison tables, timelines, interactive steps, code examples rendered as text, formulas, charts, real-world examples, quizzes, flashcards, and summaries. Graph nodes and edges have size limits; edge references and table dimensions are validated. Model-generated markup and code are never executed.

The server calls `POST https://api.sarvam.ai/v2/chat/completions` with `sarvam-105b-conversations` and `api-subscription-key`. Current-fact requests are answered with an explicit live-verification notice instead of an unverified name or citation. Request bodies, topics, output tokens, timeouts, and request rates are bounded. Rate counters are in memory and reset when the server process restarts. Live generation uses Sarvam API credits; changing lesson tabs does not make API requests.

## Checks

```powershell
npm run test:fixtures
npm run lint
npm run typecheck
npm run build
```

The fixtures cover the requested intent/layout cases, invalid graph links, current-fact transparency, and migration of saved history. Use a small number of live requests to check model behavior in addition to these offline tests.
