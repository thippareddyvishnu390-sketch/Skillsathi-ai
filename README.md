# SkillSathi AI

SkillSathi AI is an early-stage project for the Sarvam AI Year-End Hackathon. Its vision is an adaptive, multilingual visual learning agent that can tailor explanations to a learner and make lessons easier to understand with visual aids.

## Project status

The current prototype is a minimal Python integration check: it sends one chat completion request to Sarvam AI using the `sarvam-105b-conversations` model and prints the response. The learning experience, adaptive behavior, visual features, and frontend have not been implemented yet.

## Run the Sarvam API check

From the project directory, create and activate a virtual environment if needed, then install the SDK:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install sarvamai
```

Add your Sarvam API key after `SARVAM_API_KEY=` in `.env`. Do not put the key in source files or share it.

Run the check:

```powershell
.\venv\Scripts\python.exe .\chat.py
```

This makes a live API request. Keep `.env` private; it is excluded by `.gitignore`. Never commit or share your API key.

## Project direction

The project is intended to grow into a learning agent that:

- Adapts explanations and learning flow to the learner.
- Supports multilingual learning.
- Uses visual aids to make concepts clearer.

These are project goals, not features of the current prototype.
