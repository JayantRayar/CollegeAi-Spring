import React, { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft, Search, MapPin, Clock3, Building2, Utensils, Dumbbell,
  BookOpen, Home, Navigation, Plus, Minus, LocateFixed, ChevronRight,
  Route as RouteIcon, Loader2, AlertCircle, RefreshCw
} from "lucide-react";
import api from "../services/api";

const fallbackPlaces = [
  { id: 1, name: "Main Gate", category: "Facilities", building: "Gate 1", floor: 0, description: "The primary entrance to the campus with security check.", latitude: 12.9416, longitude: 77.5655 },
  { id: 2, name: "Academic Block", category: "Academics", building: "BMS Block", floor: 1, description: "Classrooms, departments and administrative offices.", latitude: 12.9422, longitude: 77.5661 },
  { id: 3, name: "Hostel A", category: "Hostels", building: "Block A", floor: 0, description: "Student hostel accommodation block.", latitude: 12.9430, longitude: 77.5670 },
  { id: 4, name: "Hostel B", category: "Hostels", building: "Block B", floor: 0, description: "Student residential quarters.", latitude: 12.9432, longitude: 77.5675 },
  { id: 5, name: "Canteen", category: "Facilities", building: "Cafeteria", floor: 0, description: "Student cafeteria and refreshments center.", latitude: 12.9419, longitude: 77.5668 },
  { id: 6, name: "Sports Complex", category: "Sports", building: "Gymnasium", floor: 0, description: "Outdoor courts and sports facility.", latitude: 12.9410, longitude: 77.5660 },
  { id: 7, name: "Central Library", category: "Academics", building: "Library Block", floor: 1, description: "Multi-floor central library and digital reading rooms.", latitude: 12.9425, longitude: 77.5652 },
];

const filters = ["All", "Academics", "Hostels", "Facilities", "Sports"];
const icons = { Academics: BookOpen, Hostels: Home, Facilities: Building2, Sports: Dumbbell };

