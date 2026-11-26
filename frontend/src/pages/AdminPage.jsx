import React, { useMemo, useRef, useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap, LayoutDashboard, FileText, Upload, Search, RefreshCw,
  Trash2, Eye, Play, CheckCircle2, Clock3, AlertCircle, ShieldCheck, X,
  Files, LogOut, Users, MapPin, BarChart3, Mic, Plus, Edit2, Shield, UserX, Menu
} from "lucide-react";
import api, { API_BASE_URL, VOICE_API_BASE_URL } from "../services/api";
import { useAuth } from "../context/AuthContext";

const fmt = n => (!n ? "0 KB" : n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);
const formatDate = d => {
  if (!d) return "Recently";
  try {
    return new Intl.DateTimeFormat("en", { month: "short", day: "2-digit", year: "numeric" }).format(new Date(d));
  } catch {
    return d;
  }
};

function Status({ value }) {
  const map = {
    PROCESSED: [CheckCircle2, "Processed", "ok"],
    PROCESSING: [Clock3, "Processing", "wait"],
    UPLOADED: [AlertCircle, "Uploaded", "new"],
    FAILED: [AlertCircle, "Failed", "error"]
  };
  const item = map[value] || [AlertCircle, value, "new"];
  const [Icon, label, cls] = item;
  return <span className={`adm-status ${cls}`}><Icon size={14}/>{label}</span>;
}

