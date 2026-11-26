import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap, LayoutDashboard, MessageCircle, MapPinned, BookOpen,
  Search, ChevronDown, ArrowUpRight, ArrowRight, Sparkles,
  MapPin, Clock3, Users, Building2, Menu, X, LogOut, CircleHelp,
  Settings, FileText, ShieldCheck, Send, Mic, Plus, Home, CalendarDays,
  User as UserIcon, Award, Compass, ExternalLink
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const features = [
  {
    title: "AI Enquiry",
    desc: "Ask instant questions about admissions, courses, fees, and campus facilities.",
    tag: "SMART ASSISTANT",
    icon: MessageCircle,
    tone: "blue",
    path: "/chat",
    action: "Start a conversation"
  },
  {
    title: "Campus Map",
    desc: "Find academic blocks, hostels, the canteen, and calculate shortest routes.",
    tag: "EXPLORE CAMPUS",
    icon: MapPinned,
    tone: "green",
    path: "/campus-map",
    action: "Explore locations"
  },
  {
    title: "College Information",
    desc: "Browse useful details about academics, admissions, and student services.",
    tag: "COLLEGE GUIDE",
    icon: BookOpen,
    tone: "amber",
    path: "/college-info",
    action: "View information"
  },
  {
    title: "Account & Profile",
    desc: "Manage personal student information, account password, and preferences.",
    tag: "SETTINGS",
    icon: UserIcon,
    tone: "blue",
    path: "/profile",
    action: "Manage profile"
  }
];

const questions = [
  "What courses and branches does BMSCE offer?",
  "What is the admission procedure for B.E programs?",
  "Tell me about hostel facilities and mess rules.",
  "Where is the central library located?"
];

function Brand({ light = false }) {
  return (
    <Link to="/" className={`dash-brand ${light ? "dash-brand-light" : ""}`}>
      <span className="brand-mark"><GraduationCap size={20} /></span>
      <span>BMSCE <span className="brand-ai">CollegeAI</span></span>
    </Link>
  );
}

