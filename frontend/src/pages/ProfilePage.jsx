import React, { useState } from "react";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { CheckCircle2, AlertCircle, ShieldCheck } from "lucide-react";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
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
        setProfileNotice({ type: "success", text: "Profile updated successfully." });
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
    if (newPassword.length < 8) {
      setPasswordNotice({ type: "error", text: "New password must be at least 8 characters." });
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
      setPasswordNotice({ type: "success", text: "Password changed successfully." });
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

  return (
    <AppLayout activePage="My Account">
      <h1>My account.</h1>

      {/* Profile Details Card */}
      <div className="card" style={{ marginBottom: "24px" }}>
        <h3 style={{ marginBottom: "16px" }}>Student Details</h3>

        {profileNotice.text && (
          <div
            className="notice"
            style={{
              color: profileNotice.type === "error" ? "var(--danger)" : "var(--teal)",
              marginBottom: "14px",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            {profileNotice.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{profileNotice.text}</span>
          </div>
        )}

        <form onSubmit={handleUpdateName}>
          <label className="field">
            <span>Name</span>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              required
            />
          </label>

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={user?.email || ""}
              disabled
              style={{ background: "var(--sage)", color: "var(--muted)", cursor: "not-allowed" }}
            />
          </label>

          <label className="field">
            <span>Role</span>
            <div style={{ padding: "8px 0" }}>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: "bold",
                  padding: "4px 10px",
                  borderRadius: "4px",
                  background: user?.role === "ADMIN" ? "var(--gold)" : "var(--sage)",
                  color: user?.role === "ADMIN" ? "var(--navy)" : "var(--teal)"
                }}
              >
                {user?.role === "ADMIN" ? "Administrator" : "Student account"}
              </span>
            </div>
          </label>

          <button
            type="submit"
            disabled={savingProfile}
            style={{ marginTop: "10px" }}
          >
            {savingProfile ? "Saving…" : "Save changes"}
          </button>
        </form>
      </div>

      {/* Change Password Card */}
      <div className="card">
        <h3 style={{ marginBottom: "16px" }}>Security & Password</h3>

        {passwordNotice.text && (
          <div
            className="notice"
            style={{
              color: passwordNotice.type === "error" ? "var(--danger)" : "var(--teal)",
              marginBottom: "14px",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            {passwordNotice.type === "error" ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{passwordNotice.text}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword}>
          <label className="field">
            <span>Current Password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              autoComplete="current-password"
            />
          </label>

          <label className="field">
            <span>New Password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
            />
          </label>

          <label className="field">
            <span>Confirm New Password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              autoComplete="new-password"
            />
          </label>

          <button
            type="submit"
            className="secondary"
            disabled={savingPassword}
            style={{ marginTop: "10px" }}
          >
            {savingPassword ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </AppLayout>
  );
}
