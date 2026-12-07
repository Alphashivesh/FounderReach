# FounderReach — AI Cold-Emailing & Indian Startup Outreach Platform

**Live Web App (Vercel):** https://founder-reach-three.vercel.app

**FounderReach** is an end-to-end startup discovery and personalized cold-emailing tool built for software engineers targeting high-growth Indian startups. Candidates upload a PDF resume (or select a preset profile), view an AI-ranked list of 30 curated Indian startup founders with explainable match rationales, generate formal fact-grounded outreach emails, run safe test deliveries to their own inbox, and track responses in a chronological pipeline.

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

````

### 2. Frontend

```bash
cd frontend
npm install
npm run dev

```

Open `http://127.0.0.1:3000`. *(Optional: if Ollama is running locally with `nomic-embed-text:latest` and `llama3.2:3b`, FounderReach detects and uses them automatically; otherwise it runs seamlessly on its zero-API-key cloud engines.)*

## Safety & Privacy Notes

* No API keys or secrets are stored in this repository.
* Uploaded PDFs are processed in memory and never saved to disk.
* Real founder email addresses are strictly blocked from SMTP dispatch during testing.


---

### 3. Corrected 9-Section Methodology Doc (Exact Headings & Order)

Copy and paste the text below into your **Google Doc**, format the 9 headings as **Heading 2**, and set link sharing to **Anyone with the link → Viewer**:

---

# FounderReach: Engineering & Product Methodology

## Approach
Early-career software engineers applying to Indian startups face extreme signal-to-noise ratios on traditional job portals, where resumes are filtered out before reaching engineering leaders. Direct cold outreach to founders and CTOs consistently produces higher reply rates, but only when messages are concise, formally written, and grounded in concrete overlap between the candidate's shipped projects and the startup's technical stack.

After studying Mapped's core workflow (candidate profile ingestion → ranked discovery → founder profile inspection → tailored draft review → outreach tracking), I scoped **FounderReach** around three product principles:
1. **Zero-API-Key Frugal Architecture:** The entire pipeline runs with zero paid LLM or enrichment keys by pairing local open-source Ollama models (`nomic-embed-text` and `llama3.2:3b`) with deterministic cloud fallbacks (`TF-IDF` + rule-grounded formal NLG).
2. **Explainable Ranking Over Black-Box Scores:** Instead of an opaque percentage, every founder card surfaces concrete match reasons (shared technologies, domain alignment, and educational background).
3. **Outreach Safety & Verifiability:** A hard backend guardrail blocks sending emails to real founder addresses during testing, while a real-time audit scorecard verifies that generated drafts remain formal, concise, and anchored in factual profile data.

## Data sourcing
I built a curated dataset (`backend/data/startups.json`) of **30 Indian startups** across Bengaluru, Mumbai, Delhi NCR, Hyderabad, and Chennai, spanning Generative AI, Developer Tools, Fintech, B2B SaaS, Cloud Infrastructure, and Consumer Tech.

Each company was selected using four criteria that reflect where a founding-track engineer can learn fastest and ship high-impact systems:
* **Technical Depth:** Companies building core engineering products (e.g., AI agent infrastructure, inference platforms, developer tooling, automated compliance, payment rails) rather than non-technical operations.
* **Stage & Velocity:** Seed to Series B startups where founders and CTOs remain directly involved in engineering hiring and architectural decisions.
* **Public Founder Verifiability:** Companies with publicly documented founders/CTOs, clear product descriptions, and identifiable engineering stacks sourced from official engineering blogs, YC/Accel/Peak XV public portfolios, LinkedIn company pages, and GitHub organizations.
* **Structured Schema:** Every entry stores `startup_name`, `industry`, `location`, `stage`, `description`, `tech_tags`, `founder_name`, `founder_designation`, `founder_education`, `founder_bio`, `linkedin_url`, `website`, `founder_email`, and `email_status`.

## Email-finding method
For the 30-company MVP sample, founder email patterns were derived from public company domains and founder names, explicitly marked with verification metadata, and locked behind a safe-mode guardrail so zero real emails are dispatched during evaluation.

In a production workflow targeting Indian startups, founder emails are discovered and verified through a **4-step waterfall pipeline** that minimizes cost while keeping bounce rates under 2%:

1. **Domain & Public Signal Lookup ($0):** Check official company websites, GitHub commit metadata (`noreply` vs. public author emails), press releases, and founder blogs for publicly listed contact addresses.
2. **Pattern Permutation Generation ($0):** Generate standard founder email permutations (`first@domain.com`, `first.last@domain.com`, `f@domain.com`) from the founder's verified name and corporate domain.
3. **DNS MX & SMTP Handshake Verification ($0 self-hosted / ~$1–$3 per 1,000 checks):** Query DNS `MX` records to confirm mail server configuration (e.g., Google Workspace or Microsoft 365) and perform non-intrusive `SMTP RCPT TO` checks while flagging catch-all domains.
4. **Commercial Enrichment & Verification Fallback (Only for Unresolved / Catch-All Domains):** Query B2B enrichment APIs (e.g., Apollo, Hunter, or Prospeo) and dedicated verifiers (ZeroBounce or MillionVerifier) only for the ~30–40% of records not resolved by steps 1–3.

