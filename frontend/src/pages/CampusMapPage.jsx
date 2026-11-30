import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import {
  BMSCE_CENTER,
  BMSCE_BOUNDARY_POLYGON,
  VERIFIED_BMSCE_LOCATIONS,
  OSM_WALKWAY_EDGES,
  getAllGraphNodes,
  isWithinBmsceCampus,
  findNearestGraphNode,
  calculateOsmWalkingRoute,
  haversineMeters,
} from "../data/bmsceOsmData";
import {
  Navigation,
  MapPin,
  Building2,
  Clock3,
  AlertCircle,
  Loader2,
  ArrowRightLeft,
  Search,
  LocateFixed,
  CheckCircle2,
  Info,
  ShieldAlert,
  Footprints,
} from "lucide-react";

const CATEGORY_COLORS = {
  "Entrances & Parking": "#0f766e",
  Administrative: "#1d4ed8",
  Academics: "#0369a1",
  Library: "#7c3aed",
  Facilities: "#b45309",
  Dining: "#d97706",
  Sports: "#15803d",
  Hostels: "#be185d",
};

function createPinIcon(label, bgColor, size = 28) {
  return L.divIcon({
    className: "bmsce-map-pin",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${bgColor};color:#fff;font-weight:700;font-size:${Math.round(size * 0.44)}px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${label}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export default function CampusMapPage() {
  const [places, setPlaces] = useState(VERIFIED_BMSCE_LOCATIONS);
  const [loading, setLoading] = useState(true);
  const [fromMode, setFromMode] = useState("location"); // "location" | "gps"
  const [fromId, setFromId] = useState(1);
  const [toId, setToId] = useState(5);
  const [routeInfo, setRouteInfo] = useState(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [routeError, setRouteError] = useState("");
  const [selectedPlace, setSelectedPlace] = useState(VERIFIED_BMSCE_LOCATIONS[0]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Live Geolocation state
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsStatus, setGpsStatus] = useState("idle"); // idle | locating | active | out_of_bounds | denied | error
  const [gpsPosition, setGpsPosition] = useState(null); // { lat, lon, accuracy, nearestNode, distToNode }
  const [gpsError, setGpsError] = useState("");
  const watchIdRef = useRef(null);

  // Leaflet refs
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layersRef = useRef({
    walkways: null,
    markers: null,
    route: null,
    gps: null,
  });

  // Sync with backend API while preserving verified OSM coordinates
  useEffect(() => {
    let isCancelled = false;
    const fetchPlaces = async () => {
      try {
        setLoading(true);
        const res = await api.get("/api/campus/locations");
        if (Array.isArray(res.data) && res.data.length > 0 && !isCancelled) {
          const merged = res.data.map((backendPlace) => {
            const verified = VERIFIED_BMSCE_LOCATIONS.find(
              (v) =>
                v.id === backendPlace.id ||
                v.name.toLowerCase() === backendPlace.name?.toLowerCase()
            );
            return {
              ...backendPlace,
              latitude: verified ? verified.latitude : backendPlace.latitude,
              longitude: verified ? verified.longitude : backendPlace.longitude,
              osmVerified: verified ? verified.osmVerified : Boolean(backendPlace.latitude && backendPlace.longitude),
              building: backendPlace.building || verified?.building || "BMSCE",
              floor: backendPlace.floor ?? verified?.floor ?? 0,
              description: backendPlace.description || verified?.description || "",
            };
          });
          setPlaces(merged);
        }
      } catch {
        // Verified OSM dataset already loaded in state
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };
    fetchPlaces();
    return () => {
      isCancelled = true;
    };
  }, []);

  const fromPlace = useMemo(
    () => places.find((p) => p.id === Number(fromId)) || places[0],
    [places, fromId]
  );
  const toPlace = useMemo(
    () => places.find((p) => p.id === Number(toId)) || places[1] || places[0],
    [places, toId]
  );

  // Initialize Leaflet Map restricted to BMSCE Campus
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const campusBounds = L.latLngBounds(
      [12.9392, 77.5634],
      [12.9436, 77.5682]
    );

    const map = L.map(mapContainerRef.current, {
      center: BMSCE_CENTER,
      zoom: 18,
      minZoom: 16,
      maxZoom: 20,
      maxBounds: campusBounds,
      maxBoundsViscosity: 0.9,
      zoomControl: true,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 20,
    }).addTo(map);

    // Draw official BMSCE Campus Boundary (OSM Way 172845845)
    L.polygon(BMSCE_BOUNDARY_POLYGON, {
      color: "#0f766e",
      weight: 2,
      dashArray: "6 4",
      fillColor: "#0f766e",
      fillOpacity: 0.05,
    })
      .bindTooltip("BMSCE Campus Boundary (OSM Way 172845845)")
      .addTo(map);

    layersRef.current.walkways = L.layerGroup().addTo(map);
    layersRef.current.markers = L.layerGroup().addTo(map);
    layersRef.current.route = L.layerGroup().addTo(map);
    layersRef.current.gps = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Render pedestrian walkway network & building markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !layersRef.current.walkways || !layersRef.current.markers) return;

    layersRef.current.walkways.clearLayers();
    const nodesMap = getAllGraphNodes(places);
    OSM_WALKWAY_EDGES.forEach(([u, v]) => {
      const n1 = nodesMap.get(u);
      const n2 = nodesMap.get(v);
      if (n1 && n2) {
        L.polyline(
          [
            [n1.latitude, n1.longitude],
            [n2.latitude, n2.longitude],
          ],
          { color: "#64748b", weight: 2, opacity: 0.35, dashArray: "3 5" }
        ).addTo(layersRef.current.walkways);
      }
    });

    layersRef.current.markers.clearLayers();
    places.forEach((p) => {
      if (typeof p.latitude !== "number" || typeof p.longitude !== "number") return;
      const color = CATEGORY_COLORS[p.category] || "#0f766e";
      const isSelected = selectedPlace?.id === p.id;
      const marker = L.circleMarker([p.latitude, p.longitude], {
        radius: isSelected ? 9 : 7,
        fillColor: color,
        color: "#ffffff",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92,
      });

      const verifiedTag = p.osmVerified
        ? '<span style="color:#0f766e;font-weight:600;">✓ OSM Verified</span>'
        : '<span style="color:#b45309;font-weight:600;">⚠ Verify On-Site</span>';

      marker.bindPopup(
        `<div style="min-width:190px;font-family:inherit;">
          <strong style="font-size:13px;">${p.name}</strong><br/>
          <small style="color:#475569;">${p.building} • ${p.category}</small><br/>
          <small>${verifiedTag}</small>
        </div>`
      );
      marker.on("click", () => setSelectedPlace(p));
      marker.addTo(layersRef.current.markers);
    });
  }, [places, selectedPlace]);

  // Render highlighted route polyline & start/end markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !layersRef.current.route) return;
    layersRef.current.route.clearLayers();

    if (!routeInfo || !routeInfo.coords || routeInfo.coords.length < 2) return;

    // Outer casing + inner Google Maps-style blue/teal route line
    L.polyline(routeInfo.coords, {
      color: "#1e3a8a",
      weight: 8,
      opacity: 0.3,
      lineJoin: "round",
    }).addTo(layersRef.current.route);

    const routeLine = L.polyline(routeInfo.coords, {
      color: "#2563eb",
      weight: 5,
      opacity: 0.95,
      lineJoin: "round",
    }).addTo(layersRef.current.route);

    const startCoord = routeInfo.coords[0];
    const endCoord = routeInfo.coords[routeInfo.coords.length - 1];

    L.marker(startCoord, { icon: createPinIcon("S", "#16a34a", 28) })
      .bindTooltip(`Start: ${routeInfo.startLocationName}`, { direction: "top" })
      .addTo(layersRef.current.route);

    L.marker(endCoord, { icon: createPinIcon("D", "#dc2626", 28) })
      .bindTooltip(`Destination: ${routeInfo.destinationLocationName}`, { direction: "top" })
      .addTo(layersRef.current.route);

    map.fitBounds(routeLine.getBounds(), { padding: [42, 42], maxZoom: 19 });
  }, [routeInfo]);

  // Render live GPS position & accuracy circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !layersRef.current.gps) return;
    layersRef.current.gps.clearLayers();

    if (!gpsPosition) return;
    const { lat, lon, accuracy } = gpsPosition;

    L.circle([lat, lon], {
      radius: Math.min(accuracy || 20, 120),
      color: "#2563eb",
      fillColor: "#3b82f6",
      fillOpacity: 0.14,
      weight: 1,
    }).addTo(layersRef.current.gps);

    L.circleMarker([lat, lon], {
      radius: 7,
      fillColor: "#2563eb",
      color: "#ffffff",
      weight: 2.5,
      fillOpacity: 1,
    })
      .bindTooltip(`Your Location (±${Math.round(accuracy)} m)`)
      .addTo(layersRef.current.gps);
  }, [gpsPosition]);

  // Calculate walking route (supports both location-to-location and live GPS-to-location)
  const computeRoute = useCallback(
    async (overrideGps = null) => {
      const targetDestId = Number(toId);
      const destPlace = places.find((p) => p.id === targetDestId);
      if (!destPlace) return;

      if (fromMode === "gps") {
        const gps = overrideGps || gpsPosition;
        if (!gps) {
          setRouteError("Waiting for your GPS location inside BMSCE campus...");
          return;
        }
        const boundaryCheck = isWithinBmsceCampus(gps.lat, gps.lon);
        if (!boundaryCheck.inside) {
          setRouteError(
            `You are outside the BMSCE campus boundary (~${boundaryCheck.distanceMeters} m from campus center). Walking navigation is restricted to BMSCE.`
          );
          setRouteInfo(null);
          return;
        }

        const nearest = findNearestGraphNode(gps.lat, gps.lon, places);
        if (!nearest) {
          setRouteError("Unable to snap your location to a campus walkway.");
          return;
        }

        setCalculatingRoute(true);
        setRouteError("");

        const result = calculateOsmWalkingRoute(nearest.node.id, targetDestId, places);
        if (!result) {
          setRouteError("No walkable campus pathway found from your current position to that destination.");
          setRouteInfo(null);
          setCalculatingRoute(false);
          return;
        }

        const coords = [
          [gps.lat, gps.lon],
          ...result.routeNodes.map((n) => [n.latitude, n.longitude]),
        ];
        const walkSnapDist = Math.round(
          haversineMeters(gps.lat, gps.lon, nearest.node.latitude, nearest.node.longitude)
        );
        const totalDist = result.totalDistanceMeters + walkSnapDist;
        const instructions =
          walkSnapDist > 8
            ? [`Walk ${walkSnapDist} m to ${nearest.node.name}.`, ...result.instructions.slice(1)]
            : result.instructions;

        setRouteInfo({
          startLocationName: `My Location (±${Math.round(gps.accuracy)} m)`,
          destinationLocationName: destPlace.name,
          totalDistanceMeters: totalDist,
          estimatedMinutes: Math.max(1, Math.ceil(totalDist / 80)),
          coords,
          instructions,
        });
        setCalculatingRoute(false);
        return;
      }

      // Standard Location-to-Location routing
      const startLocId = Number(fromId);
      if (startLocId === targetDestId) {
        setRouteError("Source and destination must be different locations.");
        setRouteInfo(null);
        return;
      }

      setCalculatingRoute(true);
      setRouteError("");

      try {
        const res = await api.get(
          `/api/campus/routes?startLocationId=${startLocId}&endLocationId=${targetDestId}`
        );
        if (res.data && Array.isArray(res.data.route) && res.data.route.length >= 2) {
          const coords = res.data.route
            .filter((n) => typeof n.yCoordinate === "number" && typeof n.xCoordinate === "number")
            .map((n) => [n.yCoordinate, n.xCoordinate]);
          const dist = Math.round(res.data.totalDistanceMeters || 0);
          const instructionsList = Array.isArray(res.data.instructions)
            ? res.data.instructions.map((ins) => ins.instruction || ins)
            : [];

          if (coords.length >= 2) {
            setRouteInfo({
              startLocationName: fromPlace?.name,
              destinationLocationName: destPlace.name,
              totalDistanceMeters: dist,
              estimatedMinutes: Math.max(1, Math.ceil(dist / 80)),
              coords,
              instructions: instructionsList,
            });
            setCalculatingRoute(false);
            return;
          }
        }
      } catch {
        // Fallback to verified client-side OSM Dijkstra graph
      }

      const fallback = calculateOsmWalkingRoute(startLocId, targetDestId, places);
      if (fallback) {
        setRouteInfo({
          startLocationName: fromPlace?.name,
          destinationLocationName: destPlace.name,
          totalDistanceMeters: fallback.totalDistanceMeters,
          estimatedMinutes: Math.max(1, Math.ceil(fallback.totalDistanceMeters / 80)),
          coords: fallback.routeNodes.map((n) => [n.latitude, n.longitude]),
          instructions: fallback.instructions,
        });
      } else {
        setRouteError("Could not find a walkable path between the selected locations.");
        setRouteInfo(null);
      }
      setCalculatingRoute(false);
    },
    [fromMode, fromId, toId, gpsPosition, places, fromPlace]
  );

  // Stop GPS tracking helper
  const stopGpsTracking = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsActive(false);
    setGpsStatus("idle");
    setGpsPosition(null);
    setGpsError("");
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  // Start "Use My Current Location" with live tracking & boundary enforcement
  const handleUseCurrentLocation = () => {
    if (gpsActive) {
      stopGpsTracking();
      setFromMode("location");
      return;
    }

    if (!navigator.geolocation) {
      setGpsStatus("error");
      setGpsError("Geolocation is not supported by your browser.");
      return;
    }

    setFromMode("gps");
    setGpsActive(true);
    setGpsStatus("locating");
    setGpsError("");
    setRouteError("");

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const check = isWithinBmsceCampus(latitude, longitude);
        const nearest = findNearestGraphNode(latitude, longitude, places);
        const nextGps = {
          lat: latitude,
          lon: longitude,
          accuracy: accuracy || 0,
          nearestNode: nearest?.node || null,
          distToNode: nearest?.distanceMeters ?? null,
        };
        setGpsPosition(nextGps);

        if (!check.inside) {
          setGpsStatus("out_of_bounds");
          setGpsError(
            `Outside BMSCE campus (~${check.distanceMeters} m from center). Live navigation is restricted to BMSCE.`
          );
          setRouteInfo(null);
          return;
        }

        setGpsStatus("active");
        setGpsError(
          accuracy > 80
            ? `Low GPS accuracy (±${Math.round(accuracy)} m). Move to an open area for better precision.`
            : ""
        );

        if (mapInstanceRef.current) {
          mapInstanceRef.current.panTo([latitude, longitude]);
        }
        computeRoute(nextGps);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus("denied");
          setGpsError("Location permission denied. Enable location access in your browser settings or pick a campus start point.");
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsStatus("error");
          setGpsError("GPS signal unavailable. Please select a campus start location manually.");
        } else {
          setGpsStatus("error");
          setGpsError("Location request timed out. Try again or select a campus start location.");
        }
        setGpsActive(false);
        setFromMode("location");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    );
  };

  const handleSwap = () => {
    if (fromMode === "gps") {
      stopGpsTracking();
      setFromMode("location");
    }
    const prevFrom = fromId;
    setFromId(toId);
    setToId(prevFrom);
    setRouteInfo(null);
    setRouteError("");
  };

  const categories = useMemo(() => {
    const cats = new Set(places.map((p) => p.category).filter(Boolean));
    return ["All", ...Array.from(cats)];
  }, [places]);

  const filteredPlaces = useMemo(() => {
    return places.filter((p) => {
      const matchesCat = selectedCategory === "All" || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        p.name?.toLowerCase().includes(q) ||
        p.building?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [places, selectedCategory, searchQuery]);

  return (
    <AppLayout activePage="Campus Explorer">
      <div className="eyebrow">REAL-WORLD CAMPUS NAVIGATION • OPENSTREETMAP</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
        <div>
          <h1 style={{ margin: "4px 0" }}>BMSCE Campus Explorer.</h1>
          <p className="muted" style={{ margin: 0, fontSize: "14px" }}>
            Walking directions along verified OpenStreetMap campus pathways (Basavanagudi, Bengaluru).
          </p>
        </div>
        <button
          type="button"
          className={gpsActive ? "" : "secondary"}
          onClick={handleUseCurrentLocation}
          style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "9px 16px", fontSize: "13px" }}
        >
          <LocateFixed size={16} />
          <span>{gpsActive ? "Stop Live GPS" : "Use My Current Location"}</span>
        </button>
      </div>

      {/* GPS Status / Boundary Banner */}
      {(gpsStatus !== "idle" || gpsError) && (
        <div
          className="notice"
          style={{
            marginBottom: "14px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background: gpsStatus === "out_of_bounds" || gpsStatus === "denied" || gpsStatus === "error" ? "#fef2f2" : "#eff6ff",
            color: gpsStatus === "out_of_bounds" || gpsStatus === "denied" || gpsStatus === "error" ? "#991b1b" : "#1e40af",
            border: "1px solid currentColor",
          }}
        >
          {gpsStatus === "locating" ? <Loader2 size={16} className="spin" /> : gpsStatus === "active" ? <CheckCircle2 size={16} /> : <ShieldAlert size={16} />}
          <span style={{ fontSize: "13px" }}>
            {gpsStatus === "locating" && "Acquiring your GPS position…"}
            {gpsStatus === "active" && !gpsError && gpsPosition && `Live GPS active (±${Math.round(gpsPosition.accuracy)} m) • Snapped to ${gpsPosition.nearestNode?.name || "campus walkway"}`}
            {gpsError && gpsError}
          </span>
        </div>
      )}

      {/* Route Planner Card */}
      <div className="card" style={{ marginBottom: "16px", padding: "16px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "12px", alignItems: "end" }}>
          <label className="field" style={{ margin: 0 }}>
            <span style={{ fontSize: "12px", fontWeight: 600 }}>Start Point</span>
            {fromMode === "gps" ? (
              <div style={{ padding: "10px 12px", borderRadius: "6px", border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1e40af", fontSize: "13px", fontWeight: 600 }}>
                Live GPS Location {gpsPosition ? `(±${Math.round(gpsPosition.accuracy)} m)` : "(Locating…)"}
              </div>
            ) : (
              <select value={fromId} onChange={(e) => setFromId(Number(e.target.value))}>
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </label>

          <label className="field" style={{ margin: 0 }}>
            <span style={{ fontSize: "12px", fontWeight: 600 }}>Destination</span>
            <select value={toId} onChange={(e) => setToId(Number(e.target.value))}>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="secondary"
              onClick={handleSwap}
              title="Swap start and destination"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "10px 14px" }}
            >
              <ArrowRightLeft size={15} />
              <span>Swap</span>
            </button>
            <button
              type="button"
              onClick={() => computeRoute()}
              disabled={calculatingRoute}
              style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "10px 18px" }}
            >
              {calculatingRoute ? <Loader2 size={15} className="spin" /> : <Navigation size={15} />}
              <span>{calculatingRoute ? "Routing…" : "Get Directions"}</span>
            </button>
          </div>
        </div>

        {routeError && (
          <div style={{ marginTop: "10px", color: "var(--danger)", fontSize: "13px", display: "flex", alignItems: "center", gap: "6px" }}>
            <AlertCircle size={15} />
            <span>{routeError}</span>
          </div>
        )}
      </div>

      {/* Interactive Map + Turn-by-Turn Panel */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "16px", marginBottom: "20px" }}>
        <div className="card" style={{ padding: "8px", overflow: "hidden", gridColumn: routeInfo ? "span 1" : "1 / -1" }}>
          <div
            ref={mapContainerRef}
            style={{ width: "100%", height: "clamp(360px, 52vh, 520px)", borderRadius: "8px", zIndex: 1 }}
            aria-label="Interactive OpenStreetMap BMSCE Campus Map"
          />
        </div>

        {routeInfo && (
          <div className="card" style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e5e7eb", paddingBottom: "10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Footprints size={18} color="#2563eb" />
                <strong style={{ fontSize: "15px" }}>Walking Route</strong>
              </div>
              <div style={{ display: "flex", gap: "12px", fontSize: "13px", fontWeight: 700, color: "#1e40af" }}>
                <span>{routeInfo.totalDistanceMeters} m</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Clock3 size={14} /> ~{routeInfo.estimatedMinutes} min
                </span>
              </div>
            </div>

            <div style={{ fontSize: "12px", color: "var(--muted)" }}>
              <strong>From:</strong> {routeInfo.startLocationName} <br />
              <strong>To:</strong> {routeInfo.destinationLocationName}
            </div>

            <ol style={{ margin: 0, paddingLeft: "18px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "13px", maxHeight: "340px", overflowY: "auto" }}>
              {routeInfo.instructions.map((step, idx) => (
                <li key={idx} style={{ lineHeight: 1.45 }}>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>

      {/* Campus Directory */}
      <div className="card" style={{ padding: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
          <h3 style={{ margin: 0 }}>Campus Locations ({filteredPlaces.length})</h3>
          <div style={{ position: "relative", minWidth: "220px", flex: "0 1 280px" }}>
            <Search size={15} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "var(--muted)" }} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search buildings, gates, library…"
              style={{ paddingLeft: "32px", margin: 0, width: "100%" }}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={selectedCategory === cat ? "" : "secondary"}
              onClick={() => setSelectedCategory(cat)}
              style={{ padding: "5px 12px", fontSize: "12px", borderRadius: "16px" }}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading && (
          <small className="muted" style={{ display: "block", marginBottom: "10px" }}>
            Syncing campus directory…
          </small>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px" }}>
          {filteredPlaces.map((p) => (
            <div
              key={p.id}
              onClick={() => {
                setSelectedPlace(p);
                if (mapInstanceRef.current && p.latitude && p.longitude) {
                  mapInstanceRef.current.setView([p.latitude, p.longitude], 19);
                }
              }}
              style={{
                border: selectedPlace?.id === p.id ? "1.5px solid var(--teal)" : "1px solid #e2e8f0",
                borderRadius: "8px",
                padding: "12px",
                cursor: "pointer",
                background: selectedPlace?.id === p.id ? "var(--sage)" : "white",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "6px" }}>
                <strong style={{ fontSize: "14px" }}>{p.name}</strong>
                <span
                  style={{
                    fontSize: "10px",
                    fontWeight: 600,
                    padding: "2px 6px",
                    borderRadius: "4px",
                    whiteSpace: "nowrap",
                    background: p.osmVerified ? "#dcfce7" : "#fef3c7",
                    color: p.osmVerified ? "#166534" : "#92400e",
                  }}
                >
                  {p.osmVerified ? "OSM Verified" : "Verify On-Site"}
                </span>
              </div>
              <small className="muted" style={{ display: "block", margin: "4px 0" }}>
                <Building2 size={12} style={{ verticalAlign: "middle", marginRight: "4px" }} />
                {p.building} • {p.category}
              </small>
              <p style={{ margin: "6px 0 10px", fontSize: "12px", color: "#475569", lineHeight: 1.4 }}>
                {p.description}
              </p>
              <div style={{ display: "flex", gap: "6px" }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFromMode("location");
                    setFromId(p.id);
                  }}
                  style={{ padding: "4px 10px", fontSize: "11px" }}
                >
                  Set Start
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setToId(p.id);
                  }}
                  style={{ padding: "4px 10px", fontSize: "11px" }}
                >
                  Set Destination
                </button>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: "14px", fontSize: "12px", color: "var(--muted)", display: "flex", alignItems: "center", gap: "6px" }}>
          <Info size={14} />
          <span>
            Map data &copy; OpenStreetMap contributors. Locations marked <strong>Verify On-Site</strong> are mapped to OSM buildings within BMSCE Way 172845845 and should be confirmed on-site.
          </span>
        </div>
      </div>
    </AppLayout>
  );
}