export default function AdminPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Navigation tab state
  const [activeTab, setActiveTab] = useState("documents"); // "documents", "campus", "users", "analytics", "voice"
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Documents state
  const [docs, setDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docSearch, setDocSearch] = useState("");
  const [docFilter, setDocFilter] = useState("ALL");
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [drag, setDrag] = useState(false);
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

  // Voice Service Health state
  const [voiceHealth, setVoiceHealth] = useState(null);
  const [checkingVoice, setCheckingVoice] = useState(false);

  // Notification Banner
  const [notice, setNotice] = useState("");
  const notify = msg => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 4000);
  };

  // --- Document Operations ---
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
    const pdfs = files.filter(f => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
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
      setDocs(prev => prev.map(d => ((d.documentId === docId || d.id === docId) ? { ...d, status: "PROCESSING" } : d)));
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
      setSelectedDoc(null);
      fetchDocs();
    } catch (err) {
      notify(err.response?.data?.message || "Failed to delete document.");
    }
  };

  // --- Campus Location Operations ---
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

  // --- User Management Operations ---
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

  // --- Analytics Operations ---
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

  // --- Voice Service Operations ---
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

  // Switch tabs & fetch necessary data
  useEffect(() => {
    if (activeTab === "documents") fetchDocs();
    if (activeTab === "campus") fetchCampusLocations();
    if (activeTab === "users") fetchUsers();
    if (activeTab === "analytics") fetchAnalytics();
    if (activeTab === "voice") checkVoiceServiceHealth();
  }, [activeTab]);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const visibleDocs = useMemo(() => {
    return docs.filter(d => {
      const name = d.documentName || d.originalFilename || d.name || "";
      const matchesSearch = name.toLowerCase().includes(docSearch.toLowerCase());
      const matchesFilter = docFilter === "ALL" || d.status === docFilter;
      return matchesSearch && matchesFilter;
    });
  }, [docs, docSearch, docFilter]);

  const docCounts = {
    total: docs.length,
    processed: docs.filter(d => d.status === "PROCESSED").length,
    processing: docs.filter(d => d.status === "PROCESSING").length,
    uploaded: docs.filter(d => d.status === "UPLOADED" || !d.status).length
  };

  const renderAdminNav = (onClose) => (
    <aside className="adm-sidebar">
      <Link to="/" className="adm-brand">
        <span><GraduationCap size={21}/></span>
        College<span>AI</span>
      </Link>
      <div className="adm-nav-label">ADMIN MODULE</div>

      <button
        onClick={() => { setActiveTab("documents"); onClose?.(); }}
        className={`adm-nav ${activeTab === "documents" ? "active" : ""}`}
        style={{ width: "100%", background: "none", border: "none", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
      >
        <FileText size={18}/> Document Management
      </button>

      <button
        onClick={() => { setActiveTab("campus"); onClose?.(); }}
        className={`adm-nav ${activeTab === "campus" ? "active" : ""}`}
        style={{ width: "100%", background: "none", border: "none", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
      >
        <MapPin size={18}/> Campus Management
      </button>

      <button
        onClick={() => { setActiveTab("users"); onClose?.(); }}
        className={`adm-nav ${activeTab === "users" ? "active" : ""}`}
        style={{ width: "100%", background: "none", border: "none", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
      >
        <Users size={18}/> User Management
      </button>

      <button
        onClick={() => { setActiveTab("analytics"); onClose?.(); }}
        className={`adm-nav ${activeTab === "analytics" ? "active" : ""}`}
        style={{ width: "100%", background: "none", border: "none", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
      >
        <BarChart3 size={18}/> Analytics & Usage
      </button>

      <button
        onClick={() => { setActiveTab("voice"); onClose?.(); }}
        className={`adm-nav ${activeTab === "voice" ? "active" : ""}`}
        style={{ width: "100%", background: "none", border: "none", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}
      >
        <Mic size={18}/> Voice Management
      </button>

      <div className="adm-sidebar-bottom">
        <div className="adm-secure-note">
          <ShieldCheck size={18}/>
          <b>Administrator</b>
          <small>{user?.email || "Superuser access"}</small>
        </div>
        <button
          onClick={handleLogout}
          className="adm-logout"
          style={{ background: "none", border: "none", cursor: "pointer", width: "100%", display: "flex", alignItems: "center", gap: "8px" }}
        >
          <LogOut size={16}/> Sign out
        </button>
      </div>
    </aside>
  );

  return (
    <div className="adm-shell">
      {/* Sidebar Navigation */}
      {renderAdminNav()}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="dash-mobile-overlay" onClick={() => setMobileMenuOpen(false)}>
          <div className="dash-mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="dash-drawer-head">
              <Link to="/" className="dash-brand">
                <span className="brand-mark"><GraduationCap size={20} /></span>
                <span>BMSCE <span className="brand-ai">CollegeAI</span></span>
              </Link>
              <button onClick={() => setMobileMenuOpen(false)} aria-label="Close navigation">
                <X size={20} />
              </button>
            </div>
            {renderAdminNav(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="adm-main">
        <header className="adm-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              className="dash-mobile-menu"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin navigation"
              style={{ display: "inline-flex", background: "none", border: "none", color: "#002147", cursor: "pointer", padding: "4px" }}
            >
              <Menu size={20} />
            </button>
            <span>Admin Workspace <b>/</b> <strong>{activeTab.toUpperCase()}</strong></span>
          </div>
          <span className="adm-role"><ShieldCheck size={15}/> {user?.name || "Admin"}</span>
        </header>

        <div className="adm-content">
          {notice && (
            <div className="adm-notice" role="status">
              <CheckCircle2 size={16}/>{notice}
              <button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15}/></button>
            </div>
          )}

          {/* TAB 1: DOCUMENT MANAGEMENT */}
          {activeTab === "documents" && (
            <div>
              <div className="adm-heading">
                <div>
                  <span className="adm-eyebrow">RAG KNOWLEDGE BASE</span>
                  <h1>College Document Management</h1>
                  <p>Upload college PDFs. The backend chunks text, creates embeddings and indexes them in ChromaDB.</p>
                </div>
                <button onClick={fetchDocs} className="button button-outline" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <RefreshCw size={14}/> Refresh
                </button>
              </div>

              <section className="adm-stats">
                <article><span className="blue"><Files size={20}/></span><div><small>Total documents</small><b>{docCounts.total}</b><em>In knowledge base</em></div></article>
                <article><span className="green"><CheckCircle2 size={20}/></span><div><small>Processed</small><b>{docCounts.processed}</b><em>ChromaDB active</em></div></article>
                <article><span className="orange"><Clock3 size={20}/></span><div><small>Processing</small><b>{docCounts.processing}</b><em>In pipeline</em></div></article>
                <article><span className="purple"><Upload size={20}/></span><div><small>Uploaded</small><b>{docCounts.uploaded}</b><em>Awaiting indexing</em></div></article>
              </section>

              <section className="adm-panel">
                <div className="adm-panel-title">
                  <h2>Upload College PDFs</h2>
                  <p>Support for prospectus, regulations, hostel rules, syllabi.</p>
                </div>
                <div
                  className={`adm-drop ${drag ? "drag" : ""}`}
                  onDragOver={e => { e.preventDefault(); setDrag(true); }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={e => { e.preventDefault(); setDrag(false); uploadFiles(e.dataTransfer.files); }}
                >
                  <span className="adm-upload-icon"><Upload size={24}/></span>
                  <b>{uploading ? "Uploading PDF..." : "Drag and drop PDF files here"}</b>
                  <p>or browse your local drive to upload</p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf"
                    multiple
                    style={{ display: "none" }}
                    onChange={e => uploadFiles(e.target.files)}
                  />
                  <button
                    type="button"
                    className="button button-primary"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Select PDF Files
                  </button>
                </div>
              </section>

              <section className="adm-panel">
                <div className="adm-panel-title">
                  <h2>Knowledge Base Documents ({visibleDocs.length})</h2>
                  <div style={{ display: "flex", gap: "10px" }}>
                    <input
                      placeholder="Search files..."
                      value={docSearch}
                      onChange={e => setDocSearch(e.target.value)}
                      style={{ padding: "6px 12px", borderRadius: "6px", border: "1px solid var(--dash-border)" }}
                    />
                    <select
                      value={docFilter}
                      onChange={e => setDocFilter(e.target.value)}
                      style={{ padding: "6px 12px", borderRadius: "6px", border: "1px solid var(--dash-border)" }}
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PROCESSED">Processed</option>
                      <option value="PROCESSING">Processing</option>
                      <option value="UPLOADED">Uploaded</option>
                      <option value="FAILED">Failed</option>
                    </select>
                  </div>
                </div>

                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Document Name</th>
                        <th>Status</th>
                        <th>File Size</th>
                        <th>Uploaded On</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleDocs.map(d => {
                        const docId = d.documentId || d.id;
                        const docName = d.documentName || d.originalFilename || d.name || "Document";
                        const uploadDate = d.uploadedAt || d.createdAt;
                        return (
                          <tr key={docId}>
                            <td><b>{docName}</b></td>
                            <td><Status value={d.status}/></td>
                            <td>{fmt(d.fileSize)}</td>
                            <td>{formatDate(uploadDate)}</td>
                            <td>
                              <div style={{ display: "flex", gap: "6px" }}>
                                {d.status !== "PROCESSING" && (
                                  <button
                                    className="button button-quiet"
                                    onClick={() => processJob(docId)}
                                    title="Enqueue for RAG Chunking and ChromaDB Embedding"
                                    style={{ padding: "4px 8px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: 4 }}
                                  >
                                    <Play size={13}/> Process
                                  </button>
                                )}
                                <button
                                  className="button button-quiet"
                                  onClick={() => deleteDoc(d)}
                                  title="Delete Document"
                                  style={{ padding: "4px 8px", fontSize: "12px", color: "#ef4444" }}
                                >
                                  <Trash2 size={13}/>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {!visibleDocs.length && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: "2rem", color: "var(--dash-muted)" }}>
                            No documents found matching current filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: CAMPUS MANAGEMENT */}
          {activeTab === "campus" && (
            <div>
              <div className="adm-heading">
                <div>
                  <span className="adm-eyebrow">WAYFINDING & MAPS</span>
                  <h1>Campus Management</h1>
                  <p>Add buildings, departments, classrooms and floors to power Dijkstra navigation.</p>
                </div>
                <button onClick={fetchCampusLocations} className="button button-outline">
                  <RefreshCw size={14}/> Refresh
                </button>
              </div>

              <section className="adm-panel" style={{ marginBottom: "1.5rem" }}>
                <div className="adm-panel-title">
                  <h2>Add New Campus Location</h2>
                </div>
                <form onSubmit={handleCreateLocation} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", alignItems: "end" }}>
                  <label style={{ display: "grid", gap: 4, fontSize: "13px" }}>
                    <span>Location Name *</span>
                    <input
                      required
                      placeholder="e.g. Mechanical Seminar Hall"
                      value={newLocName}
                      onChange={e => setNewLocName(e.target.value)}
                      style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--dash-border)" }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: 4, fontSize: "13px" }}>
                    <span>Category</span>
                    <select
                      value={newLocCategory}
                      onChange={e => setNewLocCategory(e.target.value)}
                      style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--dash-border)" }}
                    >
                      <option value="Academics">Academics</option>
                      <option value="Hostels">Hostels</option>
                      <option value="Facilities">Facilities</option>
                      <option value="Sports">Sports</option>
                    </select>
                  </label>

                  <label style={{ display: "grid", gap: 4, fontSize: "13px" }}>
                    <span>Building</span>
                    <input
                      placeholder="e.g. PG Block"
                      value={newLocBuilding}
                      onChange={e => setNewLocBuilding(e.target.value)}
                      style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--dash-border)" }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: 4, fontSize: "13px" }}>
                    <span>Floor Number</span>
                    <input
                      type="number"
                      value={newLocFloor}
                      onChange={e => setNewLocFloor(e.target.value)}
                      style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid var(--dash-border)" }}
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={creatingLocation}
                    className="button button-primary"
                    style={{ height: "40px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                  >
                    <Plus size={16}/> {creatingLocation ? "Adding..." : "Add Location"}
                  </button>
                </form>
              </section>

              <section className="adm-panel">
                <div className="adm-panel-title">
                  <h2>Existing Campus Directory Locations ({locations.length})</h2>
                </div>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Category</th>
                        <th>Building</th>
                        <th>Floor</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {locations.map(loc => (
                        <tr key={loc.id}>
                          <td>#{loc.id}</td>
                          <td><b>{loc.name}</b></td>
                          <td><span className="dash-live-dot"/> {loc.category}</td>
                          <td>{loc.building || "Campus Ground"}</td>
                          <td>Floor {loc.floor ?? 0}</td>
                          <td>
                            <button
                              onClick={() => handleDeleteLocation(loc.id, loc.name)}
                              className="button button-quiet"
                              style={{ color: "#ef4444", padding: "4px 8px", fontSize: "12px" }}
                            >
                              <Trash2 size={13}/>
                            </button>
                          </td>
                        </tr>
                      ))}
                      {!locations.length && (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", padding: "2rem" }}>
                            No locations currently recorded.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: USER MANAGEMENT */}
          {activeTab === "users" && (
            <div>
              <div className="adm-heading">
                <div>
                  <span className="adm-eyebrow">ACCESS CONTROL</span>
                  <h1>Registered User Management</h1>
                  <p>View registered student and administrator accounts, modify privileges or manage users.</p>
                </div>
                <button onClick={fetchUsers} className="button button-outline">
                  <RefreshCw size={14}/> Refresh
                </button>
              </div>

              <section className="adm-panel">
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>User Name</th>
                        <th>Email Address</th>
                        <th>Current Role</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usersList.map(u => (
                        <tr key={u.id}>
                          <td>#{u.id}</td>
                          <td><b>{u.name}</b></td>
                          <td>{u.email}</td>
                          <td>
                            <span style={{
                              padding: "3px 8px",
                              borderRadius: "12px",
                              fontSize: "12px",
                              fontWeight: 600,
                              background: u.role === "ADMIN" ? "rgba(168,85,247,0.12)" : "rgba(59,130,246,0.12)",
                              color: u.role === "ADMIN" ? "#a855f7" : "#3b82f6"
                            }}>
                              {u.role}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: "8px" }}>
                              <button
                                onClick={() => handleToggleRole(u)}
                                className="button button-quiet"
                                style={{ padding: "4px 8px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: 4 }}
                                title="Promote or Demote user role"
                              >
                                <Shield size={13}/> Make {u.role === "ADMIN" ? "USER" : "ADMIN"}
                              </button>
                              <button
                                onClick={() => handleDeleteUser(u)}
                                className="button button-quiet"
                                style={{ padding: "4px 8px", fontSize: "12px", color: "#ef4444" }}
                                title="Delete account"
                              >
                                <Trash2 size={13}/>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!usersList.length && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: "center", padding: "2rem" }}>
                            No users found in database.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* TAB 4: ANALYTICS & USAGE */}
          {activeTab === "analytics" && (
            <div>
              <div className="adm-heading">
                <div>
                  <span className="adm-eyebrow">USAGE & METRICS</span>
                  <h1>System Analytics Dashboard</h1>
                  <p>Live metrics across users, chat interactions, RAG knowledge base and frequent queries.</p>
                </div>
                <button onClick={fetchAnalytics} className="button button-outline">
                  <RefreshCw size={14}/> Refresh
                </button>
              </div>

              {analytics && (
                <>
                  <section className="adm-stats">
                    <article><span className="blue"><Users size={20}/></span><div><small>Students Registered</small><b>{analytics.totalStudents}</b><em>{analytics.totalAdmins} Admin(s)</em></div></article>
                    <article><span className="green"><FileText size={20}/></span><div><small>Conversations Active</small><b>{analytics.totalConversations}</b><em>Total chats</em></div></article>
                    <article><span className="orange"><BarChart3 size={20}/></span><div><small>Total Messages</small><b>{analytics.totalMessages}</b><em>Q&A exchanged</em></div></article>
                    <article><span className="purple"><MapPin size={20}/></span><div><small>Campus Locations</small><b>{analytics.totalCampusLocations}</b><em>Dijkstra mapped</em></div></article>
                  </section>

                  <section className="adm-panel">
                    <div className="adm-panel-title">
                      <h2>Recent Student Chat Queries</h2>
                      <p>Questions submitted to the College AI Assistant</p>
                    </div>
                    <div className="adm-table-wrap">
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>Student Question / Prompt</th>
                            <th>Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analytics.recentOrFrequentQueries?.map((q, idx) => (
                            <tr key={idx}>
                              <td><b>{q.query}</b></td>
                              <td>{q.time}</td>
                            </tr>
                          ))}
                          {(!analytics.recentOrFrequentQueries || !analytics.recentOrFrequentQueries.length) && (
                            <tr>
                              <td colSpan={2} style={{ textAlign: "center", padding: "2rem" }}>
                                No recent chat queries recorded yet.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>
          )}

          {/* TAB 5: VOICE MANAGEMENT */}
          {activeTab === "voice" && (
            <div>
              <div className="adm-heading">
                <div>
                  <span className="adm-eyebrow">VOICE ASSISTANT & TTS/STT PIPELINE</span>
                  <h1>Voice Service Management</h1>
                  <p>Monitor FastAPI STT (Groq Whisper), Gemini TTS audio streaming, and voice assistant status.</p>
                </div>
                <button onClick={checkVoiceServiceHealth} className="button button-outline">
                  <RefreshCw size={14}/> Check Status
                </button>
              </div>

              <section className="adm-panel" style={{ maxWidth: 680 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1rem" }}>
                  <span style={{
                    width: 14,
                    height: 14,
                    borderRadius: "50%",
                    background: voiceHealth?.status === "healthy" ? "#10b981" : "#ef4444"
                  }}/>
                  <h3 style={{ margin: 0 }}>
                    FastAPI Voice Service: {voiceHealth?.status?.toUpperCase() || "UNKNOWN"}
                  </h3>
                </div>

                <div style={{ display: "grid", gap: "0.75rem", fontSize: "14px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--dash-border)", paddingBottom: "6px" }}>
                    <span>Voice API Base URL:</span>
                    <code>{VOICE_API_BASE_URL}</code>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--dash-border)", paddingBottom: "6px" }}>
                    <span>Speech-to-Text Engine:</span>
                    <b>Groq Whisper-large-v3</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--dash-border)", paddingBottom: "6px" }}>
                    <span>Text-to-Speech Engine:</span>
                    <b>Gemini TTS (24kHz 16-bit Mono WAV)</b>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Browser Voice Support:</span>
                    <span style={{ color: "#10b981", fontWeight: 600 }}>Active (MediaRecorder + AudioContext)</span>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
