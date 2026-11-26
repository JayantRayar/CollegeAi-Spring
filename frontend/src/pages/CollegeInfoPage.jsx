import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  GraduationCap,
  BookOpen,
  Building2,
  Users,
  Library,
  Microscope,
  Wifi,
  Utensils,
  Bus,
  HeartPulse,
  BriefcaseBusiness,
  ChevronDown,
  ArrowUpRight,
  Clock,
  MapPin,
  Phone,
  Mail,
  FileText,
  X,
  Home,
} from "lucide-react";
import "./CollegeInfoPage.css";

const categories = [
  "All",
  "Overview",
  "Admissions",
  "Academics",
  "Facilities",
  "Student Services",
];

const information = [
  {
    id: 1,
    category: "Admissions",
    title: "Admission Process",
    description:
      "Learn about application steps, required documents and admission procedures.",
    icon: GraduationCap,
    color: "blue",
    details: [
      "Review the eligibility requirements for your chosen programme.",
      "Complete the college application form.",
      "Submit the required academic and identity documents.",
      "Follow the admission notification for the next steps.",
    ],
  },
  {
    id: 2,
    category: "Admissions",
    title: "Eligibility Criteria",
    description:
      "Understand the academic qualifications required for admission.",
    icon: FileText,
    color: "purple",
    details: [
      "Eligibility requirements vary by programme.",
      "Applicants should have the required qualifying examination certificates.",
      "Some programmes may have additional selection requirements.",
      "Check the official admission notification for current criteria.",
    ],
  },
  {
    id: 3,
    category: "Academics",
    title: "Courses and Programmes",
    description:
      "Explore undergraduate, postgraduate and other academic programmes.",
    icon: BookOpen,
    color: "green",
    details: [
      "Undergraduate programmes",
      "Postgraduate programmes",
      "Professional and skill-development programmes",
      "Programme duration and curriculum details",
    ],
  },
  {
    id: 4,
    category: "Academics",
    title: "Academic Calendar",
    description:
      "Find information about semesters, examinations and academic activities.",
    icon: Clock,
    color: "orange",
    details: [
      "Semester commencement and completion dates",
      "Internal assessment schedules",
      "Examination periods",
      "Holidays and academic events",
    ],
  },
  {
    id: 5,
    category: "Facilities",
    title: "Library",
    description:
      "Information about library resources, reading spaces and study facilities.",
    icon: Library,
    color: "blue",
    details: [
      "Books and reference materials",
      "Reading and study areas",
      "Digital learning resources",
      "Library membership and borrowing rules",
    ],
  },
  {
    id: 6,
    category: "Facilities",
    title: "Laboratories",
    description:
      "Explore practical learning spaces and laboratory facilities.",
    icon: Microscope,
    color: "purple",
    details: [
      "Department-specific laboratories",
      "Practical learning facilities",
      "Equipment and computer resources",
      "Laboratory usage guidelines",
    ],
  },
  {
    id: 7,
    category: "Facilities",
    title: "Campus Facilities",
    description:
      "Discover food, transport, internet and other campus facilities.",
    icon: Building2,
    color: "green",
    details: [
      "Canteen and food services",
      "Campus Wi-Fi facilities",
      "Transportation information",
      "Common areas and student spaces",
    ],
  },
  {
    id: 8,
    category: "Student Services",
    title: "Student Support",
    description:
      "Find information about student guidance and support services.",
    icon: HeartPulse,
    color: "orange",
    details: [
      "Student counselling and guidance",
      "Academic support",
      "Student welfare services",
      "Support and grievance procedures",
    ],
  },
  {
    id: 9,
    category: "Student Services",
    title: "Placements and Careers",
    description:
      "Learn about career guidance, placement support and training.",
    icon: BriefcaseBusiness,
    color: "blue",
    details: [
      "Career guidance and counselling",
      "Placement preparation activities",
      "Interview and aptitude training",
      "Internship and career opportunities",
    ],
  },
];