function Sidebar({ active = "Dashboard", onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const items = [
    { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard" },
    { label: "AI Enquiry", icon: MessageCircle, path: "/chat", isNew: true },
    { label: "Campus Map", icon: MapPinned, path: "/campus-map" },
    { label: "College Info", icon: BookOpen, path: "/college-info" },
    { label: "Profile & Settings", icon: UserIcon, path: "/profile" },
  ];

  if (user?.role === "ADMIN") {
    items.push({ label: "Admin Console", icon: ShieldCheck, path: "/admin", isNew: false });
  }

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const userInitials = user?.name ? user.name.slice(0, 2).toUpperCase() : "ST";

  return (
    <aside className="dash-sidebar">
      <div className="dash-sidebar-brand"><Brand /></div>
      <div className="dash-side-label">WORKSPACE</div>
      <nav className="dash-side-nav">
        {items.map((item) => (
          <Link
            key={item.label}
            to={item.path}
            onClick={onClose}
            className={`dash-side-link ${active === item.label ? "active" : ""}`}
          >
            <item.icon size={18} />
            <span>{item.label}</span>
            {item.isNew && <span className="side-new">AI</span>}
          </Link>
        ))}
      </nav>
      <div className="dash-sidebar-bottom">
        <div className="dash-help-card">
          <span className="dash-help-icon"><CircleHelp size={17} /></span>
          <strong>Need guidance?</strong>
          <p>Explore official BMSCE college policies.</p>
          <Link to="/college-info">Explore guide <ArrowUpRight size={13} /></Link>
        </div>
        <div className="dash-user-mini">
          <Link to="/profile" className="dash-user-profile-link" onClick={onClose}>
            <span className="dash-avatar">{userInitials}</span>
            <span className="dash-user-copy">
              <strong>{user?.name || "Student"}</strong>
              <small>{user?.role === "ADMIN" ? "Administrator" : "Student account"}</small>
            </span>
          </Link>
          <button
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="dash-logout-btn"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}

function Topbar({ onMenu }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const userInitials = user?.name ? user.name.slice(0, 2).toUpperCase() : "ST";

  const handleSearch = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate("/chat", { state: { prefilledPrompt: query } });
  };

  return (
    <header className="dash-topbar">
      <button className="dash-mobile-menu" onClick={onMenu} aria-label="Open navigation">
        <Menu size={21} />
      </button>
      <div className="dash-breadcrumb">
        <span>Workspace</span>
        <b>/</b>
        <strong>Dashboard</strong>
      </div>
      <div className="dash-top-actions">
        <form onSubmit={handleSearch} className="dash-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search college knowledge..."
            aria-label="Search your college"
          />
        </form>
        <Link to="/profile" className="dash-top-profile">
          <span className="dash-avatar">{userInitials}</span>
          <span>
            <strong>{user?.name || "Student"}</strong>
            <small>{user?.role || "Student"}</small>
          </span>
          <ChevronDown size={15} />
        </Link>
      </div>
    </header>
  );
}

export default function DashboardPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const { user } = useAuth();
  const navigate = useNavigate();

  const ask = (value = question) => {
    if (!value.trim()) return;
    navigate("/chat", { state: { prefilledPrompt: value } });
  };

  const firstName = user?.name ? user.name.split(" ")[0] : "Student";

  return (
    <div className="dash-layout">
      <Sidebar active="Dashboard" />
      {menuOpen && (
        <div className="dash-mobile-overlay" onClick={() => setMenuOpen(false)}>
          <div className="dash-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="dash-drawer-head">
              <Brand />
              <button onClick={() => setMenuOpen(false)} aria-label="Close navigation">
                <X size={20} />
              </button>
            </div>
            <Sidebar active="Dashboard" onClose={() => setMenuOpen(false)} />
          </div>
        </div>
      )}
      <main className="dash-main">
        <Topbar onMenu={() => setMenuOpen(true)} />
        <div className="dash-content">
          <div className="dash-welcome-row">
            <div>
              <div className="dash-eyebrow">
                <span className="dash-live-dot" /> ESTD. 1946 • BMSCE CAMPUS PORTAL
              </div>
              <h1>Welcome back, {firstName} <span>👋</span></h1>
              <p>Your college companion is ready. What would you like to explore today?</p>
            </div>
            <div className="dash-date">
              <CalendarDays size={16} /> Student Workspace
            </div>
          </div>

          <section className="dash-hero-card">
            <div className="dash-hero-copy">
              <span className="dash-hero-label">
                <Sparkles size={14} /> YOUR AI COLLEGE COMPANION
              </span>
              <h2>Have a question?<br /><em>Ask anything from BMSCE knowledge.</em></h2>
              <p>Get instant verified answers grounded in official college PDFs and campus guidelines.</p>
              <form className="dash-ask-box" onSubmit={(e) => { e.preventDefault(); ask(); }}>
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about admissions, cutoffs, hostels, fees..."
                  aria-label="Ask a college question"
                />
                <button type="submit" aria-label="Send question">
                  <Send size={17} />
                </button>
              </form>
              <div className="dash-ask-foot">
                <span><ShieldCheck size={13} /> Grounded in College PDFs</span>
                <span><Mic size={13} /> Voice dialogue assistant</span>
              </div>
            </div>
            <div className="dash-hero-art">
              <div className="dash-orbit orbit-one" />
              <div className="dash-orbit orbit-two" />
              <div className="dash-bot-glow"><Sparkles size={40} /></div>
              <div className="dash-float-card float-card-one">
                <span className="float-icon"><BookOpen size={16} /></span>
                <span><b>PDF-Grounded</b><small>ChromaDB Vector Retrieval</small></span>
              </div>
              <div className="dash-float-card float-card-two">
                <span className="float-icon green"><MapPin size={16} /></span>
                <span><b>Dijkstra Route</b><small>Campus Wayfinding</small></span>
              </div>
            </div>
          </section>

          <div className="dash-section-heading">
            <div>
              <span className="dash-section-kicker">YOUR WORKSPACE</span>
              <h2>Explore your college</h2>
              <p>Everything you need for academics, navigation, queries and your account.</p>
            </div>
            <span className="dash-section-note">4 modules active</span>
          </div>

          <section className="dash-feature-grid">
            {features.map((f, i) => (
              <Link to={f.path} className={`dash-feature-card tone-${f.tone}`} key={f.title}>
                <div className="dash-feature-top">
                  <span className="dash-feature-icon"><f.icon size={21} /></span>
                  <span className="dash-feature-index">0{i + 1}</span>
                </div>
                <span className="dash-feature-tag">{f.tag}</span>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
                <span className="dash-feature-action">
                  {f.action} <ArrowUpRight size={16} />
                </span>
              </Link>
            ))}
          </section>

          <section className="dash-lower-grid">
            <div className="dash-panel dash-quick-panel">
              <div className="dash-panel-heading">
                <div>
                  <span className="dash-section-kicker">QUICK START</span>
                  <h3>Popular questions</h3>
                </div>
                <span className="dash-panel-icon"><MessageCircle size={17} /></span>
              </div>
              <p className="dash-panel-subtitle">Not sure where to begin? Try one of these.</p>
              <div className="dash-question-list">
                {questions.map((q) => (
                  <button key={q} onClick={() => ask(q)}>
                    <span>{q}</span>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
              </div>
            </div>
            <div className="dash-panel dash-campus-panel">
              <div className="dash-panel-heading">
                <div>
                  <span className="dash-section-kicker">CAMPUS AT A GLANCE</span>
                  <h3>Find your place</h3>
                </div>
                <span className="dash-panel-icon green"><MapPinned size={17} /></span>
              </div>
              <p className="dash-panel-subtitle">Explore key spots and calculate shortest paths with Dijkstra.</p>
              <div className="dash-campus-list">
                <div>
                  <span className="place-dot blue-dot" />
                  <span><b>Academic Block</b><small>Classes & departments</small></span>
                  <ArrowRight size={15} />
                </div>
                <div>
                  <span className="place-dot green-dot" />
                  <span><b>Central Library</b><small>Digital & physical study resources</small></span>
                  <ArrowRight size={15} />
                </div>
                <div>
                  <span className="place-dot amber-dot" />
                  <span><b>Student Canteen</b><small>Refreshments & dining</small></span>
                  <ArrowRight size={15} />
                </div>
              </div>
              <Link to="/campus-map" className="dash-panel-link">
                Open Dijkstra campus map <ArrowUpRight size={14} />
              </Link>
            </div>
          </section>

          <footer className="dash-footer">
            <span>© {new Date().getFullYear()} BMSCE CollegeAI. Production-grade Academic Assistant.</span>
            <span><ShieldCheck size={13} /> Secure JWT & Verified Documents</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
