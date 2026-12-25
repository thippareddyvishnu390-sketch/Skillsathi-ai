# SkillSathi AI

**Stop memorizing. Start understanding.**

SkillSathi AI is a multilingual visual-learning studio for the Sarvam AI Year-End Hackathon. It classifies learning intent, answers questions directly, and turns the request into concise, validated diagrams and practice in English, Telugu, or Hindi.

## What works today

- Sarvam 105B intent-aware lesson generation, with beginner/intermediate/advanced levels.
- An Overview / Visualize / Examples / Practice workspace, with interactive React Flow diagrams, quizzes, and flashcards.
- A predefined binary-search simulation, follow-up questions, bookmarks, and browser-local learning history.
- A current-fact safety response when live verification is unavailable.
- Clearly labeled sample lessons that do not use the API.

The lesson API key stays server-side. Generated content is validated with Zod; model-generated HTML, SVG, and code are never executed. Roadmap generation and voice explanations remain upcoming; arbitrary simulations and adaptive learning are not implemented.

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
