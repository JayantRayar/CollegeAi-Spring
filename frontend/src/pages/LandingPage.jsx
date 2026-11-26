import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BookOpen, MapPin, GraduationCap,
  Building2, Sparkles, ShieldCheck, MessageCircle, Clock3, Compass
} from "lucide-react";
import Navbar from "../components/Navbar.jsx";
import CampusIllustration from "../components/CampusIllustration.jsx";

const accessCards = [
  {
    icon: GraduationCap,
    title: "Admissions",
    description: "Courses, eligibility, KCET & COMEDK criteria, fee structures and deadlines.",
    tag: "PLAN YOUR NEXT STEP",
    link: "/college-info",
    id: "admissions",
  },
  {
    icon: MapPin,
    title: "Campus Map",
    description: "Find academic blocks, hostels, canteens, departments, and calculate routes.",
    tag: "FIND YOUR WAY",
    link: "/campus-map",
    id: "campus",
  },
  {
    icon: BookOpen,
    title: "Academics",
    description: "Explore engineering programmes, syllabus, faculty, and research facilities.",
    tag: "EXPLORE ACADEMICS",
    link: "/college-info",
    id: "about",
  },
];

export default function LandingPage() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const el = document.querySelector(location.hash);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 50);
      }
    }
  }, [location]);

  return (
    <div className="landing-page">
      <Navbar />
      <main>
        <section className="hero section-shell">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-icon"><Sparkles size={13} /></span>
              ESTD. 1946 • BMSCE PERSONAL AI COMPANION
            </div>
            <h1>
              Ask your college.<br />
              <span>Get clear answers.</span>
            </h1>
            <p className="hero-description">
              Admissions, courses, hostel facilities, and campus navigation — discover what you need through one simple, AI-powered assistant grounded in official BMSCE documents.
            </p>
            <div className="hero-buttons">
              <Link to="/register" className="button button-primary button-large">
                Get started <ArrowRight size={17} />
              </Link>
              <Link to="/campus-map" className="button button-outline button-large">
                Explore campus <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className="hero-trust">
              <span><ShieldCheck size={16} /> Grounded in BMSCE PDFs</span>
              <i />
              <span><Clock3 size={16} /> Instant Sub-Second Retrieval</span>
            </div>
          </div>
          <div className="hero-visual-wrap">
            <CampusIllustration />
          </div>
        </section>

        <section className="quick-section section-shell" id="admissions">
          <div className="section-heading">
            <div>
              <span className="eyebrow">GET THERE FASTER</span>
              <h2>Quick access to what matters</h2>
              <p>Start with a topic. Find the verified information you need without the search.</p>
            </div>
            <Link to="/college-info" className="text-link">
              Explore all features <ArrowRight size={16} />
            </Link>
          </div>

          <div className="access-grid" id="facilities">
            {accessCards.map(({ icon: Icon, title, description, tag, link, id }, index) => (
              <Link to={link} className={`access-card access-card-${index + 1}`} key={title} id={id}>
                <div className="access-card-top">
                  <span className="access-icon"><Icon size={21} /></span>
                  <span className="card-arrow"><ArrowUpRight size={18} /></span>
                </div>
                <div className="access-card-content">
                  <span className="card-tag">{tag}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="assistant-strip section-shell" id="about">
          <div className="assistant-strip-icon">
            <MessageCircle size={22} />
          </div>
          <div className="assistant-strip-copy">
            <strong>Have a specific college question?</strong>
            <span>Sign in to ask the College AI Assistant and explore personalized student features.</span>
          </div>
          <Link to="/chat" className="button button-dark">
            Ask a question <ArrowRight size={16} />
          </Link>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner section-shell">
          <div className="footer-top-row">
            <Link to="/" className="brand footer-brand">
              <span className="brand-mark"><GraduationCap size={20} strokeWidth={2.2} /></span>
              <span>BMSCE <span className="brand-ai">CollegeAI</span></span>
            </Link>
            <div className="footer-links">
              <a href="#about">About</a>
              <a href="#admissions">Admissions</a>
              <a href="#facilities">Facilities</a>
              <Link to="/campus-map">Campus Map</Link>
              <a href="https://bmsce.ac.in" target="_blank" rel="noreferrer">Official Portal</a>
            </div>
          </div>
          <p className="footer-description">
            B.M.S. College of Engineering — Autonomous Institution affiliated to Visvesvaraya Technological University (VTU), Belagavi. Accredited by NAAC with A++ Grade.
          </p>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} B.M.S. College of Engineering. All rights reserved.</span>
            <span>Bull Temple Road, Basavanagudi, Bengaluru - 560019</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
