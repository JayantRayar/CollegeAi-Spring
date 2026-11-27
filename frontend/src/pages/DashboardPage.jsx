import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import CampusShowcase from "../components/CampusShowcase";
import { useAuth } from "../context/AuthContext";
import { Sparkles, ArrowRight, Send, ShieldCheck, MapPin } from "lucide-react";

const popularQuestions = [
  "What courses and branches does BMSCE offer?",
  "What is the admission procedure for B.E programs?",
  "Tell me about hostel facilities and mess rules?",
  "Where is the central library located?"
];

export default function DashboardPage() {
  const [question, setQuestion] = useState("");
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleAsk = (prompt = question) => {
    const text = (prompt || "").trim();
    if (!text) return;
    navigate("/chat", { state: { prefilledPrompt: text } });
  };

  const firstName = user?.name ? user.name.split(" ")[0] : "Student";

  return (
    <AppLayout activePage="Overview">
      <div className="eyebrow">STUDENT PORTAL</div>
      <h1>Welcome to your campus, {firstName}.</h1>
      <p style={{ color: "var(--muted)", marginTop: "-12px", marginBottom: "20px" }}>
        Your intelligent campus companion is ready. Explore academics, wayfinding, and real-time college intelligence.
      </p>

      {/* Replaceable campus video / 3D conceptual campus showcase */}
      <CampusShowcase className="dashboard-scene" />

      {/* V6 Services Grid */}
      <div className="grid" style={{ marginBottom: "24px" }}>
        <article className="card">
          <span className="symbol">✧</span>
          <h3>AI assistant</h3>
          <p>Ask about admissions, academics, cutoffs, and campus life with verified PDF grounding.</p>
          <Link to="/chat">
            <button type="button" style={{ width: "100%" }}>Explore →</button>
          </Link>
        </article>

        <article className="card">
          <span className="symbol">◉</span>
          <h3>Voice assistant</h3>
          <p>Speak naturally with your college assistant using hands-free voice dialogue.</p>
          <Link to="/voice-assistant">
            <button type="button" style={{ width: "100%" }}>Explore →</button>
          </Link>
        </article>

        <article className="card">
          <span className="symbol">⌖</span>
          <h3>Campus explorer</h3>
          <p>Find your way around academic blocks, library, sports & dining using shortest-path navigation.</p>
          <Link to="/campus-map">
            <button type="button" style={{ width: "100%" }}>Explore →</button>
          </Link>
        </article>

        <article className="card">
          <span className="symbol">📖</span>
          <h3>College guide</h3>
          <p>Browse verified details about admissions, departments, fee structures, and campus rules.</p>
          <Link to="/college-info">
            <button type="button" className="secondary" style={{ width: "100%" }}>Explore →</button>
          </Link>
        </article>
      </div>

      {/* Ask Question Card */}
      <div className="card" style={{ marginBottom: "24px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
          <Sparkles size={18} color="var(--emerald)" />
          <h3 style={{ margin: 0 }}>Ask College AI</h3>
        </div>
        <p style={{ color: "var(--muted)", margin: "0 0 16px" }}>
          Instant, grounded answers from verified BMSCE documents and knowledge bases.
        </p>

        <form
          className="compose"
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          style={{ marginBottom: "16px" }}
        >
          <input
            id="question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about admissions, cutoffs, hostels, fees..."
            aria-label="Ask a college question"
          />
          <button type="submit" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <span>Send</span>
            <Send size={15} />
          </button>
        </form>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          {popularQuestions.map((q) => (
            <button
              key={q}
              type="button"
              className="secondary"
              onClick={() => handleAsk(q)}
              style={{ padding: "6px 12px", fontSize: "13px", borderRadius: "16px" }}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Highlights line card */}
      <div className="card">
        <h3 style={{ marginBottom: "12px" }}>Campus at a glance</h3>
        <div className="line">
          <div>
            <strong>Academic Block</strong>
            <br />
            <small className="muted">Classes, laboratories & engineering departments</small>
          </div>
          <Link to="/campus-map" className="muted" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <span>Wayfinding</span> <ArrowRight size={14} />
          </Link>
        </div>
        <div className="line">
          <div>
            <strong>Central Library</strong>
            <br />
            <small className="muted">Digital repository, reference section & reading halls</small>
          </div>
          <Link to="/campus-map" className="muted" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <span>Wayfinding</span> <ArrowRight size={14} />
          </Link>
        </div>
        <div className="line">
          <div>
            <strong>Student Canteen & Sports</strong>
            <br />
            <small className="muted">Dining facilities, indoor stadium & grounds</small>
          </div>
          <Link to="/campus-map" className="muted" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <span>Wayfinding</span> <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </AppLayout>
  );
}
