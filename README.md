# FounderReach — AI Cold-Emailing & Indian Startup Outreach Platform

**Live Web App:** https://founder-reach-three.vercel.app  
**Source Repository:** https://github.com/Alphashivesh/FounderReach

**FounderReach** is an end-to-end startup discovery and personalized cold-emailing platform built for software engineers targeting high-growth Indian startups. Candidates upload a PDF resume (or select a preset profile), view an AI-ranked list of 30 curated Indian startup founders with explainable match rationales, generate formal fact-grounded outreach emails, run safe test deliveries to their own inbox, and track responses in a chronological pipeline.

> *Note: The FastAPI backend runs on Render's free tier and may take ~25–35 seconds to wake up on the first request after inactivity. The frontend automatically retries and displays a status banner while the server initializes.*

## Core Capabilities

1. **Candidate Background & PDF CV Extraction:** Parses uploaded PDF resumes in memory via **PyMuPDF (`fitz`)** to extract education, technical skills, domain interests, and project/internship experience—with zero external API calls.
2. **Curated Indian Startup Database (`30 Startups`):** Structured dataset (`backend/data/startups.json`) of 30 Indian startups across Generative AI, Developer Tools, Fintech, B2B SaaS, Cloud Infrastructure, and Consumer Tech (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Chennai) with founder bios, academic backgrounds, LinkedIn URLs, and tech stacks.
3. **Hybrid Semantic & Skill-Overlap Ranking:** Ranks founders using cosine similarity over dense embeddings (**Ollama `nomic-embed-text:latest`** locally, with automatic **`scikit-learn` TF-IDF** fallback in cloud deployments) combined with explicit tech-stack, industry-domain, and engineering-institute alignment.
4. **Formal Outreach Studio & Anti-Hallucination Audit:** Generates contraction-free, executive-grade cold emails and follow-ups (**Ollama `llama3.2:3b`** locally + deterministic formal NLG fallback in cloud), paired with a live quality scorecard, `<280`-character LinkedIn connection note, and 10-minute call prep.
5. **Safe-Mode Guardrails & Outreach Tracker:** Blocks any send attempt to real founder email addresses, routes test deliveries exclusively to the user's own inbox, and logs every status transition (`Drafted`, `Test Sent`, `Replied`, `Follow-up Required`) with timestamps and CSV export in SQLite.

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons (deployed on **Vercel**)
- **Backend:** Python 3.12, FastAPI, PyMuPDF, scikit-learn, NumPy, SQLite (deployed on **Render**)
- **Local AI Runtime (Optional):** Ollama (`nomic-embed-text:latest` + `llama3.2:3b`) — zero paid API keys required

## Local Setup

### 1. Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --reload-dir app --port 8000

```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev

```

Open `http://127.0.0.1:3000`. *(Optional: if Ollama is running locally with `nomic-embed-text:latest` and `llama3.2:3b`, FounderReach detects and uses them automatically; otherwise it runs seamlessly on its zero-API-key cloud engines.)*

## Safety & Privacy

* No API keys or secrets are stored in this repository.
* Uploaded PDFs are processed in memory and never saved to disk.
* Real founder email addresses are strictly blocked from SMTP dispatch during testing.

```

### Push the Clean `README.md` to GitHub

Run these commands in PowerShell to update your repository before submitting on Tally:

```powershell
cd C:\Users\shive\FounderReach
git add README.md
git commit -m "Clean up README.md and add live Vercel deployment link"
git push origin main

```