import React from "react";
import { Link, useLocation } from "react-router-dom";
import V6Header from "./V6Header";
import { useAuth } from "../context/AuthContext";
import {
  Compass, MessageCircle, Mic, LayoutDashboard,
  BookOpen, User, ShieldCheck, FileText, MapPin, Users
} from "lucide-react";

export default function AppLayout({ children, activePage = "" }) {
  const { user, backendWaking } = useAuth();
  const location = useLocation();
  const isAdminPath = location.pathname.startsWith("/admin");
  const isChatPage = (activePage || "").toLowerCase() === "ai assistant";

  const studentLinks = [
    { label: "Overview", path: "/dashboard", icon: LayoutDashboard },
    { label: "AI Assistant", path: "/chat", icon: MessageCircle },
    { label: "Voice Assistant", path: "/voice-assistant", icon: Mic },
    { label: "Campus Explorer", path: "/campus-map", icon: Compass },
    { label: "College Guide", path: "/college-info", icon: BookOpen },
    { label: "My Account", path: "/profile", icon: User },
  ];

  if (user?.role === "ADMIN") {
    studentLinks.push({ label: "Admin Console", path: "/admin", icon: ShieldCheck });
  }

  const adminLinks = [
    { label: "Overview", path: "/admin", icon: ShieldCheck },
    { label: "Knowledge Base", path: "/admin?tab=documents", icon: FileText },
    { label: "Campus Management", path: "/admin?tab=campus", icon: MapPin },
    { label: "User Management", path: "/admin?tab=users", icon: Users },
    { label: "Student Portal", path: "/dashboard", icon: LayoutDashboard },
    { label: "My Account", path: "/profile", icon: User },
  ];

  const currentLinks = isAdminPath ? adminLinks : studentLinks;

  const isActive = (item) => {
    if (activePage) {
      return activePage.toLowerCase() === item.label.toLowerCase();
    }
    if (item.path.includes("?")) {
      const [path, query] = item.path.split("?");
      return location.pathname === path && location.search.includes(query);
    }
    return location.pathname === item.path && (!location.search || location.search === "");
  };

  if (isChatPage) {
    return (
      <div style={{ height: "100vh", maxHeight: "100vh", overflow: "hidden", display: "flex", flexDirection: "column", background: "var(--ivory)" }}>
        <V6Header />
        {backendWaking && (
          <div style={{ background: "#fef3c7", color: "#92400e", padding: "6px 16px", fontSize: "12px", textAlign: "center", borderBottom: "1px solid #fde68a" }}>
            Waking up server after inactivity — your request will complete shortly…
          </div>
        )}

        <div className="shell" style={{ flex: 1, minHeight: 0, height: "calc(100vh - 76px)", overflow: "hidden" }}>
          <aside className="side" style={{ height: "100%", overflowY: "auto" }}>
            <small>{isAdminPath ? "ADMIN WORKSPACE" : "STUDENT WORKSPACE"}</small>
            {currentLinks.map((item) => (
              <Link
                key={item.label}
                to={item.path}
                className={isActive(item) ? "active" : ""}
              >
                <item.icon size={16} strokeWidth={2} />
                <span>{item.label}</span>
              </Link>
            ))}
          </aside>

          <main className="v6-main" style={{ height: "100%", minHeight: 0, padding: "16px 24px", display: "flex", flexDirection: "column", overflow: "hidden", maxWidth: "1200px" }}>
            {children}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--ivory)" }}>
      <V6Header />
      {backendWaking && (
        <div style={{ background: "#fef3c7", color: "#92400e", padding: "6px 16px", fontSize: "12px", textAlign: "center", borderBottom: "1px solid #fde68a" }}>
          Waking up server after inactivity — your request will complete shortly…
        </div>
      )}

      <div className="shell">
        <aside className="side">
          <small>{isAdminPath ? "ADMIN WORKSPACE" : "STUDENT WORKSPACE"}</small>
          {currentLinks.map((item) => (
            <Link
              key={item.label}
              to={item.path}
              className={isActive(item) ? "active" : ""}
            >
              <item.icon size={16} strokeWidth={2} />
              <span>{item.label}</span>
            </Link>
          ))}
        </aside>

        <main className="v6-main">
          {children}
        </main>
      </div>

      <footer className="v6-footer">
        <span>BMSCE AI • Campus companion portal</span>
        <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
          <a href="https://bmsce.ac.in" target="_blank" rel="noreferrer" style={{ color: "white" }}>
            Official Portal ↗
          </a>
          <small style={{ color: "#a5b4ac" }}>Grounded in official college documents</small>
        </div>
      </footer>
    </div>
  );
}
