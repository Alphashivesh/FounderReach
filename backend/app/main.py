import json
import os
import re
import smtplib
import sqlite3
from datetime import datetime, timezone
from email.message import EmailMessage
from pathlib import Path
from typing import List, Optional
import numpy as np

import fitz  # PyMuPDF
import httpx
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_PATH = BASE_DIR / "data" / "startups.json"
DB_PATH = BASE_DIR / "data" / "founderreach.db"

app = FastAPI(title="FounderReach API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

KNOWN_SKILLS = [
    "Python",
    "C++",
    "C",
    "JavaScript",
    "TypeScript",
    "Dart",
    "Go",
    "Java",
    "SQL",
    "React",
    "Next.js",
    "Node.js",
    "Express",
    "FastAPI",
    "Flask",
    "Flutter",
    "Tailwind CSS",
    "PostgreSQL",
    "MongoDB",
    "SQLite",
    "Supabase",
    "Docker",
    "Kubernetes",
    "Terraform",
    "AWS",
    "Git",
    "GraphQL",
    "REST APIs",
    "LLMs",
    "RAG",
    "LangChain",
    "LangGraph",
    "PyTorch",
    "NLP",
    "AI Agents",
    "Shopify",
    "IoT",
    "BLE",
    "Microservices",
    "System Design",
    "Open Source",
    "Fintech",
]

KNOWN_INTERESTS = [
    "Generative AI",
    "AI Agents",
    "Developer Tools",
    "Full-Stack Engineering",
    "Cloud Infrastructure",
    "Fintech",
    "E-Commerce",
    "Consumer Tech",
    "SaaS",
    "Distributed Systems",
    "MLOps",
    "HealthTech",
    "IoT",
]


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()
    cur = conn.cursor()
    cur.execute("""
        CREATE TABLE IF NOT EXISTS user_profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            full_name TEXT,
            email TEXT,
            education TEXT,
            skills TEXT,
            experience TEXT,
            interests TEXT,
            raw_resume_text TEXT,
            updated_at TEXT
        )
    """)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS outreach (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            startup_id INTEGER UNIQUE,
            startup_name TEXT,
            founder_name TEXT,
            founder_email TEXT,
            subject TEXT,
            body TEXT,
            status TEXT DEFAULT 'Drafted',
            test_recipient TEXT,
            history TEXT,
            updated_at TEXT
        )
    """)
    cur.execute("SELECT COUNT(*) as c FROM user_profile")
    if cur.fetchone()["c"] == 0:
        now = datetime.now(timezone.utc).isoformat()
        cur.execute(
            """
            INSERT INTO user_profile (id, full_name, email, education, skills, experience, interests, raw_resume_text, updated_at)
            VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
            (
                "Shivesh Kumar",
                "shivesh.test@example.com",
                "B.Tech in Computer Science & Engineering, NIT Meghalaya",
                json.dumps(
                    [
                        "Python",
                        "C++",
                        "React",
                        "Next.js",
                        "FastAPI",
                        "Node.js",
                        "PostgreSQL",
                        "Docker",
                        "AWS",
                        "LLMs",
                        "RAG",
                        "Flutter",
                    ]
                ),
                "Full-Stack App Developer (Outgoingg, InPlayIn); GenAI Research Intern at IIT Jodhpur (LLM citation extraction); Built cloud-native Kubernetes/Terraform apps and Shopify B2C storefronts.",
                json.dumps(
                    [
                        "Generative AI",
                        "AI Agents",
                        "Developer Tools",
                        "Full-Stack Engineering",
                        "Cloud Infrastructure",
                        "SaaS",
                    ]
                ),
                "",
                now,
            ),
        )
    conn.commit()
    conn.close()


init_db()


