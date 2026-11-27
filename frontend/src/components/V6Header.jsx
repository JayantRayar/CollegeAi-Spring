import React from "react";
import { Link, useNavigate } from "react-router-dom";
import Marquee from "./Marquee";
import { useAuth } from "../context/AuthContext";

export default function V6Header({ isLanding = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="v6-header">
      <Link to="/" className="brand" aria-label="BMSCE Home">
        <img
          src="/bmsce_logo.jpg"
          alt="BMSCE Logo"
          className="brand-logo"
        />
        <span>
          BMSCE AI<br />
          <small className="muted">Campus companion</small>
        </span>
      </Link>

      <Marquee />

      <nav className="v6-nav">
        {isLanding ? (
          <>
            <a href="#services">Services</a>
            <a href="#about">About</a>
            {user ? (
              <Link to="/dashboard" className="button gold" style={{ textDecoration: "none" }}>
                Explore portal
              </Link>
            ) : (
              <>
                <Link to="/login" className="secondary" style={{ padding: "8px 16px", borderRadius: "6px", textDecoration: "none" }}>
                  Sign in
                </Link>
                <Link to="/dashboard" className="button" style={{ padding: "8px 16px", borderRadius: "6px", textDecoration: "none" }}>
                  Explore portal
                </Link>
              </>
            )}
          </>
        ) : (
          <>
            <Link to="/" className="secondary" style={{ padding: "8px 14px", borderRadius: "6px", textDecoration: "none" }}>
              Home
            </Link>
            {user?.role === "ADMIN" && (
              <button
                type="button"
                className="secondary"
                style={{ padding: "8px 14px" }}
                onClick={() => {
                  if (window.location.pathname.startsWith("/admin")) {
                    navigate("/dashboard");
                  } else {
                    navigate("/admin");
                  }
                }}
              >
                {window.location.pathname.startsWith("/admin") ? "Student view" : "Admin console"}
              </button>
            )}
            <small style={{ fontWeight: 600, color: "var(--teal)" }}>
              {user?.name || "Student"}
            </small>
            <button
              type="button"
              className="button-danger"
              style={{ padding: "7px 12px", fontSize: "12.5px" }}
              onClick={handleLogout}
              title="Sign out of account"
            >
              Sign out
            </button>
          </>
        )}
      </nav>
    </header>
  );
}
