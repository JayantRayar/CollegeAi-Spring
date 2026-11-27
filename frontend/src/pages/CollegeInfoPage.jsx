import React, { useMemo, useState } from "react";
import AppLayout from "../components/AppLayout";
import { Link } from "react-router-dom";
import {
  GraduationCap, BookOpen, Building2, Library, Microscope,
  HeartPulse, BriefcaseBusiness, Clock, FileText, ChevronDown, ChevronUp,
  Search, ArrowRight, ShieldCheck
} from "lucide-react";

const categories = ["All", "Admissions", "Academics", "Facilities", "Student Services"];

const information = [
  {
    id: 1,
    category: "Admissions",
    title: "Admission Process & Eligibility",
    description: "Application stages, KCET, COMEDK, and management quota criteria.",
    details: [
      "Review eligibility for undergraduate B.E or postgraduate M.Tech programmes.",
      "Submit scorecards for KCET or COMEDK counseling rounds.",
      "Provide original 10th and 12th marks cards, transfer certificate, and identity proofs.",
      "Complete document verification at the central BMSCE admissions office."
    ]
  },
  {
    id: 2,
    category: "Admissions",
    title: "Cutoffs & Branch Allotment",
    description: "Previous year rank cutoffs for Computer Science, Electronics, and allied branches.",
    details: [
      "Computer Science & Engineering typically closes in top KCET ranks.",
      "Information Science, AI & ML, and Electronics follow competitive thresholds.",
      "Detailed cutoff matrix available in the AI Assistant knowledge base."
    ]
  },
  {
    id: 3,
    category: "Academics",
    title: "Undergraduate & Postgraduate Courses",
    description: "Autonomous curriculum affiliated with VTU and approved by AICTE.",
    details: [
      "14+ B.E undergraduate engineering disciplines.",
      "M.Tech, MBA, MCA, and Doctoral research centres.",
      "Choice Based Credit System (CBCS) with interdisciplinary electives.",
      "Industry-aligned capstone projects and internships."
    ]
  },
  {
    id: 4,
    category: "Academics",
    title: "Academic Calendar & Examination Rules",
    description: "CIE internal tests, semester end exams, and attendance requirements.",
    details: [
      "Minimum 85% attendance required per subject for exam eligibility.",
      "Continuous Internal Evaluation (CIE) accounts for 50% weightage.",
      "Semester End Examinations (SEE) conducted at the end of each term.",
      "Re-evaluation and makeup examination procedures via examination cell."
    ]
  },
  {
    id: 5,
    category: "Facilities",
    title: "Central Library & Digital Repository",
    description: "Extensive physical collection, IEEE Xplore access, and quiet study zones.",
    details: [
      "Over 100,000 volumes across technical and management domains.",
      "Digital library with subscribed journals and NPTEL course videos.",
      "RFID-enabled book issue and return kiosks.",
      "Air-conditioned reading hall open extended hours during examinations."
    ]
  },
  {
    id: 6,
    category: "Facilities",
    title: "Hostels & Dining Services",
    description: "On-campus student residential accommodations and mess guidelines.",
    details: [
      "Separate hostel blocks for boys and girls with 24/7 security.",
      "Nutritious vegetarian and multi-cuisine dining facilities.",
      "Wi-Fi connectivity, laundry services, and indoor recreation halls.",
      "Biometric attendance and designated campus curfew hours."
    ]
  },
  {
    id: 7,
    category: "Student Services",
    title: "Training & Placement Cell",
    description: "Campus recruitment drives, aptitude training, and corporate internships.",
    details: [
      "Over 300+ recruiters visit annually including top tech and core engineering firms.",
      "Mock interviews, coding bootcamps, and soft skill workshops.",
      "Pre-placement talks and summer internship facilitation.",
      "Active alumni mentoring network across leading global enterprises."
    ]
  },
  {
    id: 8,
    category: "Student Services",
    title: "Student Clubs & Co-curricular Activities",
    description: "Technical societies, cultural clubs, sports teams, and Utsav fest.",
    details: [
      "Annual national cultural fest: BMSCE UTSAV.",
      "Technical clubs: IEEE, ACM, Rotaract, Aerospace club, and Robotics.",
      "Indoor sports complex, gymnasium, badminton courts, and basketball ground."
    ]
  }
];