def load_startups() -> list:
    with open(DATA_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def extract_entities_from_text(text: str) -> dict:
    lower_text = text.lower()
    detected_skills = [
        s
        for s in KNOWN_SKILLS
        if re.search(r"\b" + re.escape(s.lower()) + r"\b", lower_text)
    ] or ["Python", "React", "FastAPI", "SQL"]

    detected_interests = [i for i in KNOWN_INTERESTS if i.lower() in lower_text] or [
        "Full-Stack Engineering",
        "Generative AI",
        "SaaS",
    ]

    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    full_name = lines[0][:60] if lines else "Candidate"

    email_match = re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text)
    email = email_match.group(0) if email_match else "candidate@example.com"

    edu_lines = [
        ln
        for ln in lines
        if any(
            k in ln.lower()
            for k in [
                "b.tech",
                "b.e",
                "b.sc",
                "m.tech",
                "university",
                "institute",
                "iit",
                "nit",
                "bits",
                "college",
            ]
        )
    ]
    education = (
        " | ".join(edu_lines[:2])
        if edu_lines
        else "B.Tech in Computer Science & Engineering"
    )

    exp_lines = [
        ln
        for ln in lines
        if any(
            k in ln.lower()
            for k in [
                "intern",
                "developer",
                "engineer",
                "built",
                "developed",
                "deployed",
                "project",
            ]
        )
    ]
    experience = (
        " ".join(exp_lines[:4])[:450]
        if exp_lines
        else "Built full-stack web and AI applications."
    )

    return {
        "full_name": full_name,
        "email": email,
        "education": education,
        "skills": list(dict.fromkeys(detected_skills)),
        "experience": experience,
        "interests": list(dict.fromkeys(detected_interests)),
    }


class ProfilePayload(BaseModel):
    full_name: str
    email: str
    education: str
    skills: List[str]
    experience: str
    interests: List[str]


class EmailGenerateRequest(BaseModel):
    startup_id: int
    tone: Optional[str] = "concise-builder"
    model: Optional[str] = None


class EmailSaveRequest(BaseModel):
    startup_id: int
    subject: str
    body: str
    status: Optional[str] = "Drafted"


class TestSendRequest(BaseModel):
    startup_id: int
    test_recipient_email: str
    subject: str
    body: str


class StatusUpdateRequest(BaseModel):
    status: str
    note: Optional[str] = None


@app.get("/api/health")
def health():
    return {"status": "ok", "startups_count": len(load_startups())}


@app.get("/api/profile")
def get_profile():
    conn = get_conn()
    row = conn.execute("SELECT * FROM user_profile WHERE id = 1").fetchone()
    conn.close()
    return {
        "full_name": row["full_name"],
        "email": row["email"],
        "education": row["education"],
        "skills": json.loads(row["skills"] or "[]"),
        "experience": row["experience"],
        "interests": json.loads(row["interests"] or "[]"),
        "updated_at": row["updated_at"],
    }


@app.post("/api/profile")
def update_profile(payload: ProfilePayload):
    now = datetime.now(timezone.utc).isoformat()
    conn = get_conn()
    conn.execute(
        """
        UPDATE user_profile
        SET full_name = ?, email = ?, education = ?, skills = ?, experience = ?, interests = ?, updated_at = ?
        WHERE id = 1
    """,
        (
            payload.full_name,
            payload.email,
            payload.education,
            json.dumps(payload.skills),
            payload.experience,
            json.dumps(payload.interests),
            now,
        ),
    )
    conn.commit()
    conn.close()
    return {"message": "Profile updated", **payload.model_dump()}


