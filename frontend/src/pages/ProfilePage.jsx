import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap, LayoutDashboard, MessageCircle, MapPinned, BookOpen,
  User, Lock, ShieldCheck, CheckCircle2, AlertCircle, ArrowLeft, Save,
  Menu, X, LogOut, CircleHelp, ArrowUpRight, Loader2
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileNotice, setProfileNotice] = useState({ type: "", text: "" });
  const [passwordNotice, setPasswordNotice] = useState({ type: "", text: "" });

  const handleUpdateName = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setProfileNotice({ type: "error", text: "Name cannot be empty." });
      return;
    }
    setSavingProfile(true);
    setProfileNotice({ type: "", text: "" });
    try {
      const res = await api.put("/api/user/profile", { name: name.trim() });
      if (res.data) {
        setUser(res.data);
        localStorage.setItem("user", JSON.stringify(res.data));
        setProfileNotice({ type: "success", text: "Profile name updated successfully!" });
      }
    } catch (err) {
      setProfileNotice({
        type: "error",
        text: err.response?.data?.message || "Failed to update profile."
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordNotice({ type: "", text: "" });

    if (!currentPassword) {
      setPasswordNotice({ type: "error", text: "Current password is required." });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordNotice({ type: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({ type: "error", text: "New passwords do not match." });
      return;
    }

    setSavingPassword(true);
    try {
      await api.put("/api/user/password", {
        currentPassword,
        newPassword
      });
      setPasswordNotice({ type: "success", text: "Password changed successfully!" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordNotice({
        type: "error",
        text: err.response?.data?.message || "Failed to change password. Verify your current password."
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const userInitials = user?.name ? user.name.slice(0, 2).toUpperCase() : "ST";

  const renderSidebar = (onClose) => (
    <aside className="dash-sidebar">
      <div className="dash-sidebar-brand">
        <Link to="/" className="dash-brand">
          <span className="brand-mark"><GraduationCap size={20}/></span>
          <span>BMSCE <span className="brand-ai">CollegeAI</span></span>
        </Link>
      </div>
      <div className="dash-side-label">WORKSPACE</div>
      <nav className="dash-side-nav">
        <Link to="/dashboard" onClick={onClose} className="dash-side-link"><LayoutDashboard size={18}/><span>Dashboard</span></Link>
        <Link to="/chat" onClick={onClose} className="dash-side-link"><MessageCircle size={18}/><span>AI Enquiry</span><span className="side-new">AI</span></Link>
        <Link to="/campus-map" onClick={onClose} className="dash-side-link"><MapPinned size={18}/><span>Campus Map</span></Link>
        <Link to="/college-info" onClick={onClose} className="dash-side-link"><BookOpen size={18}/><span>College Info</span></Link>
        <Link to="/profile" onClick={onClose} className="dash-side-link active"><User size={18}/><span>Profile & Settings</span></Link>
        {user?.role === "ADMIN" && (
          <Link to="/admin" onClick={onClose} className="dash-side-link"><ShieldCheck size={18}/><span>Admin Console</span></Link>
        )}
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

  return (
    <div className="dash-layout">
      {renderSidebar()}

      {menuOpen && (
        <div className="dash-mobile-overlay" onClick={() => setMenuOpen(false)}>
          <div className="dash-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="dash-drawer-head">
              <Link to="/" className="dash-brand">
                <span className="brand-mark"><GraduationCap size={20}/></span>
                <span>BMSCE <span className="brand-ai">CollegeAI</span></span>
              </Link>
              <button onClick={() => setMenuOpen(false)} aria-label="Close navigation">
                <X size={20} />
              </button>
            </div>
            {renderSidebar(() => setMenuOpen(false))}
          </div>
        </div>
      )}

      <main className="dash-main">
        <header className="dash-topbar">
          <button className="dash-mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation">
            <Menu size={21} />
          </button>
          <div className="dash-breadcrumb">
            <Link to="/dashboard" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#64748b", textDecoration: "none" }}>
              <ArrowLeft size={16}/> Dashboard
            </Link>
            <b>/</b>
            <strong>Profile & Settings</strong>
          </div>
          <div className="dash-top-actions">
            <div className="dash-top-profile">
              <span className="dash-avatar">{userInitials}</span>
              <span><strong>{user?.name || "Student"}</strong><small>{user?.role || "STUDENT"}</small></span>
            </div>
          </div>
        </header>

        <div className="dash-content" style={{ maxWidth: 860, margin: "0 auto", padding: "28px 24px" }}>
          <div style={{ marginBottom: "28px" }}>
            <span className="dash-eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={14}/> ACCOUNT SETTINGS
            </span>
            <h1 style={{ fontSize: "28px", fontWeight: 700, margin: "6px 0 4px", color: "#002147", fontFamily: "var(--font-sans-bold)" }}>Profile & Security</h1>
            <p style={{ color: "#64748b", fontSize: "14px", margin: 0 }}>Manage your personal details, verify credentials and update password.</p>
          </div>

          <div style={{ display: "grid", gap: "24px" }}>
            {/* Personal Details */}
            <section className="dash-panel" style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "24px 28px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "20px" }}>
                <span style={{ padding: "10px", borderRadius: "10px", background: "#edf2f7", color: "#002147" }}>
                  <User size={22}/>
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#002147", fontFamily: "var(--font-sans-bold)" }}>Personal Information</h3>
                  <small style={{ color: "#64748b", fontSize: "13px" }}>Update your full display name</small>
                </div>
              </div>

              {profileNotice.text && (
                <div style={{
                  padding: "10px 14px",
                  borderRadius: "8px",
                  marginBottom: "16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: "13.5px",
                  fontWeight: 600,
                  background: profileNotice.type === "success" ? "#ecfdf5" : "#fef2f2",
                  color: profileNotice.type === "success" ? "#065f46" : "#b91c1c",
                  border: `1px solid ${profileNotice.type === "success" ? "#a7f3d0" : "#fecaca"}`
                }}>
                  {profileNotice.type === "success" ? <CheckCircle2 size={16}/> : <AlertCircle size={16}/>}
                  {profileNotice.text}
                </div>
              )}

              <form onSubmit={handleUpdateName} style={{ display: "grid", gap: "16px" }}>
                <label style={{ display: "grid", gap: 6 }}>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>Full Name</span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    style={{
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#0f172a",
                      fontSize: "14px",
                      outline: "none"
                    }}
                  />
                </label>

                <label style={{ display: "grid", gap: 6 }}>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>Email Address</span>
                  <input
                    type="email"
                    value={user?.email || ""}
                    disabled
                    style={{
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #e2e8f0",
                      background: "#f1f5f9",
                      color: "#64748b",
                      fontSize: "14px",
                      cursor: "not-allowed"
                    }}
                  />
                  <small style={{ color: "#94a3b8", fontSize: "12px" }}>Institutional email address is managed by college administration.</small>
                </label>

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="button button-primary"
                    style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                  >
                    {savingProfile ? <Loader2 size={16} className="animate-spin"/> : <Save size={16}/>}
                    {savingProfile ? "Saving..." : "Update Name"}
                  </button>
                </div>
              </form>
            </section>

            {/* Change Password */}
            <section className="dash-panel" style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: "14px", padding: "24px 28px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "20px" }}>
                <span style={{ padding: "10px", borderRadius: "10px", background: "#f5f3ff", color: "#6d28d9" }}>
                  <Lock size={22}/>
                </span>
                <div>
                  <h3 style={{ margin: 0, fontSize: "17px", fontWeight: 700, color: "#002147", fontFamily: "var(--font-sans-bold)" }}>Security & Password</h3>
                  <small style={{ color: "#64748b", fontSize: "13px" }}>Update your secret authentication credentials</small>
                </div>
              </div>

              {passwordNotice.text && (
                <div style={{
                  padding: "10px 14px",
                  borderRadius: "8px",
                  marginBottom: "16px",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: "13.5px",
                  fontWeight: 600,
                  background: passwordNotice.type === "success" ? "#ecfdf5" : "#fef2f2",
                  color: passwordNotice.type === "success" ? "#065f46" : "#b91c1c",
                  border: `1px solid ${passwordNotice.type === "success" ? "#a7f3d0" : "#fecaca"}`
                }}>
                  {passwordNotice.type === "success" ? <CheckCircle2 size={16}/> : <AlertCircle size={16}/>}
                  {passwordNotice.text}
                </div>
              )}

              <form onSubmit={handleChangePassword} style={{ display: "grid", gap: "16px" }}>
                <label style={{ display: "grid", gap: 6 }}>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>Current Password</span>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    style={{
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#0f172a",
                      fontSize: "14px",
                      outline: "none"
                    }}
                  />
                </label>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <label style={{ display: "grid", gap: 6 }}>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>New Password</span>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      style={{
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        background: "#f8fafc",
                        color: "#0f172a",
                        fontSize: "14px",
                        outline: "none"
                      }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: 6 }}>
                    <span style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a" }}>Confirm New Password</span>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      style={{
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        background: "#f8fafc",
                        color: "#0f172a",
                        fontSize: "14px",
                        outline: "none"
                      }}
                    />
                  </label>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="button button-primary"
                    style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                  >
                    {savingPassword ? <Loader2 size={16} className="animate-spin"/> : <Lock size={16}/>}
                    {savingPassword ? "Updating..." : "Change Password"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
