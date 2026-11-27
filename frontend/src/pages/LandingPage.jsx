import React from "react";
import { Link } from "react-router-dom";
import V6Header from "../components/V6Header";
import CampusShowcase from "../components/CampusShowcase";
import { useAuth } from "../context/AuthContext";

export default function LandingPage() {
  const { user } = useAuth();

  const services = [
    {
      symbol: "✧",
      title: "AI assistant",
      desc: "Ask about admissions, academics, hostel rules, fees, and campus life with verified PDF grounding.",
      link: "/chat",
      btnText: "Explore assistant →"
    },
    {
      symbol: "◉",
      title: "Voice assistant",
      desc: "Speak naturally with your college assistant with fast transcription, RAG answers, and spoken audio.",
      link: "/voice-assistant",
      btnText: "Start conversation →"
    },
    {
      symbol: "⌖",
      title: "Campus explorer",
      desc: "Find your way around academic blocks, hostels, and canteens with calculated campus routes.",
      link: "/campus-map",
      btnText: "Explore campus →"
    }
  ];

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--ivory)" }}>
      <V6Header isLanding={true} />

      {/* Hero Section */}
      <section className="hero">
        <div className="copy">
          <div className="eyebrow">BMS COLLEGE OF ENGINEERING</div>
          <h1>
            Your campus.<br />
            Closer than ever.
          </h1>
          <p>
            Discover college information, ask questions and explore campus with your intelligent college companion.
          </p>
          <div>
            <Link
              to={user ? "/dashboard" : "/login"}
              className="button gold"
              style={{ display: "inline-block", textDecoration: "none", padding: "12px 24px", fontSize: "15px" }}
            >
              Explore the portal →
            </Link>
          </div>
          <p style={{ marginTop: "16px" }}>
            <small style={{ color: "#dce8df" }}>A more connected campus experience.</small>
          </p>
        </div>

        <CampusShowcase className="landing-scene" />
      </section>

      {/* 3-Point Value Strip */}
      <div className="strip">
        <span>01 / Ask with confidence</span>
        <span>02 / Speak naturally</span>
        <span>03 / Explore your campus</span>
      </div>

      {/* Services Grid Section */}
      <section className="section" id="services">
        <div className="eyebrow">YOUR CAMPUS SERVICES</div>
        <h2>Everything you need, in one place.</h2>
        <div className="grid">
          {services.map((item) => (
            <article className="card" key={item.title}>
              <span className="symbol">{item.symbol}</span>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
              <div style={{ marginTop: "18px" }}>
                <Link
                  to={item.link}
                  className="button secondary"
                  style={{ textDecoration: "none", display: "inline-block" }}
                >
                  {item.btnText}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* About Section */}
      <section className="section" id="about" style={{ background: "var(--sage)" }}>
        <div className="eyebrow">DESIGNED FOR BMSCE</div>
        <h2>Information that brings us together.</h2>
        <p style={{ maxWidth: "620px", color: "var(--navy)", fontSize: "16px", margin: "14px 0 24px" }}>
          College knowledge comes first. Every response is verified against official BMSCE documents and administration guidelines to provide accurate, reliable answers.
        </p>
        <Link
          to="/chat"
          className="button"
          style={{ textDecoration: "none", display: "inline-block", padding: "12px 24px" }}
        >
          Meet your assistant
        </Link>
      </section>

      {/* Footer */}
      <footer className="v6-footer">
        <span>BMSCE AI • Campus companion</span>
        <div style={{ display: "flex", gap: "20px", alignItems: "center" }}>
          <Link to="/college-info" style={{ color: "white" }}>College Guide</Link>
          <Link to="/campus-map" style={{ color: "white" }}>Campus Map</Link>
          {user?.role === "ADMIN" ? (
            <Link to="/admin" style={{ color: "var(--gold)", fontWeight: 600 }}>Administration console →</Link>
          ) : (
            <Link to="/login" style={{ color: "#dce8df" }}>Sign in →</Link>
          )}
        </div>
      </footer>
    </div>
  );
}