@app.post("/api/profile/upload")
async def upload_resume(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Please upload a PDF file.")
    raw_bytes = await file.read()
    doc = fitz.open(stream=raw_bytes, filetype="pdf")
    full_text = "\n".join(page.get_text("text") for page in doc)
    doc.close()

    if not full_text.strip():
        raise HTTPException(
            status_code=400, detail="Could not extract selectable text from PDF."
        )

    extracted = extract_entities_from_text(full_text)
    now = datetime.now(timezone.utc).isoformat()
    conn = get_conn()
    conn.execute(
        """
        UPDATE user_profile
        SET full_name = ?, email = ?, education = ?, skills = ?, experience = ?, interests = ?, raw_resume_text = ?, updated_at = ?
        WHERE id = 1
    """,
        (
            extracted["full_name"],
            extracted["email"],
            extracted["education"],
            json.dumps(extracted["skills"]),
            extracted["experience"],
            json.dumps(extracted["interests"]),
            full_text[:6000],
            now,
        ),
    )
    conn.commit()
    conn.close()
    return extracted


def compute_similarity_scores(
    user_doc: str, startup_docs: List[str]
) -> tuple[List[float], str]:
    base_url = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    embed_model = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text:latest")
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(
                f"{base_url}/api/embed",
                json={"model": embed_model, "input": [user_doc] + startup_docs},
            )
            if resp.status_code == 200:
                embeddings = np.array(resp.json()["embeddings"], dtype=np.float32)
                norms = np.linalg.norm(embeddings, axis=1, keepdims=True) + 1e-10
                normed = embeddings / norms
                sims = (normed[0:1] @ normed[1:].T).flatten().tolist()
                return sims, f"Ollama ({embed_model})"
    except Exception:
        pass

    vectorizer = TfidfVectorizer(stop_words="english")
    tfidf_matrix = vectorizer.fit_transform([user_doc] + startup_docs)
    sims = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten().tolist()
    return sims, "TF-IDF Cosine (Zero-API-Key Cloud)"


@app.get("/api/matches")
def get_ranked_matches():
    profile = get_profile()
    startups = load_startups()

    user_skills_lower = {s.lower() for s in profile["skills"]}
    user_interests_lower = {i.lower() for i in profile["interests"]}

    user_doc = " ".join(
        [
            profile["education"],
            " ".join(profile["skills"]),
            profile["experience"],
            " ".join(profile["interests"]),
        ]
    )

    startup_docs = [
        " ".join(
            [
                s["startup_name"],
                s["industry"],
                s["description"],
                " ".join(s["tech_tags"]),
                s["founder_bio"],
                s["founder_education"],
            ]
        )
        for s in startups
    ]

    cos_scores, ranking_engine = compute_similarity_scores(user_doc, startup_docs)

    ranked = []
    for idx, s in enumerate(startups):
        matched_skills = [t for t in s["tech_tags"] if t.lower() in user_skills_lower]
        domain_hit = any(
            i in s["industry"].lower() or i in s["description"].lower()
            for i in user_interests_lower
        )
        tier1_edu = any(
            k in profile["education"].lower() for k in ["iit", "nit", "bits", "iiit"]
        ) and any(
            k in s["founder_education"].lower() for k in ["iit", "nit", "bits", "iiit"]
        )

        # Calibrate semantic score scale for dense embeddings vs TF-IDF
        raw_sim = float(cos_scores[idx])
        semantic_component = (
            min(raw_sim * 55, 45.0)
            if "Ollama" in ranking_engine
            else min(raw_sim * 140, 45.0)
        )
        skill_component = min(len(matched_skills) * 11.0, 38.0)
        domain_component = 10.0 if domain_hit else 3.0
        edu_component = 5.0 if tier1_edu else 0.0

        total_score = int(
            min(
                round(
                    semantic_component
                    + skill_component
                    + domain_component
                    + edu_component
                ),
                98,
            )
        )
        total_score = max(total_score, 42)

        reasons = []
        if matched_skills:
            reasons.append(f"Shared stack: {', '.join(matched_skills[:3])}")
        if domain_hit:
            reasons.append(f"Matches your {s['industry']} interest")
        if tier1_edu:
            reasons.append("Shared Indian engineering institute background")
        if not reasons:
            reasons.append(
                f"High-growth {s['stage']} engineering team in {s['location']}"
            )

        ranked.append(
            {
                **s,
                "match_score": total_score,
                "matched_skills": matched_skills,
                "relevance_reasons": reasons,
                "ranking_engine": ranking_engine,
            }
        )

    ranked.sort(key=lambda x: x["match_score"], reverse=True)
    return ranked


"""
async def try_local_ollama(prompt: str) -> Optional[str]:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
    model = os.getenv("OLLAMA_MODEL", "llama3.2:3b")
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                ollama_url,
                json={"model": model, "prompt": prompt, "stream": False},
            )
            if resp.status_code == 200:
                return resp.json().get("response", "").strip()
    except Exception:
        return None
    return None
"""


@app.get("/api/founders/{startup_id}")
def get_founder_detail(startup_id: int):
    for item in get_ranked_matches():
        if item["id"] == startup_id:
            return item
    raise HTTPException(status_code=404, detail="Startup not found")


@app.get("/api/ollama/models")
async def list_local_ollama_models():
    base_url = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    try:
        async with httpx.AsyncClient(timeout=2.0) as client:
            resp = await client.get(f"{base_url}/api/tags")
            if resp.status_code == 200:
                models = [
                    m["name"]
                    for m in resp.json().get("models", [])
                    if not any(
                        k in m["name"].lower() for k in ["embed", "bge", "mxbai"]
                    )
                ]
                return {"available": True, "models": models}
    except Exception:
        pass
    return {"available": False, "models": []}


async def try_local_ollama(
    prompt: str, chosen_model: Optional[str] = None
) -> tuple[Optional[str], Optional[str]]:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434/api/generate")
    model = chosen_model or os.getenv("OLLAMA_MODEL", "llama3.2:3b")
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                ollama_url,
                json={"model": model, "prompt": prompt, "stream": False},
            )
            if resp.status_code == 200:
                return resp.json().get("response", "").strip(), model
    except Exception:
        return None, None
    return None, None