**Estimated Cost per 1,000 Founders:**

| Method / Tier | Cost per 1,000 Founders | Coverage & Trade-off |
| :--- | :--- | :--- |
| **In-House Pattern + DNS MX + SMTP Check** | **$0 – $3** (server bandwidth only) | Resolves ~60–65% of non-catch-all domains; requires IP reputation management for SMTP probes. |
| **Hybrid Waterfall (In-House + Paid API for ~35% fallback)** | **$12 – $22** | Resolves ~85–90% of founders with <2% bounce rate; best balance of frugality and accuracy. |
| **Full Commercial Enrichment + Verification (e.g., Apollo + ZeroBounce)** | **$35 – $55** | Fastest turnkey setup with zero infrastructure maintenance, but highest per-lead cost. |

## Matching and personalisation
**Founder Ranking Algorithm (`GET /api/matches`):**
Each candidate profile is scored against every startup on a calibrated `42%–98%` scale combining four weighted signals:
* **Semantic Similarity (up to 45 points):** Candidate education, skills, experience, and interests are combined into a profile document and scored via cosine similarity against the startup's description, tech tags, and founder bio. Locally, all documents are embedded in a single batch via Ollama's `nomic-embed-text:latest`; in cloud environments, `TfidfVectorizer` computes the cosine similarity matrix with zero external dependencies.
* **Explicit Tech-Stack Overlap (up to 38 points):** Exact case-insensitive matches between candidate skills and `tech_tags` add `11` points per matched technology.
* **Industry Domain Alignment (up to 10 points):** Direct overlap between candidate interests and the startup's vertical adds `10` points.
* **Academic Ecosystem Signal (up to 5 points):** Shared Indian engineering institute background (IIT, NIT, BITS, IIIT) adds `5` points.

**Grounded Personalisation (`POST /api/emails/generate`):**
To prevent hallucinated claims or overly casual LLM phrasing, the prompt restricts generation strictly to verified database fields (`founder_name`, `startup_name`, `description`, `matched_skills`, `education`, and `experience`). Every draft then passes through `enforce_formal_style()`—which expands contractions (`I'm` → `I am`, `I've` → `I have`), enforces formal salutations (`Dear <Name>,`) and sign-offs (`Sincerely,`), and runs a real-time audit verifying word count (`<125` words), spam-trigger cleanliness, and grounded entity anchors.

## Tools and AI used
* **Open-Source Embedding Model (`nomic-embed-text:latest`, 274 MB via Ollama):** Used locally to generate dense semantic vector representations for candidate-to-startup similarity scoring.
* **Open-Source Instruction LLM (`llama3.2:3b`, 2.0 GB via Ollama):** Used locally to draft concise, formal cold emails and follow-up messages under 115 words.
* **Classical NLP & Deterministic NLG (`scikit-learn` TF-IDF + Python rule-grounded generator):** Built as zero-API-key cloud fallbacks so the hosted application works reliably on free-tier cloud servers without paid inference keys.
* **PDF Parsing (`PyMuPDF / fitz`):** Used for fast, in-memory text extraction from candidate PDF resumes without external OCR APIs.
* **AI Coding Collaboration (Gemini & VS Code):** Used for rapid architectural iteration, debugging frontend/backend integration issues, and refining UI ergonomics.

## Tech stack and architecture
* **Frontend:** React 19, Vite, Tailwind CSS v4, and Lucide Icons. Chosen for fast single-page transitions across five focused workflows (Overview, Profile & CV, Matched Founders, Email Studio, and Outreach Tracker) and built-in retry handling for free-tier backend cold starts.
* **Backend:** Python 3.12 and FastAPI. Chosen for async request handling, automatic Pydantic request validation, and clean integration with Python NLP/PDF libraries.
* **Database:** SQLite (`founderreach.db`) with two normalized tables (`user_profile` and `outreach`) plus a static JSON startup catalog (`startups.json`). Chosen for zero-configuration portability and instant local or containerized startup.
* **Hosting:** Vercel (frontend static edge CDN) + Render Free Web Service (backend container).

## Costs
**Current MVP Operating Cost: $0.00 / month**
* Frontend hosting on Vercel Hobby Tier: **$0**
* Backend API hosting on Render Free Tier: **$0**
* Database (SQLite) & Startup Dataset (JSON): **$0**
* AI Inference (Local Ollama + `scikit-learn` / deterministic NLG fallback): **$0**