const faqs = [
  {
    q: "How are admissions conducted for B.E programs?",
    a: "Undergraduate B.E admissions are primarily conducted through Karnataka Examination Authority (KEA / KCET) and COMEDK counseling. Management quota seats are administered directly per regulatory norms."
  },
  {
    q: "What is the minimum attendance requirement?",
    a: "Students must maintain a minimum of 85% attendance in each registered theory and laboratory course to be eligible to appear for Semester End Examinations (SEE)."
  },
  {
    q: "How can I obtain hostel accommodation?",
    a: "Hostel admission forms are distributed following branch enrollment at the Hostel Office. Allocation is made based on seat availability and distance."
  },
  {
    q: "Where is the administrative office located on campus?",
    a: "The Administrative Office and Principal's Secretariat are located on the ground and first floors of the Main Academic Block near Gate 1."
  }
];

export default function CollegeInfoPage() {
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [openFaq, setOpenFaq] = useState(null);

  const filtered = useMemo(() => {
    return information.filter((item) => {
      const matchCat = activeCategory === "All" || item.category === activeCategory;
      const matchSearch =
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.description.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [activeCategory, search]);

  return (
    <AppLayout activePage="College Guide">
      <div className="eyebrow">COLLEGE GUIDE</div>
      <h1>College information.</h1>
      <p style={{ color: "var(--muted)", marginTop: "-12px", marginBottom: "24px" }}>
        Official guidelines, academics, admissions, and student amenities at BMSCE.
      </p>

      {/* Filter and Search Bar */}
      <div className="card" style={{ marginBottom: "24px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px" }}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={activeCategory === c ? "" : "secondary"}
              onClick={() => setActiveCategory(c)}
              style={{ padding: "8px 16px", borderRadius: "20px", fontSize: "13px" }}
            >
              {c}
            </button>
          ))}
        </div>

        <div style={{ position: "relative" }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guidelines, courses, hostels, rules..."
            aria-label="Search college information"
          />
        </div>
      </div>

      {/* Information Cards Grid */}
      <div className="grid" style={{ marginBottom: "28px" }}>
        {filtered.map((item) => {
          const isExpanded = expandedId === item.id;
          return (
            <article key={item.id} className="card">
              <span className="symbol">
                {item.category === "Admissions" ? "🎓" :
                 item.category === "Academics" ? "📖" :
                 item.category === "Facilities" ? "🏛️" : "🤝"}
              </span>
              <span className="eyebrow">{item.category}</span>
              <h3 style={{ marginTop: "6px" }}>{item.title}</h3>
              <p>{item.description}</p>

              {isExpanded && (
                <ul style={{ margin: "14px 0", paddingLeft: "18px", color: "var(--navy)", fontSize: "14px", lineHeight: "1.6" }}>
                  {item.details.map((d, i) => (
                    <li key={i} style={{ margin: "4px 0" }}>{d}</li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                className="secondary"
                onClick={() => setExpandedId(isExpanded ? null : item.id)}
                style={{ width: "100%", marginTop: "10px" }}
              >
                {isExpanded ? "Show less ↑" : "Read details ↓"}
              </button>
            </article>
          );
        })}
      </div>

      {/* Frequently Asked Questions */}
      <div className="card" style={{ marginBottom: "24px" }}>
        <h3 style={{ marginBottom: "14px" }}>Frequently Asked Questions</h3>
        {faqs.map((f, i) => {
          const isOpen = openFaq === i;
          return (
            <div key={i} className="line" style={{ flexDirection: "column", alignItems: "stretch", cursor: "pointer" }} onClick={() => setOpenFaq(isOpen ? null : i)}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>{f.q}</strong>
                <span className="muted">{isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
              </div>
              {isOpen && (
                <p style={{ margin: "8px 0 0", color: "var(--muted)", fontSize: "14px", lineHeight: "1.6" }}>
                  {f.a}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Grounded Assistance Line */}
      <div className="strip" style={{ borderRadius: "8px" }}>
        <div>
          <strong>Have specific questions not covered here?</strong>
          <br />
          <small>Ask the AI Assistant for verified answers grounded in official college PDFs.</small>
        </div>
        <Link to="/chat">
          <button type="button">Ask AI Assistant →</button>
        </Link>
      </div>
    </AppLayout>
  );
}