def enforce_formal_style(text: str, first_name: str, full_name: str) -> str:
    contractions = [
        (r"\bI'm\b", "I am"),
        (r"\bI've\b", "I have"),
        (r"\bI'd\b", "I would"),
        (r"\bI'll\b", "I will"),
        (r"\byou're\b", "you are"),
        (r"\byou've\b", "you have"),
        (r"\bwe're\b", "we are"),
        (r"\bwe've\b", "we have"),
        (r"\bit's\b", "it is"),
        (r"\bthat's\b", "that is"),
        (r"\bdon't\b", "do not"),
        (r"\bcan't\b", "cannot"),
        (r"\bwon't\b", "will not"),
        (r"\bdidn't\b", "did not"),
    ]
    cleaned = text.strip()
    for pattern, replacement in contractions:
        cleaned = re.sub(pattern, replacement, cleaned, flags=re.IGNORECASE)

    cleaned = re.sub(r"^(Hi|Hey|Hello)\s+[^,\n]+,", f"Dear {first_name},", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(
        r"\n(Best|Best regards|Thanks|Thank you|Cheers|Warm regards),?\s*\n.*$",
        f"\nSincerely,\n{full_name}",
        cleaned,
        flags=re.IGNORECASE | re.DOTALL,
    )
    return cleaned


def build_email_audit(subject: str, body: str, founder: dict, profile: dict) -> dict:
    words = [w for w in body.strip().split() if w]
    word_count = len(words)
    read_time_sec = max(8, int(round(word_count / 3.8)))

    has_contractions = bool(re.search(r"\b(I'm|I've|I'd|you're|we're|it's|don't|can't)\b", body, re.IGNORECASE))
    spam_terms = ["guaranteed", "act now", "100% free", "urgent!!", "click here", "buy now"]
    has_spam = any(term in (subject + " " + body).lower() for term in spam_terms)

    grounded_entities = []
    if founder["startup_name"].lower() in body.lower():
        grounded_entities.append(f"Startup: {founder['startup_name']}")
    if founder["founder_name"].split()[0].lower() in body.lower():
        grounded_entities.append(f"Founder: {founder['founder_name']}")
    for skill in founder.get("matched_skills", [])[:3]:
        if skill.lower() in body.lower():
            grounded_entities.append(f"Stack: {skill}")
    if any(k in body.lower() for k in ["nit", "iit", "bits", "b.tech", "university", "engineering"]):
        grounded_entities.append("Verified Education")

    score = 72
    if 65 <= word_count <= 130:
        score += 10
    if not has_contractions:
        score += 8
    if not has_spam:
        score += 5
    score += min(len(grounded_entities) * 2, 5)

    return {
        "quality_score": min(score, 99),
        "word_count": word_count,
        "read_time_sec": read_time_sec,
        "formal_tone": not has_contractions,
        "spam_clean": not has_spam,
        "grounded_entities": grounded_entities or [f"Startup: {founder['startup_name']}"],
    }


@app.post("/api/emails/generate")
async def generate_cold_email(req: EmailGenerateRequest):
    founder = get_founder_detail(req.startup_id)
    profile = get_profile()

    first_name = founder["founder_name"].split()[0]
    shared = founder["matched_skills"][:3] or profile["skills"][:2]
    shared_str = ", ".join(shared)
    is_followup = (req.tone or "").lower() == "follow-up"

    subject = (
        f"Following up: Full-Stack Engineering Role at {founder['startup_name']} — {profile['full_name']}"
        if is_followup
        else f"Application for Full-Stack Engineering Role — {profile['full_name']}"
    )

    prompt = (
        f"Write a strictly formal, polite {'follow-up' if is_followup else 'cold'} email (under 110 words) "
        f"from {profile['full_name']} ({profile['education']}) to {founder['founder_name']}, "
        f"{founder['founder_designation']} at {founder['startup_name']} ({founder['description']}). "
        f"Highlight shared stack: {shared_str}. Background: {profile['experience']}. "
        f"Rules: Start with 'Dear {first_name},' and end with 'Sincerely,\\n{profile['full_name']}'. "
        f"Never use contractions (write 'I am', 'I have', 'you are'). Output only the email body."
    )

    llm_body, used_model = await try_local_ollama(prompt, req.model)
    if llm_body:
        body = enforce_formal_style(llm_body, first_name, profile["full_name"])
        generator_engine = f"Local Ollama ({used_model})"
    elif is_followup:
        body = (
            f"Dear {first_name},\n\n"
            f"I am writing to briefly follow up on my previous note regarding full-stack engineering "
            f"opportunities at {founder['startup_name']}.\n\n"
            f"Given my experience shipping production applications with {shared_str}, I would welcome "
            f"the chance to share a concise walkthrough of my recent systems work and discuss how I can "
            f"contribute to your team.\n\n"
            f"Please let me know if you might have 10 minutes available later this week.\n\n"
            f"Sincerely,\n{profile['full_name']}"
        )
        generator_engine = "Fact-Grounded Formal NLG Engine (Zero-API-Key)"
    else:
        raw_desc = founder["description"].rstrip(".")
        first_word = raw_desc.split()[0] if raw_desc else ""
        if first_word.lower().endswith("ing"):
            desc_phrase = f"particularly {first_word.lower() + raw_desc[len(first_word):]}"
        else:
            desc_phrase = f"particularly your focus on {raw_desc}"

        exp_clean = profile["experience"].split(";")[0].strip().rstrip(".")
        exp_clean = exp_clean.replace("outgoingg", "Outgoingg").replace("inplayin", "InPlayIn")
        starts_with_verb = exp_clean.split()[0].lower() in {
            "built", "developed", "engineered", "worked", "created", "led", "designed", "deployed"
        } if exp_clean else False

        exp_sentence = (
            f"Most recently, I {exp_clean[0].lower() + exp_clean[1:]}, building and shipping production systems using {shared_str}."
            if starts_with_verb
            else f"My background includes experience as a {exp_clean}, where I built and deployed production systems using {shared_str}."
        )

        body = (
            f"Dear {first_name},\n\n"
            f"I have been closely following {founder['startup_name']}'s work in {founder['industry']}, "
            f"{desc_phrase}.\n\n"
            f"I am {profile['full_name']} ({profile['education']}). {exp_sentence}\n\n"
            f"I would welcome the opportunity to share a brief demonstration of my recent engineering work "
            f"and discuss how I can contribute to {founder['startup_name']}'s engineering team. "
            f"Would you be available for a 10-minute conversation this week?\n\n"
            f"Sincerely,\n{profile['full_name']}"
        )
        generator_engine = "Fact-Grounded Formal NLG Engine (Zero-API-Key)"

    # Multi-channel LinkedIn connection note (< 280 characters)
    linkedin_note = (
        f"Dear {first_name}, I admire {founder['startup_name']}'s work in {founder['industry']}. "
        f"I am {profile['full_name']}, a full-stack engineer experienced in {shared_str}, and I would welcome connecting "
        f"to share a brief demo of my work."
    )[:278]

    # 3 tailored talking points for the intro call
    call_prep = [
        f"Architecture Angle: Walk through how you built end-to-end systems with {shared_str} and how it maps to {founder['startup_name']}'s stack.",
        f"Domain Alignment: Reference {founder['startup_name']}'s {founder['stage']} roadmap in {founder['industry']} ({founder['location']}).",
        f"Founder Hook: Connect your engineering background ({profile['education'].split(',')[0]}) with {founder['founder_name']}'s focus on {founder['founder_bio'].split(';')[0].lower()}.",
    ]

    audit = build_email_audit(subject, body, founder, profile)

    now = datetime.now(timezone.utc).isoformat()
    conn = get_conn()
    existing = conn.execute("SELECT * FROM outreach WHERE startup_id = ?", (req.startup_id,)).fetchone()
    history = json.loads(existing["history"]) if existing else []
    draft_label = "Formal follow-up generated" if is_followup else "Formal draft generated"
    history.append({"event": f"{draft_label} via {generator_engine}", "timestamp": now})

    conn.execute("""
        INSERT INTO outreach (startup_id, startup_name, founder_name, founder_email, subject, body, status, test_recipient, history, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'Drafted', ?, ?, ?)
        ON CONFLICT(startup_id) DO UPDATE SET
            subject = excluded.subject,
            body = excluded.body,
            history = excluded.history,
            updated_at = excluded.updated_at
    """, (
        founder["id"],
        founder["startup_name"],
        founder["founder_name"],
        founder["founder_email"],
        subject,
        body,
        profile["email"],
        json.dumps(history),
        now,
    ))
    conn.commit()
    conn.close()

    return {
        "startup_id": founder["id"],
        "startup_name": founder["startup_name"],
        "founder_name": founder["founder_name"],
        "founder_email": founder["founder_email"],
        "subject": subject,
        "body": body,
        "linkedin_note": linkedin_note,
        "call_prep": call_prep,
        "audit": audit,
        "engine": generator_engine,
        "status": "Drafted",
    }


@app.post("/api/emails/save")
def save_draft(req: EmailSaveRequest):
    founder = get_founder_detail(req.startup_id)
    profile = get_profile()
    now = datetime.now(timezone.utc).isoformat()
    conn = get_conn()
    existing = conn.execute(
        "SELECT * FROM outreach WHERE startup_id = ?", (req.startup_id,)
    ).fetchone()
    history = json.loads(existing["history"]) if existing else []
    history.append({"event": f"Draft edited (Status: {req.status})", "timestamp": now})

    conn.execute(
        """
        INSERT INTO outreach (startup_id, startup_name, founder_name, founder_email, subject, body, status, test_recipient, history, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(startup_id) DO UPDATE SET
            subject = excluded.subject,
            body = excluded.body,
            status = excluded.status,
            history = excluded.history,
            updated_at = excluded.updated_at
    """,
        (
            founder["id"],
            founder["startup_name"],
            founder["founder_name"],
            founder["founder_email"],
            req.subject,
            req.body,
            req.status or "Drafted",
            profile["email"],
            json.dumps(history),
            now,
        ),
    )
    conn.commit()
    conn.close()
    return {
        "message": "Draft saved",
        "startup_id": req.startup_id,
        "status": req.status,
    }


@app.post("/api/emails/test-send")
def test_send_email(req: TestSendRequest):
    founder = get_founder_detail(req.startup_id)
    if (
        req.test_recipient_email.strip().lower()
        == founder["founder_email"].strip().lower()
    ):
        raise HTTPException(
            status_code=400,
            detail="Safety Guardrail: Sending to real founder addresses is disabled. Enter your own email for test delivery.",
        )

    smtp_user = os.getenv("SMTP_USER")
    smtp_pass = os.getenv("SMTP_PASS")
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))

    delivery_mode = "Simulated Safe-Mode Outbox"
    if smtp_user and smtp_pass:
        msg = EmailMessage()
        msg["Subject"] = f"[FounderReach Test] {req.subject}"
        msg["From"] = smtp_user
        msg["To"] = req.test_recipient_email
        msg.set_content(
            f"Target Founder: {founder['founder_name']} <{founder['founder_email']}> ({founder['startup_name']})\n"
            f"{'-' * 50}\n\n{req.body}"
        )
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)
        delivery_mode = f"Live SMTP Test Sent to {req.test_recipient_email}"

    now = datetime.now(timezone.utc).isoformat()
    conn = get_conn()
    existing = conn.execute(
        "SELECT * FROM outreach WHERE startup_id = ?", (req.startup_id,)
    ).fetchone()
    history = json.loads(existing["history"]) if existing else []
    history.append({"event": delivery_mode, "timestamp": now})

    conn.execute(
        """
        INSERT INTO outreach (startup_id, startup_name, founder_name, founder_email, subject, body, status, test_recipient, history, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'Test Sent', ?, ?, ?)
        ON CONFLICT(startup_id) DO UPDATE SET
            subject = excluded.subject,
            body = excluded.body,
            status = 'Test Sent',
            test_recipient = excluded.test_recipient,
            history = excluded.history,
            updated_at = excluded.updated_at
    """,
        (
            founder["id"],
            founder["startup_name"],
            founder["founder_name"],
            founder["founder_email"],
            req.subject,
            req.body,
            req.test_recipient_email,
            json.dumps(history),
            now,
        ),
    )
    conn.commit()
    conn.close()

    return {
        "message": delivery_mode,
        "status": "Test Sent",
        "recipient": req.test_recipient_email,
    }


