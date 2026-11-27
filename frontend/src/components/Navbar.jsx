import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X, GraduationCap, ArrowUpRight, LayoutDashboard, User } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

const links = [
  { label: "About", href: "/#about" },
  { label: "Admissions", href: "/#admissions" },
  { label: "Facilities", href: "/#facilities" },
  { label: "Campus Map", href: "/campus-map" },
  { label: "College Guide", href: "/college-info" }
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();

  return (
    <header className="site-header">
      <div className="nav-shell">
        <Link to="/" className="brand" aria-label="CollegeAI home">
          <img
            src="/bmsce_logo.jpg"
            alt="BMSCE Logo"
            className="brand-logo"
          />
          <span>BMSCE <span className="brand-ai">CollegeAI</span></span>
        </Link>

        <nav className={`desktop-nav ${menuOpen ? "mobile-open" : ""}`}>
          {links.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <div className="mobile-nav-actions">
            {user ? (
              <Link className="button button-primary" to="/dashboard">
                <LayoutDashboard size={15} /> Dashboard
              </Link>
            ) : (
              <>
                <Link className="button button-quiet" to="/login">Log in</Link>
                <Link className="button button-primary" to="/register">
                  Get started <ArrowUpRight size={16} />
                </Link>
              </>
            )}
          </div>
        </nav>

        <div className="nav-actions">
          {user ? (
            <Link className="button button-primary nav-cta" to="/dashboard">
              <LayoutDashboard size={15} /> Dashboard
            </Link>
          ) : (
            <>
              <Link className="nav-login" to="/login">Log in</Link>
              <Link className="button button-primary nav-cta" to="/register">
                Get started <ArrowUpRight size={16} />
              </Link>
            </>
          )}
        </div>

        <button
          className="menu-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  );
}