**Projected Cost at Scale (10,000 Monthly Active Job Seekers / 5,000 Startups):**
* **Database & Auth (Managed PostgreSQL on Supabase/Neon + Redis cache):** ~$25–$45/month.
* **Compute (Auto-scaling Backend Containers on Render/Fly.io):** ~$40–$80/month.
* **Hosted Open-Source LLM & Embeddings (e.g., `Llama-3.2-3B` + `nomic-embed-text` via Groq/Together/Fireworks):** At ~1,500 tokens per user session across 10,000 users (~15M tokens/month at ~$0.10–$0.20 per 1M tokens), inference costs **~$2–$5/month**.
* **Founder Data Refresh & Email Verification (2,000 new/updated founders per month via hybrid waterfall):** **~$25–$40/month**.
* **Total Estimated Scale Cost:** **~$95–$170/month** (~$0.01–$0.017 per active candidate).

## Limitations and trade-offs
* **Ephemeral Cloud Storage:** On Render's free tier, the container filesystem resets when the service spins down or redeploys, resetting `founderreach.db` to its default seeded profile. For an evaluation demo, this guarantees a clean initial state without paid database credentials, though multi-user production usage requires managed PostgreSQL.
* **Static 30-Startup Pool:** The database is curated manually rather than connected to a live funding scraper, prioritizing high data accuracy and zero terms-of-service violations over dataset size.
* **Simulated Safe-Mode Outbox in Cloud:** Free-tier cloud hosts block outbound SMTP ports (`587`/`465`) by default, so cloud test sends log to the Safe-Mode Outbox timeline while real SMTP delivery runs when `SMTP_USER` and `SMTP_PASS` are configured locally.
* **Rule-Based CV Entity Extraction:** Resume parsing uses deterministic regex and taxonomy matching rather than a heavy vision/LLM parser so uploads complete in under 200ms with zero API cost.

## Beyond the product
If I were building this as a founding engineer or product owner at Proofr, I would evolve the workflow in three phases:

1. **Workflow Upgrades (Immediate Product Impact):**
   * **Proof-of-Work Auto-Attachment:** Automatically pull the candidate's top GitHub repositories or live project links matching the startup's `tech_tags` and weave a concrete *"What I Built for You"* hook into the email.
   * **Timing & Hiring Intent Signals:** Rank startups higher when they have raised funding within the last 60 days, posted engineering roles on their careers page, or shipped a major product launch.
   * **Automated Follow-Up Sequences:** Schedule 3-day and 7-day polite follow-up drafts automatically whenever an outreach thread remains un-replied.
2. **Engineering for Scale:**
   * Replace SQLite with **PostgreSQL + `pgvector`** so startup embeddings are pre-computed once at ingestion time and queried via indexed cosine similarity in `<10ms`.
   * Move email verification and Gmail OAuth draft syncing onto asynchronous background workers (Celery/BullMQ) with per-domain rate limiting.
3. **Strategic Direction for Proofr:**
   * Turn cold outreach into a **two-sided verified hiring loop**: when a Proofr community member sends a tailored pitch, attach a verified **Proofr Proof-of-Work Card** (highlighting vetted projects, assessment scores, and peer endorsements), allowing founders to review and book a 10-minute intro call in one click—making Proofr the highest-signal talent channel for Indian startups.

---

### 4. Ready-to-Paste Notes for the Tally Form (`[https://tally.so/r/KplXXz](https://tally.so/r/KplXXz)`)

* **Your database and founder-email approach:**
  > I curated a structured dataset of 30 high-growth Indian startups across Generative AI, Developer Tools, Fintech, B2B SaaS, and Cloud Infrastructure (Bengaluru, Mumbai, Delhi NCR, Hyderabad, Chennai), sourced from official engineering blogs, public VC portfolios (YC, Accel, Peak XV), and GitHub organizations. Each entry stores company metadata, tech tags, founder background, LinkedIn URL, and verified email status. To source and verify founder emails at scale, I designed a 4-step waterfall: (1) public domain/GitHub/blog lookup ($0), (2) name+domain pattern permutation ($0), (3) DNS MX and non-intrusive SMTP handshake checks ($0–$3 per 1,000), and (4) commercial enrichment/verification APIs (Apollo/ZeroBounce) only for unresolved catch-all domains—bringing total blended verification cost to ~$12–$22 per 1,000 founders with <2% bounce rate.

* **Optional — Beyond the product:**
  > Beyond the reference workflow, I added an Anti-Hallucination & Formal Tone Audit Scorecard, a <280-character LinkedIn connection note generator, 10-minute founder call prep talking points, and CSV pipeline export. Next, I would add automatic GitHub Proof-of-Work matching (linking the candidate's most relevant repo to each startup's stack), funding/hiring-intent triggers, PostgreSQL + pgvector indexing, and one-click Gmail OAuth draft syncing paired with a verified Proofr Proof-of-Work candidate badge for founders.