@app.get("/api/outreach")
def list_outreach():
    conn = get_conn()
    rows = conn.execute("SELECT * FROM outreach ORDER BY updated_at DESC").fetchall()
    conn.close()
    return [
        {
            "id": r["id"],
            "startup_id": r["startup_id"],
            "startup_name": r["startup_name"],
            "founder_name": r["founder_name"],
            "founder_email": r["founder_email"],
            "subject": r["subject"],
            "body": r["body"],
            "status": r["status"],
            "test_recipient": r["test_recipient"],
            "history": json.loads(r["history"] or "[]"),
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]


@app.patch("/api/outreach/{startup_id}")
def update_outreach_status(startup_id: int, req: StatusUpdateRequest):
    allowed = {"Drafted", "Test Sent", "Replied", "Follow-up Required"}
    if req.status not in allowed:
        raise HTTPException(status_code=400, detail=f"Status must be one of {allowed}")
    now = datetime.now(timezone.utc).isoformat()
    conn = get_conn()
    row = conn.execute(
        "SELECT * FROM outreach WHERE startup_id = ?", (startup_id,)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Outreach record not found")
    history = json.loads(row["history"] or "[]")
    event_text = f"Status updated to {req.status}"
    if req.note and req.note.strip():
        event_text += f" — {req.note.strip()}"
    history.append({"event": event_text, "timestamp": now})
    conn.execute(
        "UPDATE outreach SET status = ?, history = ?, updated_at = ? WHERE startup_id = ?",
        (req.status, json.dumps(history), now, startup_id),
    )
    conn.commit()
    conn.close()
    return {"startup_id": startup_id, "status": req.status}
