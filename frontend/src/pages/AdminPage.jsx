import React, { useMemo, useRef, useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import api, { VOICE_API_BASE_URL } from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  FileText, Upload, RefreshCw, Trash2, Play, CheckCircle2,
  Clock3, AlertCircle, ShieldCheck, Users, MapPin, BarChart3,
  Mic, Plus, ArrowRight, Shield, UserX
} from "lucide-react";

export default function AdminPage() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const queryParams = new URLSearchParams(location.search);
  const tabFromQuery = queryParams.get("tab") || "overview";
  const [activeTab, setActiveTab] = useState(tabFromQuery);

  useEffect(() => {
    const t = queryParams.get("tab") || "overview";
    setActiveTab(t);
  }, [location.search]);

  // Documents state
  const [docs, setDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Campus Locations state
  const [locations, setLocations] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const [newLocName, setNewLocName] = useState("");
  const [newLocCategory, setNewLocCategory] = useState("Academics");
  const [newLocBuilding, setNewLocBuilding] = useState("");
  const [newLocFloor, setNewLocFloor] = useState(0);
  const [newLocDesc, setNewLocDesc] = useState("");
  const [creatingLocation, setCreatingLocation] = useState(false);

  // Users state
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Analytics state
  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Voice Health
  const [voiceHealth, setVoiceHealth] = useState(null);
  const [checkingVoice, setCheckingVoice] = useState(false);

  // Notice banner
  const [notice, setNotice] = useState("");
  const notify = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 4000);
  };

  // Document Operations
  const fetchDocs = async () => {
    try {
      setLoadingDocs(true);
      const res = await api.get("/api/admin/documents");
      if (Array.isArray(res.data)) {
        setDocs(res.data);
      }
    } catch {
      notify("Failed to retrieve documents.");
    } finally {
      setLoadingDocs(false);
    }
  };

  const uploadFiles = async (fileList) => {
    const files = [...(fileList || [])];
    const pdfs = files.filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
    );
    if (!files.length) return;
    if (pdfs.length !== files.length) notify("Only PDF files are supported.");
    if (!pdfs.length) return;

    setUploading(true);
    let successCount = 0;
    for (const file of pdfs) {
      const formData = new FormData();
      formData.append("file", file);
      try {
        await api.post("/api/admin/documents/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" }
        });
        successCount++;
      } catch {
        notify(`Failed to upload ${file.name}`);
      }
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (successCount > 0) {
      notify(`${successCount} document(s) uploaded successfully.`);
      fetchDocs();
    }
  };

  const processJob = async (docId) => {
    try {
      await api.post(`/api/admin/documents/${docId}/process`);
      notify("Document processing enqueued in background.");
      setDocs((prev) =>
        prev.map((d) =>
          d.documentId === docId || d.id === docId ? { ...d, status: "PROCESSING" } : d
        )
      );
    } catch (err) {
      notify(err.response?.data?.message || "Failed to trigger processing job.");
    }
  };

  const deleteDoc = async (d) => {
    const docId = d.documentId || d.id;
    const docName = d.documentName || d.originalFilename || d.name || "this document";
    if (!window.confirm(`Are you sure you want to permanently delete "${docName}"?`)) return;
    try {
      await api.delete(`/api/admin/documents/${docId}`);
      notify("Document deleted permanently.");
      fetchDocs();
    } catch (err) {
      notify(err.response?.data?.message || "Failed to delete document.");
    }
  };

  // Campus Operations
  const fetchCampusLocations = async () => {
    try {
      setLoadingLocations(true);
      const res = await api.get("/api/admin/campus-locations");
      if (Array.isArray(res.data)) {
        setLocations(res.data);
      }
    } catch {
      notify("Failed to retrieve campus locations.");
    } finally {
      setLoadingLocations(false);
    }
  };

  const handleCreateLocation = async (e) => {
    e.preventDefault();
    if (!newLocName.trim()) {
      notify("Location name is required.");
      return;
    }
    setCreatingLocation(true);
    try {
      await api.post("/api/admin/campus-locations", {
        name: newLocName.trim(),
        category: newLocCategory,
        building: newLocBuilding.trim() || "Main Campus",
        floor: Number(newLocFloor),
        description: newLocDesc.trim()
      });
      notify("Campus location created successfully.");
      setNewLocName("");
      setNewLocBuilding("");
      setNewLocDesc("");
      fetchCampusLocations();
    } catch (err) {
      notify(err.response?.data?.message || "Failed to create campus location.");
    } finally {
      setCreatingLocation(false);
    }
  };

  const handleDeleteLocation = async (id, name) => {
    if (!window.confirm(`Delete campus location "${name}"?`)) return;
    try {
      await api.delete(`/api/admin/campus-locations/${id}`);
      notify("Campus location deleted.");
      fetchCampusLocations();
    } catch {
      notify("Failed to delete campus location.");
    }
  };

  // User Operations
  const fetchUsers = async () => {
    try {
      setLoadingUsers(true);
      const res = await api.get("/api/admin/users");
      if (Array.isArray(res.data)) {
        setUsersList(res.data);
      }
    } catch {
      notify("Failed to retrieve registered users.");
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleToggleRole = async (targetUser) => {
    const newRole = targetUser.role === "ADMIN" ? "USER" : "ADMIN";
    if (!window.confirm(`Change ${targetUser.email}'s role to ${newRole}?`)) return;
    try {
      await api.put(`/api/admin/users/${targetUser.id}/role`, { role: newRole });
      notify(`Role updated to ${newRole}.`);
      fetchUsers();
    } catch (err) {
      notify(err.response?.data?.message || "Failed to update role.");
    }
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`Delete user account "${targetUser.email}" permanently?`)) return;
    try {
      await api.delete(`/api/admin/users/${targetUser.id}`);
      notify("User account deleted.");
      fetchUsers();
    } catch (err) {
      notify(err.response?.data?.message || "Failed to delete user.");
    }
  };

  // Analytics Operations
  const fetchAnalytics = async () => {
    try {
      setLoadingAnalytics(true);
      const res = await api.get("/api/admin/analytics");
      if (res.data) {
        setAnalytics(res.data);
      }
    } catch {
      notify("Failed to load admin analytics.");
    } finally {
      setLoadingAnalytics(false);
    }
  };

  // Voice Health
  const checkVoiceServiceHealth = async () => {
    setCheckingVoice(true);
    try {
      const res = await fetch(`${VOICE_API_BASE_URL}/health`);
      if (res.ok) {
        const data = await res.json();
        setVoiceHealth(data);
      } else {
        setVoiceHealth({ status: "degraded", service: "voice-service" });
      }
    } catch {
      setVoiceHealth({ status: "offline", service: "voice-service" });
    } finally {
      setCheckingVoice(false);
    }
  };

  // Track which tabs have been loaded to eliminate duplicate/unnecessary API calls
  const loadedTabsRef = useRef(new Set());

  useEffect(() => {
    if (activeTab === "overview" && !loadedTabsRef.current.has("overview")) {
      loadedTabsRef.current.add("overview");
      fetchAnalytics();
      checkVoiceServiceHealth();
    } else if (activeTab === "documents" && !loadedTabsRef.current.has("documents")) {
      loadedTabsRef.current.add("documents");
      fetchDocs();
    } else if (activeTab === "campus" && !loadedTabsRef.current.has("campus")) {
      loadedTabsRef.current.add("campus");
      fetchCampusLocations();
    } else if (activeTab === "users" && !loadedTabsRef.current.has("users")) {
      loadedTabsRef.current.add("users");
      fetchUsers();
    }
  }, [activeTab]);

  const switchTab = (t) => {
    setActiveTab(t);
    navigate(`/admin?tab=${t}`, { replace: true });
  };

  const docCounts = {
    total: docs.length,
    processed: docs.filter((d) => d.status === "PROCESSED").length,
    pending: docs.filter((d) => d.status !== "PROCESSED").length
  };

  return (
    <AppLayout
      activePage={
        activeTab === "overview"
          ? "Overview"
          : activeTab === "documents"
          ? "Knowledge Base"
          : activeTab === "campus"
          ? "Campus Management"
          : activeTab === "users"
          ? "User Management"
          : "Overview"
      }
    >
      <div className="eyebrow">ADMINISTRATION</div>

      {notice && (
        <div className="notice" style={{ marginBottom: "16px", borderRadius: "6px" }}>
          {notice}
        </div>
      )}

      {/* Tabs Switcher Strip */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "24px" }}>
        <button
          type="button"
          className={activeTab === "overview" ? "" : "secondary"}
          onClick={() => switchTab("overview")}
          style={{ padding: "8px 16px", fontSize: "13px" }}
        >
          Overview
        </button>
        <button
          type="button"
          className={activeTab === "documents" ? "" : "secondary"}
          onClick={() => switchTab("documents")}
          style={{ padding: "8px 16px", fontSize: "13px" }}
        >
          Knowledge Base ({docs.length})
        </button>
        <button
          type="button"
          className={activeTab === "campus" ? "" : "secondary"}
          onClick={() => switchTab("campus")}
          style={{ padding: "8px 16px", fontSize: "13px" }}
        >
          Campus Management ({locations.length})
        </button>
        <button
          type="button"
          className={activeTab === "users" ? "" : "secondary"}
          onClick={() => switchTab("users")}
          style={{ padding: "8px 16px", fontSize: "13px" }}
        >
          User Management ({usersList.length})
        </button>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === "overview" && (
        <div>
          <h1>Administration Overview</h1>
          <div className="grid">
            <div className="card">
              <small className="muted">Total Documents</small>
              <div className="num">{docCounts.total}</div>
            </div>
            <div className="card">
              <small className="muted">Indexed & Grounded</small>
              <div className="num">{docCounts.processed}</div>
            </div>
            <div className="card">
              <small className="muted">Pending Indexing</small>
              <div className="num">{docCounts.pending}</div>
            </div>
          </div>

          <div className="card" style={{ marginTop: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "12px" }}>
              <h3 style={{ margin: 0 }}>Recent documents</h3>
              <button
                type="button"
                className="secondary"
                onClick={() => switchTab("documents")}
                style={{ padding: "4px 10px", fontSize: "12px" }}
              >
                Manage all documents →
              </button>
            </div>

            {docs.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No documents uploaded yet.</p>
            ) : (
              docs.slice(0, 5).map((d, i) => (
                <div key={d.id || d.documentId || i} className="line">
                  <div>
                    <strong>{d.documentName || d.originalFilename || d.name}</strong>
                    <br />
                    <small className="muted">Status: {d.status || "UPLOADED"}</small>
                  </div>
                  <span
                    style={{
                      fontSize: "12px",
                      padding: "2px 8px",
                      borderRadius: "4px",
                      background: d.status === "PROCESSED" ? "var(--sage)" : "#f5eee0",
                      color: d.status === "PROCESSED" ? "var(--teal)" : "var(--navy)"
                    }}
                  >
                    {d.status === "PROCESSED" ? "Indexed" : "Pending"}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Quick Admin Health Row */}
          <div className="card" style={{ marginTop: "20px" }}>
            <h3 style={{ marginBottom: "12px" }}>System Status</h3>
            <div className="line">
              <div>
                <strong>Voice Dialogue Service</strong>
                <br />
                <small className="muted">Port 8000 • Whisper STT & Gemini Voice TTS</small>
              </div>
              <span style={{ color: voiceHealth?.status === "healthy" ? "var(--emerald)" : "var(--teal)", fontWeight: "600" }}>
                {voiceHealth?.status || "Online"}
              </span>
            </div>
            <div className="line">
              <div>
                <strong>Vector Knowledge Store</strong>
                <br />
                <small className="muted">ChromaDB embeddings & PDF chunking engine</small>
              </div>
              <span style={{ color: "var(--emerald)", fontWeight: "600" }}>Active</span>
            </div>
          </div>
        </div>
      )}

      {/* KNOWLEDGE BASE TAB */}
      {activeTab === "documents" && (
        <div>
          <h1>Knowledge base.</h1>

          {/* Upload Card */}
          <div className="card" style={{ marginBottom: "24px" }}>
            <h3 style={{ marginBottom: "8px" }}>Upload PDF</h3>
            <p className="muted" style={{ margin: "0 0 16px" }}>
              Add institutional documents, course guidelines, cutoff brochures, and policies.
            </p>

            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <input
                id="file"
                ref={fileInputRef}
                type="file"
                accept=".pdf"
                style={{ maxWidth: "340px" }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  if (fileInputRef.current?.files) {
                    uploadFiles(fileInputRef.current.files);
                  }
                }}
              >
                {uploading ? "Uploading…" : "Add document"}
              </button>
            </div>
          </div>

          {/* Document List Card */}
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 style={{ margin: 0 }}>Institutional Documents ({docs.length})</h3>
              <button
                type="button"
                className="secondary"
                onClick={fetchDocs}
                style={{ padding: "4px 10px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "4px" }}
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>

            {docs.length === 0 ? (
              <p className="muted">No documents uploaded yet. Add a PDF above.</p>
            ) : (
              docs.map((d, i) => {
                const docId = d.documentId || d.id;
                const name = d.documentName || d.originalFilename || d.name;
                const isIndexed = d.status === "PROCESSED";
                return (
                  <div key={docId || i} className="line">
                    <div>
                      <strong>{name}</strong>
                      <br />
                      <small className="muted">
                        Status: {d.status || "UPLOADED"} • {d.pageCount ? `${d.pageCount} pages` : "PDF document"}
                      </small>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {!isIndexed && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => processJob(docId)}
                          style={{ padding: "4px 10px", fontSize: "12px" }}
                        >
                          Index
                        </button>
                      )}
                      <button
                        type="button"
                        className="danger"
                        onClick={() => deleteDoc(d)}
                        style={{ padding: "4px 10px", fontSize: "12px" }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* CAMPUS MANAGEMENT TAB */}
      {activeTab === "campus" && (
        <div>
          <h1>Campus management.</h1>

          {/* Create Location Card */}
          <div className="card" style={{ marginBottom: "24px" }}>
            <h3 style={{ marginBottom: "12px" }}>Add Campus Location</h3>
            <form onSubmit={handleCreateLocation} style={{ display: "grid", gap: "12px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
                <label className="field" style={{ margin: 0 }}>
                  <span>Location Name</span>
                  <input
                    value={newLocName}
                    onChange={(e) => setNewLocName(e.target.value)}
                    placeholder="e.g. Mechanical Block, Indoor Stadium"
                    required
                  />
                </label>
                <label className="field" style={{ margin: 0 }}>
                  <span>Category</span>
                  <select value={newLocCategory} onChange={(e) => setNewLocCategory(e.target.value)}>
                    <option value="Academics">Academics</option>
                    <option value="Facilities">Facilities</option>
                    <option value="Hostels">Hostels</option>
                    <option value="Sports">Sports</option>
                  </select>
                </label>
                <label className="field" style={{ margin: 0 }}>
                  <span>Building</span>
                  <input
                    value={newLocBuilding}
                    onChange={(e) => setNewLocBuilding(e.target.value)}
                    placeholder="Building name"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={creatingLocation}
                style={{ justifySelf: "start", marginTop: "6px" }}
              >
                {creatingLocation ? "Saving…" : "Add Location"}
              </button>
            </form>
          </div>

          {/* Location List Card */}
          <div className="card">
            <h3 style={{ marginBottom: "14px" }}>Campus Locations ({locations.length})</h3>
            {locations.length === 0 ? (
              <p className="muted">No locations registered.</p>
            ) : (
              locations.map((loc) => (
                <div key={loc.id} className="line">
                  <div>
                    <strong>{loc.name}</strong>
                    <br />
                    <small className="muted">{loc.building} • {loc.category}</small>
                  </div>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => handleDeleteLocation(loc.id, loc.name)}
                    style={{ padding: "4px 10px", fontSize: "12px" }}
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
            <div style={{ marginTop: "16px" }}>
              <Link to="/campus-map">
                <button type="button" className="secondary">Preview map →</button>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* USER MANAGEMENT TAB */}
      {activeTab === "users" && (
        <div>
          <h1>User management.</h1>
          <div className="card">
            <h3 style={{ marginBottom: "14px" }}>Registered Accounts ({usersList.length})</h3>
            {usersList.length === 0 ? (
              <p className="muted">No users found.</p>
            ) : (
              usersList.map((u) => {
                const isSelf = u.id === user?.id || u.email === user?.email;
                return (
                  <div key={u.id} className="line">
                    <div>
                      <strong>{u.name || "Student"}</strong> <small className="muted">({u.email})</small>
                      <br />
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: "bold",
                          color: u.role === "ADMIN" ? "var(--gold)" : "var(--teal)"
                        }}
                      >
                        {u.role || "USER"}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => handleToggleRole(u)}
                            style={{ padding: "4px 10px", fontSize: "12px" }}
                          >
                            Toggle to {u.role === "ADMIN" ? "USER" : "ADMIN"}
                          </button>
                          <button
                            type="button"
                            className="danger"
                            onClick={() => handleDeleteUser(u)}
                            style={{ padding: "4px 10px", fontSize: "12px" }}
                          >
                            Delete
                          </button>
                        </>
                      )}
                      {isSelf && (
                        <span className="muted" style={{ fontSize: "12px" }}>(Current user)</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </AppLayout>
  );
}