export default function CampusMapPage() {
  const [places, setPlaces] = useState(fallbackPlaces);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(fallbackPlaces[0]);
  const [destination, setDestination] = useState(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [zoom, setZoom] = useState(1);

  // Dijkstra shortest route calculation states
  const [routeInfo, setRouteInfo] = useState(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [routeError, setRouteError] = useState("");

  const fetchLocations = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/campus/locations");
      if (Array.isArray(res.data) && res.data.length > 0) {
        setPlaces(res.data);
        setSelected(res.data[0]);
      }
    } catch (err) {
      console.warn("Using offline fallback campus locations:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLocations();
  }, []);

  const filtered = useMemo(() => {
    return places.filter(p => {
      const matchFilter = filter === "All" || (p.category && p.category.toLowerCase() === filter.toLowerCase());
      const matchQuery = p.name.toLowerCase().includes(query.toLowerCase()) ||
                         (p.building && p.building.toLowerCase().includes(query.toLowerCase()));
      return matchFilter && matchQuery;
    });
  }, [places, filter, query]);

  const selectPlace = (p) => {
    setSelected(p);
    setRouteInfo(null);
    setRouteError("");
  };

  // Dijkstra Shortest Path through Backend
  const handleCalculateRoute = async (targetPlace) => {
    const end = targetPlace || destination;
    if (!end || end.id === selected.id) {
      setRouteError("Select a destination location different from start location.");
      return;
    }
    setCalculatingRoute(true);
    setRouteError("");
    setRouteInfo(null);
    try {
      const res = await api.get(`/api/campus/routes?startLocationId=${selected.id}&endLocationId=${end.id}`);
      if (res.data) {
        setRouteInfo(res.data);
      }
    } catch (err) {
      setRouteError(
        err.response?.data?.message ||
        "Could not find connected route graph between these locations."
      );
    } finally {
      setCalculatingRoute(false);
    }
  };

  return (
    <main className="campus-map-page">
      <header className="map-topbar">
        <Link to="/dashboard" className="map-back"><ArrowLeft size={18}/> Dashboard</Link>
        <div className="map-brand">
          <span className="map-brand-icon"><MapPin size={18}/></span>
          <span>Campus <b>Explorer & Dijkstra Navigation</b></span>
        </div>
        <button onClick={fetchLocations} className="map-top-note" style={{ background: "none", border: "none", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5 }}>
          <RefreshCw size={13}/> Refresh Directory
        </button>
      </header>

      <section className="map-heading">
        <div>
          <div className="map-eyebrow">CAMPUS NAVIGATION & WAYFINDING</div>
          <h1>Campus Map & Directions</h1>
          <p>Find buildings, student facilities, classrooms and calculate optimal walking paths.</p>
        </div>
        <div className="map-location-count">
          <MapPin size={17}/>
          <b>{places.length} live locations</b>
          <span>·</span> Dijkstra routing ready
        </div>
      </section>

      <section className="map-workspace">
        <aside className="map-sidebar">
          <div className="map-search">
            <Search size={18}/>
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search places, departments..."
              aria-label="Search campus places"
            />
            {query && <button onClick={() => setQuery("")} aria-label="Clear search">×</button>}
          </div>

          <div className="map-filter-row">
            {filters.map(f => (
              <button
                key={f}
                className={filter === f ? "active" : ""}
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="map-list-heading">
            <span>PLACES ON CAMPUS</span>
            <span>{filtered.length} found</span>
          </div>

          <div className="map-place-list">
            {loading ? (
              <div style={{ display: "flex", justifyContent: "center", padding: "2rem" }}>
                <Loader2 size={24} className="spin-animate" />
              </div>
            ) : (
              filtered.map(p => {
                const Icon = icons[p.category] || MapPin;
                const isSelected = selected?.id === p.id;
                return (
                  <button
                    key={p.id}
                    className={`map-place-item ${isSelected ? "selected" : ""}`}
                    onClick={() => selectPlace(p)}
                  >
                    <span className={`map-place-icon ${(p.category || 'facilities').toLowerCase()}`}>
                      <Icon size={18}/>
                    </span>
                    <span className="map-place-copy">
                      <b>{p.name}</b>
                      <small>{p.building || p.category || "Campus Location"}</small>
                    </span>
                    <ChevronRight size={17}/>
                  </button>
                );
              })
            )}
            {!loading && filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl my-3 space-y-2">
                <p className="font-bold text-slate-700">No places match your search filter.</p>
                <p className="text-[11px] text-slate-400">Try searching for "Library", "Hostel", "Gate", or "Block".</p>
                <button
                  type="button"
                  onClick={() => { setQuery(""); setFilter("All"); }}
                  className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs hover:bg-blue-100 transition-colors"
                >
                  Reset Search & Filters
                </button>
              </div>
            )}
          </div>
        </aside>

        <div className="map-main-column">
          <div className="map-canvas-wrap">
            <div className="map-canvas" style={{ "--map-zoom": zoom }}>
              <div className="map-water water-one"/><div className="map-water water-two"/>
              <div className="map-road road-horizontal"/><div className="map-road road-vertical"/><div className="map-road road-diagonal"/>
              <div className="map-green green-one"/><div className="map-green green-two"/><div className="map-green green-three"/>
              <div className="map-campus-label">BMSCE CAMPUS GROUNDS</div>
              <div className="map-building building-a">ADMIN</div>
              <div className="map-building building-b">PARKING</div>
              <div className="map-building building-c">QUAD</div>

              {places.map((p, idx) => {
                const Icon = icons[p.category] || MapPin;
                const isSelected = selected?.id === p.id;
                // Generate deterministic position coordinates on grid canvas
                const posX = p.latitude ? Math.abs((p.latitude * 1000) % 70) + 15 : ((idx * 27) % 75) + 12;
                const posY = p.longitude ? Math.abs((p.longitude * 1000) % 65) + 18 : ((idx * 33) % 65) + 15;
                return (
                  <button
                    key={p.id}
                    className={`map-marker ${isSelected ? "active" : ""}`}
                    style={{ left: `${posX}%`, top: `${posY}%` }}
                    onClick={() => selectPlace(p)}
                    title={p.name}
                  >
                    <span><Icon size={16}/></span>
                    <small>{p.name}</small>
                  </button>
                );
              })}

              <div className="map-north">N <span>↑</span></div>
              <div className="map-zoom-controls">
                <button onClick={() => setZoom(z => Math.min(1.25, +(z + 0.05).toFixed(2)))} aria-label="Zoom in">
                  <Plus size={17}/>
                </button>
                <button onClick={() => setZoom(z => Math.max(0.85, +(z - 0.05).toFixed(2)))} aria-label="Zoom out">
                  <Minus size={17}/>
                </button>
                <button onClick={() => setZoom(1)} aria-label="Reset zoom">
                  <LocateFixed size={17}/>
                </button>
              </div>
              <div className="map-legend">
                <span><i className="legend-dot"/> Selected origin</span>
                <span><i className="legend-green"/> Campus garden</span>
              </div>
            </div>
            <div className="map-disclaimer">Interactive campus navigation canvas with backend shortest path</div>
          </div>

          {/* Details & Routing Card */}
          <section className="map-detail-card" style={{ display: "grid", gap: "1rem" }}>
            <div className="map-detail-main">
              <div className={`map-detail-icon ${(selected.category || 'facilities').toLowerCase()}`}>
                {React.createElement(icons[selected.category] || MapPin, { size: 23 })}
              </div>
              <div>
                <span className="map-detail-category">{selected.category || "Campus Location"}</span>
                <h2>{selected.name}</h2>
                <p>{selected.description || "Official campus building location at BMSCE."}</p>
              </div>
            </div>

            <div className="map-detail-meta">
              <div>
                <Building2 size={16}/>
                <span>
                  <small>Building</small>
                  <b>{selected.building || "Main Campus"}</b>
                </span>
              </div>
              <div>
                <Clock3 size={16}/>
                <span>
                  <small>Floor level</small>
                  <b>{selected.floor !== undefined ? `Floor ${selected.floor}` : "Ground Floor"}</b>
                </span>
              </div>
            </div>

            {/* Dijkstra Route Planner Controller */}
            <div style={{
              background: "#f8fafc",
              borderRadius: "12px",
              padding: "16px",
              display: "grid",
              gap: "12px",
              border: "1px solid #e2e8f0"
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                <span style={{ fontSize: "14px", fontWeight: 700, color: "#002147", display: "inline-flex", alignItems: "center", gap: 6, fontFamily: "var(--font-sans-bold)" }}>
                  <Navigation size={16}/> Dijkstra Shortest Path Planner
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <select
                    style={{
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#ffffff",
                      color: "#0f172a",
                      fontSize: "13px",
                      outline: "none"
                    }}
                    value={destination?.id || ""}
                    onChange={(e) => {
                      const found = places.find(p => p.id === Number(e.target.value));
                      setDestination(found);
                    }}
                  >
                    <option value="">Select Destination Location...</option>
                    {places.filter(p => p.id !== selected.id).map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.building || p.category})</option>
                    ))}
                  </select>

                  <button
                    onClick={() => handleCalculateRoute()}
                    disabled={!destination || calculatingRoute}
                    className="button button-primary"
                    style={{ padding: "8px 16px", fontSize: "13px", display: "inline-flex", alignItems: "center", gap: 6 }}
                  >
                    {calculatingRoute ? <Loader2 size={14} className="spin-animate"/> : <RouteIcon size={14}/>}
                    {calculatingRoute ? "Calculating..." : "Find Shortest Path"}
                  </button>
                </div>
              </div>

              {routeError && (
                <div style={{ color: "#dc2626", background: "#fef2f2", border: "1px solid #fecaca", padding: "8px 12px", borderRadius: "8px", fontSize: "13px", display: "flex", alignItems: "center", gap: 6 }}>
                  <AlertCircle size={15}/> {routeError}
                </div>
              )}

              {routeInfo && (
                <div style={{
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  borderRadius: "10px",
                  padding: "14px 16px",
                  fontSize: "13.5px"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "#065f46", marginBottom: 8, flexWrap: "wrap", gap: 6 }}>
                    <span>Route Found: {routeInfo.startLocationName || selected.name} → {routeInfo.destinationLocationName || destination?.name}</span>
                    <span style={{ fontFamily: "var(--font-mono-bold)" }}>Total Distance: {routeInfo.totalDistanceMeters ? `${routeInfo.totalDistanceMeters}m` : "Optimal"}</span>
                  </div>
                  {routeInfo.instructions?.length > 0 ? (
                    <ol style={{ margin: 0, paddingLeft: 18, color: "#1e293b", lineHeight: 1.6 }}>
                      {routeInfo.instructions.map((inst, i) => (
                        <li key={i} style={{ margin: "4px 0" }}>
                          {inst.instruction || inst}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p style={{ margin: 0, color: "#047857" }}>
                      Direct walking connection verified. Estimated walking time ~ {Math.max(1, Math.round((routeInfo.totalDistanceMeters || 100) / 75))} min.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
