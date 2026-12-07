import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Filter,
  Mail,
  MapPin,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
  X,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const SAMPLE_PROFILES = [
  {
    label: "Preset 1: AI & Full-Stack Engineer",
    data: {
      full_name: "Shivesh Kumar",
      email: "shivesh.test@example.com",
      education: "B.Tech in Computer Science & Engineering, NIT Meghalaya",
      skills: ["Python", "C++", "React", "Next.js", "FastAPI", "Node.js", "PostgreSQL", "Docker", "AWS", "LLMs", "RAG"],
      interests: ["Generative AI", "AI Agents", "Developer Tools", "Full-Stack Engineering", "Cloud Infrastructure"],
      experience:
        "Full-Stack Application Developer on Outgoingg and InPlayIn; Generative AI Research Intern at IIT Jodhpur; built cloud-native Kubernetes and Shopify platforms.",
    },
  },
  {
    label: "Preset 2: Fintech & Distributed Systems",
    data: {
      full_name: "Aarav Sharma",
      email: "aarav.test@example.com",
      education: "B.Tech in Computer Science, IIT Bombay",
      skills: ["Go", "Python", "PostgreSQL", "Kafka", "Microservices", "React", "AWS", "APIs", "Fintech", "System Design"],
      interests: ["Fintech", "Distributed Systems", "SaaS", "Consumer Tech"],
      experience:
        "Backend Systems Engineer building high-throughput UPI payment reconciliation pipelines, low-latency ledger APIs, and React merchant dashboards.",
    },
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("overview");
  const [profile, setProfile] = useState(null);
  const [matches, setMatches] = useState([]);
  const [outreach, setOutreach] = useState([]);
  const [selectedFounder, setSelectedFounder] = useState(null);
  const [activeDraft, setActiveDraft] = useState(null);
  const [testEmail, setTestEmail] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [wakingServer, setWakingServer] = useState(false);
  const [busyMsg, setBusyMsg] = useState("");
  const [toast, setToast] = useState(null);
  const [ollamaModels, setOllamaModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [emailTone, setEmailTone] = useState("formal");
  const [copied, setCopied] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [noteInputs, setNoteInputs] = useState({});

  const [skillsInput, setSkillsInput] = useState("");
  const [interestsInput, setInterestsInput] = useState("");

  const notify = (msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast(null), 4000);
  };

  const loadAll = async (retryCount = 0) => {
    if (retryCount === 0) setLoading(true);
    try {
      const [pRes, mRes, oRes] = await Promise.all([
        fetch(`${API_BASE}/api/profile`),
        fetch(`${API_BASE}/api/matches`),
        fetch(`${API_BASE}/api/outreach`),
      ]);
      if (!pRes.ok || !mRes.ok) throw new Error("Server starting");

      const olRes = await fetch(`${API_BASE}/api/ollama/models`)
        .then((r) => r.json())
        .catch(() => ({ models: [] }));
      setOllamaModels(olRes.models || []);
      if (!selectedModel && olRes.models?.length) setSelectedModel(olRes.models[0]);

      const pData = await pRes.json();
      const mData = await mRes.json();
      const oData = await oRes.json();

      setProfile(pData);
      setTestEmail(pData.email || "");
      setSkillsInput((pData.skills || []).join(", "));
      setInterestsInput((pData.interests || []).join(", "));
      setMatches(mData);
      setOutreach(oData);
      setWakingServer(false);
      setLoading(false);
    } catch {
      if (retryCount < 6) {
        setWakingServer(true);
        setTimeout(() => loadAll(retryCount + 1), 4000);
      } else {
        setWakingServer(false);
        setLoading(false);
        notify("Could not reach backend API. Verify server is running.", true);
      }
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const applyPresetProfile = async (presetData) => {
    setBusyMsg(`Applying ${presetData.full_name}'s profile & re-ranking startups...`);
    try {
      const res = await fetch(`${API_BASE}/api/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(presetData),
      });
      if (!res.ok) throw new Error("Failed to apply preset");
      await loadAll();
      notify(`Loaded ${presetData.full_name}'s profile and updated rankings!`);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyMsg("");
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusyMsg("Extracting CV entities with PyMuPDF...");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`${API_BASE}/api/profile/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Upload failed");
      await loadAll();
      notify("Resume parsed and founder rankings updated!");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyMsg("");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setBusyMsg("Saving profile & recalculating matches...");
    try {
      const payload = {
        ...profile,
        skills: skillsInput.split(",").map((s) => s.trim()).filter(Boolean),
        interests: interestsInput.split(",").map((s) => s.trim()).filter(Boolean),
      };
      const res = await fetch(`${API_BASE}/api/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save profile");
      await loadAll();
      notify("Profile saved and rankings refreshed!");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyMsg("");
    }
  };

  const handleGenerateEmail = async (founderOrId, requestedTone = emailTone) => {
    const startupId = typeof founderOrId === "object" ? founderOrId.id : founderOrId;
    const founderName =
      typeof founderOrId === "object" ? founderOrId.founder_name : activeDraft?.founder_name || "Founder";
    setBusyMsg(`Drafting formal ${requestedTone === "follow-up" ? "follow-up" : "email"} for ${founderName}...`);
    try {
      const res = await fetch(`${API_BASE}/api/emails/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startup_id: startupId,
          tone: requestedTone,
          model: selectedModel || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to generate email");
      const draft = await res.json();
      setActiveDraft(draft);
      setSelectedFounder(null);
      setActiveTab("emails");
      await loadAll();
      notify(`Draft generated via ${draft.engine}`);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyMsg("");
    }
  };

  const handleCopyEmail = async () => {
    if (!activeDraft) return;
    const fullText = `Subject: ${activeDraft.subject}\n\n${activeDraft.body}`;
    await navigator.clipboard.writeText(fullText);
    setCopied(true);
    notify("Subject & email body copied to clipboard!");
    setTimeout(() => setCopied(false), 2500);
  };

  const handleExportCsv = () => {
    if (!outreach.length) {
      notify("No outreach records to export yet.", true);
      return;
    }
    const headers = ["Startup", "Founder", "Founder Email", "Status", "Subject", "Test Recipient", "Last Updated", "Latest Event"];
    const rows = outreach.map((item) => {
      const latestEvent = item.history?.[item.history.length - 1]?.event || "";
      return [
        item.startup_name,
        item.founder_name,
        item.founder_email,
        item.status,
        item.subject,
        item.test_recipient || "",
        item.updated_at || "",
        latestEvent,
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(",");
    });
    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "founderreach_outreach_pipeline.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify("Exported outreach pipeline to CSV!");
  };

  const handleSaveDraft = async () => {
    if (!activeDraft) return;
    try {
      await fetch(`${API_BASE}/api/emails/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startup_id: activeDraft.startup_id,
          subject: activeDraft.subject,
          body: activeDraft.body,
          status: "Drafted",
        }),
      });
      await loadAll();
      notify("Draft saved to Outreach Tracker.");
    } catch {
      notify("Error saving draft", true);
    }
  };

  const handleTestSend = async () => {
    if (!activeDraft || !testEmail) {
      notify("Enter your own test email address first.", true);
      return;
    }
    setBusyMsg("Recording safe test delivery...");
    try {
      const res = await fetch(`${API_BASE}/api/emails/test-send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startup_id: activeDraft.startup_id,
          test_recipient_email: testEmail,
          subject: activeDraft.subject,
          body: activeDraft.body,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Test send blocked");
      await loadAll();
      notify(data.message);
      setActiveTab("tracking");
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusyMsg("");
    }
  };

  const handleStatusChange = async (startupId, newStatus, customNote = "") => {
    try {
      await fetch(`${API_BASE}/api/outreach/${startupId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, note: customNote }),
      });
      setNoteInputs((prev) => ({ ...prev, [startupId]: "" }));
      await loadAll();
      notify(`Updated status to ${newStatus}`);
    } catch {
      notify("Status update failed", true);
    }
  };

  const locations = useMemo(
    () => ["All", ...Array.from(new Set(matches.map((m) => m.location)))],
    [matches]
  );

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      const matchesLoc = locationFilter === "All" || m.location === locationFilter;
      const q = searchQuery.toLowerCase();
      const matchesQ =
        !q ||
        m.startup_name.toLowerCase().includes(q) ||
        m.founder_name.toLowerCase().includes(q) ||
        m.industry.toLowerCase().includes(q) ||
        m.tech_tags.some((t) => t.toLowerCase().includes(q));
      return matchesLoc && matchesQ;
    });
  }, [matches, locationFilter, searchQuery]);

  const stats = useMemo(() => {
    return {
      totalStartups: matches.length,
      strongMatches: matches.filter((m) => m.match_score >= 70).length,
      drafted: outreach.filter((o) => o.status === "Drafted").length,
      sent: outreach.filter((o) => o.status === "Test Sent").length,
      replied: outreach.filter((o) => o.status === "Replied").length,
    };
  }, [matches, outreach]);

  const activeEngineLabel = matches[0]?.ranking_engine || "Hybrid Semantic Engine";
  const draftWordCount = useMemo(() => {
    if (!activeDraft?.body) return 0;
    return activeDraft.body.trim().split(/\s+/).filter(Boolean).length;
  }, [activeDraft]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between p-5 shrink-0">
        <div>
          <div className="flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-600/30">
              FR
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight leading-none">FounderReach</h1>
              <span className="text-xs text-slate-400">India Startup Outreach</span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {[
              { id: "overview", label: "Overview", icon: Sparkles },
              { id: "profile", label: "My Profile & CV", icon: User },
              { id: "discover", label: "Matched Founders", icon: Building2, badge: matches.length },
              { id: "emails", label: "Email Studio", icon: Mail },
              { id: "tracking", label: "Outreach Tracker", icon: Send, badge: outreach.length },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    active
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                      : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        active ? "bg-indigo-500 text-white" : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3">
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-3.5 text-xs text-slate-400 space-y-1.5">
            <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <ShieldCheck className="w-4 h-4" /> Safe Mode Active
            </div>
            <p>Zero paid API keys. Real founder sends are blocked; test sends route only to your inbox.</p>
          </div>
          <div className="text-[11px] text-slate-500 px-1 flex items-center justify-between">
            <span>Built with ❤️ by Shivesh</span>
            <a
              href="https://github.com/Alphashivesh/FounderReach"
              target="_blank"
              rel="noreferrer"
              className="text-indigo-400 hover:underline flex items-center gap-1"
            >
              GitHub <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium ${
              toast.isError
                ? "bg-rose-950 border-rose-700 text-rose-200"
                : "bg-emerald-950 border-emerald-700 text-emerald-200"
            }`}
          >
            {toast.msg}
          </div>
        )}

        {wakingServer && (
          <div className="mb-5 bg-amber-950/80 border border-amber-700/70 text-amber-200 px-4 py-3 rounded-xl text-sm flex items-center gap-2.5">
            <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
            <span>Waking up cloud backend server (free-tier cold start takes ~25 seconds)...</span>
          </div>
        )}

        {busyMsg && (
          <div className="mb-5 bg-indigo-950/70 border border-indigo-700/70 text-indigo-200 px-4 py-2.5 rounded-xl text-sm flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" /> {busyMsg}
          </div>
        )}

        {loading && !matches.length && !wakingServer && (
          <div className="text-sm text-slate-400 mb-4">Loading startup rankings...</div>
        )}

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-8 max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-2xl font-bold">
                    Welcome back{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}
                  </h2>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-medium">
                    Engine: {activeEngineLabel}
                  </span>
                </div>
                <p className="text-slate-400 text-sm mt-1">
                  AI-ranked Indian startup founders matched to your engineering profile.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => setActiveTab("profile")}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium border border-slate-700"
                >
                  Upload CV / Presets
                </button>
                <button
                  onClick={() => setActiveTab("discover")}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white"
                >
                  Explore All {matches.length} Startups
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Curated Indian Startups", value: stats.totalStartups, sub: "Verified founder pool" },
                { label: "High-Fit Matches (70%+)", value: stats.strongMatches, sub: "Ranked by stack & domain" },
                { label: "Emails Drafted", value: stats.drafted, sub: "Formal & fact-grounded" },
                { label: "Test Sent / Replied", value: `${stats.sent} / ${stats.replied}`, sub: "Tracked in pipeline" },
              ].map((card, i) => (
                <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                  <p className="text-xs uppercase tracking-wider text-slate-400">{card.label}</p>
                  <p className="text-3xl font-bold mt-2 text-white">{card.value}</p>
                  <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
                </div>
              ))}
            </div>

            {/* Top 4 Recommended Founders */}
            <div>
              <h3 className="text-lg font-semibold mb-4">Top Recommended Founders For You</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {matches.slice(0, 4).map((f) => (
                  <div
                    key={f.id}
                    className="bg-slate-900 border border-slate-800 hover:border-indigo-500/60 rounded-2xl p-5 transition flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-bold text-base text-white">{f.founder_name}</h4>
                          <p className="text-xs text-slate-400">
                            {f.founder_designation} at <span className="text-indigo-400 font-medium">{f.startup_name}</span> · {f.location}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
                          {f.match_score}% Match
                        </span>
                      </div>

                      <p className="text-sm text-slate-300 mt-3 line-clamp-2">{f.description}</p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {f.relevance_reasons.map((r, idx) => (
                          <span
                            key={idx}
                            className="text-xs bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2.5 py-1 rounded-md"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 pt-3 border-t border-slate-800">
                      <button
                        onClick={() => setSelectedFounder(f)}
                        className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium"
                      >
                        View Founder Profile
                      </button>
                      <button
                        onClick={() => handleGenerateEmail(f, "formal")}
                        className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                      >
                        Generate Cold Email
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Outreach & Next Steps Summary */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Recent Outreach & What Happened Next</h3>
                  <p className="text-xs text-slate-400">Live log of contacted founders, current stage, and next action.</p>
                </div>
                <button
                  onClick={() => setActiveTab("tracking")}
                  className="text-xs text-indigo-400 hover:underline font-medium"
                >
                  Open Full Tracker →
                </button>
              </div>

              {outreach.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No founders contacted yet. Click "Generate Cold Email" on any card above to begin.
                </p>
              ) : (
                <div className="divide-y divide-slate-800">
                  {outreach.slice(0, 4).map((item) => {
                    const latestEvent = item.history?.[item.history.length - 1]?.event || "Draft created";
                    return (
                      <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-white">
                            {item.founder_name}{" "}
                            <span className="text-indigo-400 font-normal">({item.startup_name})</span>
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">Latest update: {latestEvent}</p>
                        </div>
                        <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-200 font-medium">
                          {item.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MY PROFILE & CV UPLOAD */}
        {activeTab === "profile" && profile && (
          <div className="max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">Candidate Background & Resume Extraction</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Upload a PDF resume or test instant re-ranking using a sample candidate profile.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_PROFILES.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applyPresetProfile(preset.data)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-indigo-300"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-900/60 transition">
              <Upload className="w-8 h-8 text-indigo-400 mx-auto mb-2" />
              <p className="text-sm font-medium text-white">Click to upload your Resume (PDF)</p>
              <p className="text-xs text-slate-400 mt-1">Parsed locally via PyMuPDF — zero external API calls</p>
              <input type="file" accept=".pdf" onChange={handleResumeUpload} className="hidden" />
            </label>

            <form onSubmit={handleSaveProfile} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Full Name</label>
                  <input
                    value={profile.full_name}
                    onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Your Email (Used for Safe Test Sends)</label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Education</label>
                <input
                  value={profile.education}
                  onChange={(e) => setProfile({ ...profile, education: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Core Skills (comma-separated)</label>
                <input
                  value={skillsInput}
                  onChange={(e) => setSkillsInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Target Domains / Interests (comma-separated)</label>
                <input
                  value={interestsInput}
                  onChange={(e) => setInterestsInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Key Experience & Projects Summary</label>
                <textarea
                  rows={3}
                  value={profile.experience}
                  onChange={(e) => setProfile({ ...profile, experience: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white"
              >
                Save Profile & Re-Rank Startups
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: DISCOVER & RANKED FOUNDERS */}
        {activeTab === "discover" && (
          <div className="space-y-6 max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">Ranked Indian Startup Founders ({filteredMatches.length})</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Sorted by {activeEngineLabel} + verified stack & domain overlap.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    placeholder="Search startup, founder, skill..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3.5 py-2 text-sm w-64"
                  />
                </div>

                <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5">
                  <Filter className="w-4 h-4 text-slate-400" />
                  <select
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                    className="bg-transparent text-sm focus:outline-none"
                  >
                    {locations.map((loc) => (
                      <option key={loc} value={loc} className="bg-slate-900">
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {filteredMatches.map((f, index) => (
                <div
                  key={f.id}
                  className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-2 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-xs font-mono text-slate-500">#{index + 1}</span>
                      <h3 className="font-bold text-base text-white">{f.founder_name}</h3>
                      <span className="text-xs text-slate-400">
                        {f.founder_designation} · <strong className="text-indigo-400">{f.startup_name}</strong>
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">{f.industry}</span>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {f.location}
                      </span>
                    </div>

                    <p className="text-sm text-slate-300">{f.description}</p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {f.relevance_reasons.map((r, i) => (
                        <span
                          key={i}
                          className="text-xs bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 px-2.5 py-0.5 rounded-md"
                        >
                          {r}
                        </span>
                      ))}
                      <span className="text-xs text-slate-500 font-mono">{f.founder_email}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right mr-2">
                      <div className="text-lg font-bold text-emerald-400">{f.match_score}%</div>
                      <div className="text-[11px] text-slate-500">Relevance</div>
                    </div>
                    <button
                      onClick={() => setSelectedFounder(f)}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium"
                    >
                      Profile
                    </button>
                    <button
                      onClick={() => handleGenerateEmail(f, "formal")}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-medium text-white"
                    >
                      Write Email
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: EMAIL STUDIO & SAFE TEST SEND */}
        {activeTab === "emails" && (
          <div className="max-w-4xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold">Personalized Outreach Studio</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Customize your formal cold email, copy it, or record a safe test delivery.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {ollamaModels.length > 0 && (
                  <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs">
                    <span className="text-slate-400">Model:</span>
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="bg-transparent text-indigo-300 font-medium focus:outline-none"
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m} className="bg-slate-900">
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {!activeDraft ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
                <Mail className="w-10 h-10 text-slate-500 mx-auto" />
                <p className="text-slate-300 font-medium">No active draft selected</p>
                <p className="text-xs text-slate-500">
                  Pick any founder from Matched Founders and click "Write Email" to generate a tailored pitch.
                </p>
                <button
                  onClick={() => setActiveTab("discover")}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-sm font-medium text-white mt-2"
                >
                  Choose a Founder
                </button>
              </div>
            ) : (
              <>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                    <div>
                      <span className="text-xs text-slate-400">Target Recipient (Locked in Safe Mode):</span>
                      <p className="font-semibold text-white">
                        {activeDraft.founder_name} &lt;{activeDraft.founder_email}&gt; — {activeDraft.startup_name}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          setEmailTone("formal");
                          handleGenerateEmail(activeDraft.startup_id, "formal");
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700"
                      >
                        Regenerate Pitch
                      </button>
                      <button
                        onClick={() => {
                          setEmailTone("follow-up");
                          handleGenerateEmail(activeDraft.startup_id, "follow-up");
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-indigo-300 border border-slate-700"
                      >
                        Draft Follow-Up
                      </button>
                      <span className="text-xs px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                        {activeDraft.engine || "Fact-Grounded Formal NLG"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Subject Line</label>
                    <input
                      value={activeDraft.subject}
                      onChange={(e) => setActiveDraft({ ...activeDraft, subject: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-medium"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs text-slate-400">Email Body (Formal & Editable)</label>
                      <span
                        className={`text-[11px] font-mono ${
                          draftWordCount <= 125 ? "text-emerald-400" : "text-amber-400"
                        }`}
                      >
                        {draftWordCount} words · {draftWordCount <= 125 ? "Mobile-ready (<125w)" : "Consider trimming"}
                      </span>
                    </div>
                    <textarea
                      rows={9}
                      value={activeDraft.body}
                      onChange={(e) => setActiveDraft({ ...activeDraft, body: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3.5 text-sm leading-relaxed"
                    />
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1">
                      <label className="block text-xs text-slate-400 mb-1">
                        Your Test Inbox Address (Never sends to real founder)
                      </label>
                      <input
                        type="email"
                        value={testEmail}
                        onChange={(e) => setTestEmail(e.target.value)}
                        placeholder="your.email@gmail.com"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-3 sm:pt-0">
                      <button
                        onClick={handleCopyEmail}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        onClick={handleSaveDraft}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium"
                      >
                        Save Draft
                      </button>
                      <button
                        onClick={handleTestSend}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" /> Test Send to Me
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Quality & Anti-Hallucination Audit */}
                {activeDraft.audit && (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">Live Quality & Anti-Hallucination Audit</h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-bold">
                        Outreach Quality: {activeDraft.audit.quality_score}/100
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <span className="text-slate-500 block">Mobile Read Time</span>
                        <span className="text-slate-200 font-semibold">~{activeDraft.audit.read_time_sec} seconds</span>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <span className="text-slate-500 block">Formal Register</span>
                        <span className="text-emerald-400 font-semibold">
                          {activeDraft.audit.formal_tone ? "Zero Contractions ✓" : "Contains Contractions"}
                        </span>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <span className="text-slate-500 block">Deliverability Check</span>
                        <span className="text-emerald-400 font-semibold">
                          {activeDraft.audit.spam_clean ? "Spam-Trigger Clean ✓" : "Review Wording"}
                        </span>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <span className="text-slate-500 block">Verified Anchors</span>
                        <span className="text-indigo-300 font-semibold">
                          {activeDraft.audit.grounded_entities?.length || 0} Facts Grounded
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(activeDraft.audit.grounded_entities || []).map((fact, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2.5 py-0.5 rounded-md"
                        >
                          ✓ {fact}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* LinkedIn Note + 10-Minute Call Prep */}
                {activeDraft.linkedin_note && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="text-sm font-bold text-white">LinkedIn Connection Note</h3>
                          <span className="text-[11px] font-mono text-emerald-400">
                            {activeDraft.linkedin_note.length} / 280 chars
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-xl p-3 leading-relaxed">
                          {activeDraft.linkedin_note}
                        </p>
                      </div>
                      <button
                        onClick={async () => {
                          await navigator.clipboard.writeText(activeDraft.linkedin_note);
                          notify("LinkedIn connection note copied!");
                        }}
                        className="self-start px-3.5 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 text-xs font-medium flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy LinkedIn Note
                      </button>
                    </div>

                    {activeDraft.call_prep && (
                      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-2.5">
                        <h3 className="text-sm font-bold text-white">10-Minute Founder Call Prep</h3>
                        <ul className="space-y-2 text-xs text-slate-300">
                          {activeDraft.call_prep.map((tip, i) => (
                            <li key={i} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 leading-relaxed">
                              {tip}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 5: OUTREACH TRACKER */}
        {activeTab === "tracking" && (
          <div className="max-w-6xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">Who Was Contacted & What Happened Next</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Clear timeline of every founder contacted, test delivery status, replies, and next actions.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {["All", "Drafted", "Test Sent", "Replied", "Follow-up Required"].map((stage) => (
                  <button
                    key={stage}
                    onClick={() => setStatusFilter(stage)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                      statusFilter === stage
                        ? "bg-indigo-600 border-indigo-500 text-white"
                        : "bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    {stage}
                  </button>
                ))}
                <button
                  onClick={handleExportCsv}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium border bg-emerald-600/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            </div>

            {outreach.filter((o) => statusFilter === "All" || o.status === statusFilter).length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-slate-400 text-sm">
                No outreach entries in this stage yet. Generate or update a draft to see its full timeline here.
              </div>
            ) : (
              <div className="space-y-4">
                {outreach
                  .filter((o) => statusFilter === "All" || o.status === statusFilter)
                  .map((item) => {
                    const nextActionMap = {
                      Drafted: "Next step: Review draft in Email Studio and run Safe Test Send.",
                      "Test Sent": "Next step: Verify formatting in your inbox, then log Reply or Follow-up.",
                      Replied: "Next step: Founder responded — share demo link and schedule call.",
                      "Follow-up Required": "Next step: Send a concise formal follow-up referencing your demo.",
                    };

                    const badgeStyles = {
                      Drafted: "bg-slate-800 text-slate-200 border-slate-700",
                      "Test Sent": "bg-sky-500/15 text-sky-300 border-sky-500/30",
                      Replied: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
                      "Follow-up Required": "bg-amber-500/15 text-amber-300 border-amber-500/30",
                    };

                    return (
                      <div
                        key={item.id}
                        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="font-bold text-base text-white">{item.founder_name}</h3>
                              <span className="text-xs text-indigo-400 font-semibold">{item.startup_name}</span>
                              <span className="text-xs text-slate-500 font-mono">{item.founder_email}</span>
                            </div>
                            <p className="text-sm text-slate-300 mt-1">
                              <span className="text-slate-500">Subject:</span> {item.subject}
                            </p>
                          </div>

                          <span
                            className={`text-xs px-3 py-1 rounded-full border font-semibold ${
                              badgeStyles[item.status] || badgeStyles.Drafted
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>

                        <div className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-300 flex items-center justify-between gap-2">
                          <span>{nextActionMap[item.status]}</span>
                          {item.test_recipient && (
                            <span className="text-slate-500 font-mono shrink-0">
                              Test inbox: {item.test_recipient}
                            </span>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                            Activity Timeline (What Happened Next)
                          </p>
                          <div className="space-y-1.5 pl-3 border-l-2 border-indigo-500/40">
                            {(item.history || []).map((h, i) => (
                              <div key={i} className="text-xs text-slate-300 flex flex-wrap items-center gap-2">
                                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                <span>{h.event}</span>
                                <span className="text-[11px] text-slate-500">
                                  ({new Date(h.timestamp).toLocaleString()})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                          <div className="flex flex-1 min-w-[240px] items-center gap-2">
                            <input
                              type="text"
                              placeholder="Log what happened next (e.g., Replied — asked for GitHub link)..."
                              value={noteInputs[item.startup_id] || ""}
                              onChange={(e) =>
                                setNoteInputs((prev) => ({ ...prev, [item.startup_id]: e.target.value }))
                              }
                              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                            />
                            <select
                              value={item.status}
                              onChange={(e) =>
                                handleStatusChange(
                                  item.startup_id,
                                  e.target.value,
                                  noteInputs[item.startup_id] || ""
                                )
                              }
                              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200"
                            >
                              <option value="Drafted">Drafted</option>
                              <option value="Test Sent">Test Sent</option>
                              <option value="Replied">Replied</option>
                              <option value="Follow-up Required">Follow-up Required</option>
                            </select>
                          </div>

                          <button
                            onClick={() => {
                              setActiveDraft(item);
                              setActiveTab("emails");
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium"
                          >
                            Open / Edit Email
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* FOUNDER PROFILE MODAL */}
      {selectedFounder && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-xl font-bold text-white">{selectedFounder.founder_name}</h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
                    {selectedFounder.match_score}% Match
                  </span>
                </div>
                <p className="text-sm text-indigo-400 font-medium mt-0.5">
                  {selectedFounder.founder_designation} at {selectedFounder.startup_name} ({selectedFounder.stage})
                </p>
              </div>
              <button
                onClick={() => setSelectedFounder(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div>
                <span className="text-slate-500 block">Location & Industry</span>
                <span className="text-slate-200 font-medium">
                  {selectedFounder.location} · {selectedFounder.industry}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Education</span>
                <span className="text-slate-200 font-medium">{selectedFounder.founder_education}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Founder Email ({selectedFounder.email_status})</span>
                <span className="text-slate-200 font-mono">{selectedFounder.founder_email}</span>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <a
                  href={selectedFounder.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-400 hover:underline flex items-center gap-1"
                >
                  Website <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <a
                  href={selectedFounder.linkedin_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:underline flex items-center gap-1"
                >
                  LinkedIn <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Visual Match Breakdown */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">AI Fit Breakdown</span>
                <span className="text-slate-500 font-mono">{selectedFounder.ranking_engine}</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full"
                  style={{ width: `${selectedFounder.match_score}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedFounder.relevance_reasons.map((r, i) => (
                  <span key={i} className="text-[11px] text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded">
                    {r}
                  </span>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs uppercase tracking-wider text-slate-400">Founder Background</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{selectedFounder.founder_bio}</p>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs uppercase tracking-wider text-slate-400">What {selectedFounder.startup_name} Builds</h4>
              <p className="text-sm text-slate-300 leading-relaxed">{selectedFounder.description}</p>
            </div>

            <div>
              <h4 className="text-xs uppercase tracking-wider text-slate-400 mb-2">Tech Stack & Overlap</h4>
              <div className="flex flex-wrap gap-1.5">
                {selectedFounder.tech_tags.map((tag) => {
                  const matched = selectedFounder.matched_skills?.includes(tag);
                  return (
                    <span
                      key={tag}
                      className={`text-xs px-2.5 py-1 rounded-md border ${
                        matched
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 font-medium"
                          : "bg-slate-800 text-slate-400 border-slate-700"
                      }`}
                    >
                      {tag} {matched ? "✓" : ""}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-800">
              <button
                onClick={() => setSelectedFounder(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm"
              >
                Close
              </button>
              <button
                onClick={() => handleGenerateEmail(selectedFounder, "formal")}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Generate Formal Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}