const faqs = [
  {
    question: "How can I apply for admission?",
    answer:
      "Visit the Admissions section for an overview of the application process. Refer to the official college admission notification for current dates and instructions.",
  },
  {
    question: "Where can I find course information?",
    answer:
      "You can explore the Academics section on this page for programme and academic calendar information.",
  },
  {
    question: "Does the college provide hostel facilities?",
    answer:
      "Hostel availability, eligibility and application procedures should be confirmed with the college administration.",
  },
  {
    question: "Where can I find the academic calendar?",
    answer:
      "Open the Academic Calendar card in the Academics section. The latest official calendar should be confirmed with the academic office.",
  },
  {
    question: "How can I get placement assistance?",
    answer:
      "Contact the college placement or career guidance office for current placement activities and eligibility information.",
  },
];

const quickFacts = [
  { icon: BookOpen, label: "Academic Programmes", value: "View courses" },
  { icon: Building2, label: "Campus Facilities", value: "Explore facilities" },
  { icon: Users, label: "Student Services", value: "Get support" },
];

export default function CollegeInfoPage() {
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedInfo, setSelectedInfo] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);

  const filteredInformation = useMemo(() => {
    return information.filter((item) => {
      const matchesCategory =
        activeCategory === "All" || item.category === activeCategory;

      const searchText =
        `${item.title} ${item.description} ${item.category}`.toLowerCase();

      return matchesCategory && searchText.includes(searchTerm.toLowerCase());
    });
  }, [activeCategory, searchTerm]);

  function selectCategory(category) {
    setActiveCategory(category);
    document
      .getElementById("college-information-list")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <main className="college-info-page">
      <div className="college-info-container">
        <div className="college-info-top-navigation">
          <div className="college-info-breadcrumb">
            Workspace <span>/</span> College Information
          </div>

          <div className="college-info-navigation-buttons">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="college-info-back-button"
            >
              ← Back
            </button>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="college-info-home-button"
            >
              <Home size={16} />
              Home
            </button>
          </div>
        </div>
        <section className="college-info-heading">
          <div>
            <span className="college-info-eyebrow">YOUR COLLEGE GUIDE</span>
            <h1>College Information</h1>
            <p>
              Everything you need to know about college life, academics,
              admissions and student services.
            </p>
          </div>
          <div className="college-info-heading-icon">
            <GraduationCap size={35} />
          </div>
        </section>

        <section className="college-info-hero">
          <div className="college-info-hero-content">
            <span className="college-info-hero-label">
              <GraduationCap size={16} /> YOUR COLLEGE COMPANION
            </span>
            <h2>
              Discover more.
              <br />
              <span>Learn with confidence.</span>
            </h2>
            <p>
              Explore useful information about admissions, academics,
              facilities and everything that supports your student journey.
            </p>

            <div className="college-info-hero-actions">
              <button
                type="button"
                onClick={() => selectCategory("Admissions")}
              >
                Explore Admissions <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className="college-info-hero-secondary"
                onClick={() => selectCategory("Academics")}
              >
                View Academics
              </button>
            </div>
          </div>

          <div className="college-info-hero-art">
            <div className="college-info-art-circle">
              <GraduationCap size={76} strokeWidth={1.4} />
            </div>
            <div className="college-info-floating-card floating-card-one">
              <BookOpen size={20} />
              <span>
                <strong>Academic resources</strong>
                <small>Explore programmes</small>
              </span>
            </div>
            <div className="college-info-floating-card floating-card-two">
              <MapPin size={20} />
              <span>
                <strong>Campus facilities</strong>
                <small>Find useful services</small>
              </span>
            </div>
          </div>
        </section>

        <section className="college-info-quick-grid">
          {quickFacts.map((fact) => {
            const Icon = fact.icon;
            const targetCategory =
              fact.label === "Academic Programmes"
                ? "Academics"
                : fact.label === "Campus Facilities"
                  ? "Facilities"
                  : "Student Services";

            return (
              <button
                type="button"
                className="college-info-quick-card"
                key={fact.label}
                onClick={() => selectCategory(targetCategory)}
              >
                <span className="college-info-quick-icon">
                  <Icon size={21} />
                </span>
                <span className="college-info-quick-text">
                  <strong>{fact.label}</strong>
                  <small>{fact.value}</small>
                </span>
                <ArrowUpRight size={17} className="college-info-quick-arrow" />
              </button>
            );
          })}
        </section>

        <section className="college-info-content-section" id="college-information-list">
          <div className="college-info-section-heading">
            <div>
              <span className="college-info-eyebrow">EXPLORE YOUR COLLEGE</span>
              <h2>Information directory</h2>
              <p>Find the information you're looking for.</p>
            </div>
            <span className="college-info-result-count">
              {filteredInformation.length} topics
            </span>
          </div>

          <div className="college-info-controls">
            <div className="college-info-search">
              <Search size={18} />
              <input
                type="search"
                placeholder="Search college information..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchTerm("")}
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <div className="college-info-filters">
              {categories.map((category) => (
                <button
                  type="button"
                  key={category}
                  className={activeCategory === category ? "active" : ""}
                  onClick={() => setActiveCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          <div className="college-info-card-grid">
            {filteredInformation.map((item) => {
              const Icon = item.icon;

              return (
                <article className="college-info-card" key={item.id}>
                  <div className="college-info-card-top">
                    <span className={`college-info-card-icon ${item.color}`}>
                      <Icon size={22} />
                    </span>
                    <span className="college-info-card-category">
                      {item.category}
                    </span>
                  </div>

                  <h3>{item.title}</h3>
                  <p>{item.description}</p>

                  <button
                    type="button"
                    className="college-info-card-link"
                    onClick={() => setSelectedInfo(item)}
                  >
                    Read information <ArrowUpRight size={16} />
                  </button>
                </article>
              );
            })}
          </div>

          {filteredInformation.length === 0 && (
            <div className="college-info-empty">
              <Search size={28} />
              <h3>No information found</h3>
              <p>Try a different search term or category.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setActiveCategory("All");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </section>

        <section className="college-info-faq-section">
          <div className="college-info-section-heading">
            <div>
              <span className="college-info-eyebrow">NEED SOME HELP?</span>
              <h2>Frequently asked questions</h2>
              <p>Quick answers to common college-related questions.</p>
            </div>
          </div>

          <div className="college-info-faq-list">
            {faqs.map((faq, index) => {
              const isOpen = openFaq === index;

              return (
                <div
                  className={`college-info-faq ${isOpen ? "open" : ""}`}
                  key={faq.question}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : index)}
                  >
                    <span>{faq.question}</span>
                    <ChevronDown size={19} />
                  </button>

                  {isOpen && <p>{faq.answer}</p>}
                </div>
              );
            })}
          </div>
        </section>

        <section className="college-info-contact">
          <div className="college-info-contact-icon">
            <Users size={25} />
          </div>
          <div>
            <h2>Need more information?</h2>
            <p>
              Contact the appropriate college office for verified details
              about admissions, academics and student services.
            </p>
          </div>
          <div className="college-info-contact-details">
            <span><Phone size={15} /> College office</span>
            <span><Mail size={15} /> Official email</span>
          </div>
        </section>

        <p className="college-info-disclaimer">
          Note: This page currently contains sample information for frontend
          development. Replace it with verified college details before
          publishing.
        </p>
      </div>

      {selectedInfo && (
        <div
          className="college-info-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedInfo(null);
            }
          }}
        >
          <div
            className="college-info-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="college-info-modal-title"
          >
            <div className="college-info-modal-header">
              <div>
                <span>{selectedInfo.category}</span>
                <h2 id="college-info-modal-title">{selectedInfo.title}</h2>
              </div>
              <button
                type="button"
                aria-label="Close information"
                onClick={() => setSelectedInfo(null)}
              >
                <X size={20} />
              </button>
            </div>

            <p className="college-info-modal-description">
              {selectedInfo.description}
            </p>

            <h3>Information</h3>
            <ul>
              {selectedInfo.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>

            <div className="college-info-modal-note">
              Please confirm current requirements and dates with the
              appropriate college office.
            </div>

            <button
              type="button"
              className="college-info-modal-close"
              onClick={() => setSelectedInfo(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
}