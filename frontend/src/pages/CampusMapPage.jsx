import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import AppLayout from "../components/AppLayout";
import api from "../services/api";
import {
  BMSCE_CENTER,
  BMSCE_BOUNDARY_POLYGON,
  VERIFIED_BMSCE_LOCATIONS,
  OSM_WALKWAY_EDGES,
  WALKING_SPEED_MPS,
  getAllGraphNodes,
  isWithinBmsceCampus,
  findNearestGraphNode,
  calculateOsmWalkingRoute,
  buildStructuredSteps,
  computeRouteProgress,
  haversineMeters,
  formatDistance,
  formatDuration,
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
  Compass,
  Crosshair,
  CornerUpLeft,
  CornerUpRight,
  ArrowUp,
  RotateCcw,
  Flag,
  Play,
  Square,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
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

const BMSCE_MAP_BOUNDS = [
  [77.5625, 12.9388], // SW [lng, lat]
  [77.5692, 12.9442], // NE [lng, lat]
];

const OSM_MAPLIBRE_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "&copy; OpenStreetMap contributors",
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: "osm-tiles",
      type: "raster",
      source: "osm",
      minzoom: 0,
      maxzoom: 22,
    },
  ],
};

function createCirclePolygonGeoJson(lat, lon, radiusMeters, points = 36) {
  const coords = [];
  const earthRadius = 6371000;
  const latRad = (lat * Math.PI) / 180;
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI;
    const dLat = (radiusMeters / earthRadius) * Math.cos(angle);
    const dLon = (radiusMeters / (earthRadius * Math.cos(latRad))) * Math.sin(angle);
    coords.push([lon + (dLon * 180) / Math.PI, lat + (dLat * 180) / Math.PI]);
  }
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [coords] },
        properties: {},
      },
    ],
  };
}

function ManeuverIcon({ maneuver, size = 22, color = "currentColor" }) {
  switch (maneuver) {
    case "left":
    case "slight-left":
      return <CornerUpLeft size={size} color={color} aria-hidden="true" />;
    case "right":
    case "slight-right":
      return <CornerUpRight size={size} color={color} aria-hidden="true" />;
    case "uturn":
      return <RotateCcw size={size} color={color} aria-hidden="true" />;
    case "arrive":
      return <Flag size={size} color={color} aria-hidden="true" />;
    case "start":
      return <MapPin size={size} color={color} aria-hidden="true" />;
    default:
      return <ArrowUp size={size} color={color} aria-hidden="true" />;
  }
}

function createPinElement(label, bgColor) {
  const el = document.createElement("div");
  el.style.width = "30px";
  el.style.height = "30px";
  el.style.borderRadius = "50%";
  el.style.background = bgColor;
  el.style.color = "#ffffff";
  el.style.fontWeight = "700";
  el.style.fontSize = "13px";
  el.style.display = "flex";
  el.style.alignItems = "center";
  el.style.justifyContent = "center";
  el.style.border = "2.5px solid #ffffff";
  el.style.boxShadow = "0 3px 8px rgba(0,0,0,0.35)";
  el.style.pointerEvents = "none";
  el.textContent = label;
  return el;
}

function createGpsPuckElement() {
  const wrapper = document.createElement("div");
  wrapper.style.position = "relative";
  wrapper.style.width = "36px";
  wrapper.style.height = "36px";
  wrapper.style.display = "flex";
  wrapper.style.alignItems = "center";
  wrapper.style.justifyContent = "center";
  wrapper.style.pointerEvents = "none";

  const cone = document.createElement("div");
  cone.className = "gps-heading-cone";
  cone.style.position = "absolute";
  cone.style.top = "-8px";
  cone.style.width = "0";
  cone.style.height = "0";
  cone.style.borderLeft = "10px solid transparent";
  cone.style.borderRight = "10px solid transparent";
  cone.style.borderBottom = "18px solid rgba(37, 99, 235, 0.38)";
  cone.style.transformOrigin = "50% 26px";
  cone.style.display = "none";

  const pulse = document.createElement("div");
  pulse.style.position = "absolute";
  pulse.style.width = "26px";
  pulse.style.height = "26px";
  pulse.style.borderRadius = "50%";
  pulse.style.background = "rgba(37, 99, 235, 0.25)";

  const dot = document.createElement("div");
  dot.style.width = "15px";
  dot.style.height = "15px";
  dot.style.borderRadius = "50%";
  dot.style.background = "#2563eb";
  dot.style.border = "2.5px solid #ffffff";
  dot.style.boxShadow = "0 2px 6px rgba(0,0,0,0.35)";
  dot.style.position = "relative";

  wrapper.appendChild(cone);
  wrapper.appendChild(pulse);
  wrapper.appendChild(dot);
  return wrapper;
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
  const [gpsPosition, setGpsPosition] = useState(null);
  const [gpsError, setGpsError] = useState("");
  const watchIdRef = useRef(null);

  // Active Google Maps-style Navigation state
  const [navigating, setNavigating] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [rerouting, setRerouting] = useState(false);
  const [followUser, setFollowUser] = useState(true);
  const [headingUp, setHeadingUp] = useState(true);
  const [mapBearing, setMapBearing] = useState(0);
  const [activeStepIndex, setActiveStepIndex] = useState(1);
  const [liveProgress, setLiveProgress] = useState(null);

  // Refs for callbacks inside watchPosition / map events
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const mapLoadedRef = useRef(false);
  const startMarkerRef = useRef(null);
  const endMarkerRef = useRef(null);
  const gpsMarkerRef = useRef(null);
  const popupRef = useRef(null);
  const lastRerouteAtRef = useRef(0);
  const navigatingRef = useRef(false);
  const routeInfoRef = useRef(null);
  const followUserRef = useRef(true);
  const headingUpRef = useRef(true);
  const placesRef = useRef(places);

  useEffect(() => {
    navigatingRef.current = navigating;
  }, [navigating]);

  useEffect(() => {
    routeInfoRef.current = routeInfo;
  }, [routeInfo]);

  useEffect(() => {
    followUserRef.current = followUser;
  }, [followUser]);

  useEffect(() => {
    headingUpRef.current = headingUp;
  }, [headingUp]);

  useEffect(() => {
    placesRef.current = places;
  }, [places]);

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
              osmVerified: verified
                ? verified.osmVerified
                : Boolean(backendPlace.latitude && backendPlace.longitude),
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

  // Sync GeoJSON sources when map is ready
  const syncPlacesAndWalkways = useCallback(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;

    const nodesMap = getAllGraphNodes(placesRef.current);
    const walkwayFeatures = [];
    OSM_WALKWAY_EDGES.forEach(([u, v]) => {
      const n1 = nodesMap.get(u);
      const n2 = nodesMap.get(v);
      if (n1 && n2) {
        walkwayFeatures.push({
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: [
              [n1.longitude, n1.latitude],
              [n2.longitude, n2.latitude],
            ],
          },
          properties: {},
        });
      }
    });

    const walkwaysSrc = map.getSource("walkways");
    if (walkwaysSrc) {
      walkwaysSrc.setData({ type: "FeatureCollection", features: walkwayFeatures });
    }

    const placeFeatures = placesRef.current
      .filter((p) => typeof p.latitude === "number" && typeof p.longitude === "number")
      .map((p) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.longitude, p.latitude] },
        properties: {
          id: p.id,
          name: p.name,
          building: p.building || "BMSCE",
          category: p.category || "Facilities",
          color: CATEGORY_COLORS[p.category] || "#0f766e",
          osmVerified: Boolean(p.osmVerified),
          selected: selectedPlace?.id === p.id ? 1 : 0,
        },
      }));

    const placesSrc = map.getSource("places");
    if (placesSrc) {
      placesSrc.setData({ type: "FeatureCollection", features: placeFeatures });
    }
  }, [selectedPlace]);

  // Initialize MapLibre GL Map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: OSM_MAPLIBRE_STYLE,
      center: [BMSCE_CENTER[1], BMSCE_CENTER[0]], // [lng, lat]
      zoom: 17.8,
      minZoom: 16,
      maxZoom: 20.5,
      maxBounds: BMSCE_MAP_BOUNDS,
      pitchWithRotate: true,
      dragRotate: true,
      touchZoomRotate: true,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");

    map.on("load", () => {
      mapLoadedRef.current = true;

      // 1. Official BMSCE Campus Boundary (OSM Way 172845845)
      map.addSource("campus-boundary", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              geometry: {
                type: "Polygon",
                coordinates: [BMSCE_BOUNDARY_POLYGON.map(([lat, lon]) => [lon, lat])],
              },
              properties: {},
            },
          ],
        },
      });
      map.addLayer({
        id: "campus-boundary-fill",
        type: "fill",
        source: "campus-boundary",
        paint: {
          "fill-color": "#0f766e",
          "fill-opacity": 0.06,
        },
      });
      map.addLayer({
        id: "campus-boundary-line",
        type: "line",
        source: "campus-boundary",
        paint: {
          "line-color": "#0f766e",
          "line-width": 2,
          "line-dasharray": [3, 2],
        },
      });

      // 2. Pedestrian Walkway Network
      map.addSource("walkways", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "walkways-line",
        type: "line",
        source: "walkways",
        paint: {
          "line-color": "#64748b",
          "line-width": 2,
          "line-opacity": 0.42,
          "line-dasharray": [2, 2],
        },
      });

      // 3. Highlighted Google Maps-style Blue Route
      map.addSource("active-route", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "route-casing",
        type: "line",
        source: "active-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1e3a8a",
          "line-width": 10,
          "line-opacity": 0.35,
        },
      });
      map.addLayer({
        id: "route-line",
        type: "line",
        source: "active-route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#1a73e8",
          "line-width": 6,
          "line-opacity": 0.96,
        },
      });
      map.addLayer({
        id: "route-dashes",
        type: "line",
        source: "active-route",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": "#bfdbfe",
          "line-width": 2,
          "line-dasharray": [0.5, 2.5],
          "line-opacity": 0.9,
        },
      });

      // 4. GPS Accuracy Circle
      map.addSource("gps-accuracy", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "gps-accuracy-fill",
        type: "fill",
        source: "gps-accuracy",
        paint: {
          "fill-color": "#3b82f6",
          "fill-opacity": 0.14,
        },
      });
      map.addLayer({
        id: "gps-accuracy-line",
        type: "line",
        source: "gps-accuracy",
        paint: {
          "line-color": "#2563eb",
          "line-width": 1.2,
          "line-opacity": 0.45,
        },
      });

      // 5. Campus Building & Entrance Markers
      map.addSource("places", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "places-circles",
        type: "circle",
        source: "places",
        paint: {
          "circle-radius": ["case", ["==", ["get", "selected"], 1], 10, 7.5],
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2.2,
          "circle-opacity": 0.94,
        },
      });
      map.addLayer({
        id: "places-labels",
        type: "symbol",
        source: "places",
        minzoom: 17.5,
        layout: {
          "text-field": ["get", "building"],
          "text-size": 11,
          "text-offset": [0, 1.3],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: {
          "text-color": "#0f172a",
          "text-halo-color": "#ffffff",
          "text-halo-width": 1.5,
        },
      });

      map.on("mouseenter", "places-circles", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "places-circles", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", "places-circles", (e) => {
        const feature = e.features?.[0];
        if (!feature) return;
        const props = feature.properties;
        const found = placesRef.current.find((p) => p.id === Number(props.id));
        if (found) setSelectedPlace(found);

        const coords = feature.geometry.coordinates.slice();
        if (popupRef.current) popupRef.current.remove();

        const container = document.createElement("div");
        container.style.fontFamily = "inherit";
        container.style.minWidth = "190px";
        container.innerHTML = `
          <div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:2px;">${props.name}</div>
          <div style="font-size:11px;color:#475569;margin-bottom:4px;">${props.building} &bull; ${props.category}</div>
          <div style="font-size:11px;font-weight:600;color:${props.osmVerified ? "#0f766e" : "#b45309"};margin-bottom:8px;">
            ${props.osmVerified ? "&#10003; OSM Verified" : "&#9888; Verify On-Site"}
          </div>
        `;

        const btnRow = document.createElement("div");
        btnRow.style.display = "flex";
        btnRow.style.gap = "6px";

        const startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.textContent = "Set Start";
        startBtn.style.cssText =
          "padding:4px 8px;font-size:11px;border-radius:5px;border:1px solid #cbd5e1;background:#fff;color:#0f766e;font-weight:600;cursor:pointer;";
        startBtn.onclick = () => {
          setFromMode("location");
          setFromId(Number(props.id));
          popupRef.current?.remove();
        };

        const destBtn = document.createElement("button");
        destBtn.type = "button";
        destBtn.textContent = "Navigate Here";
        destBtn.style.cssText =
          "padding:4px 8px;font-size:11px;border-radius:5px;border:0;background:#1a73e8;color:#fff;font-weight:600;cursor:pointer;";
        destBtn.onclick = () => {
          setToId(Number(props.id));
          popupRef.current?.remove();
        };

        btnRow.appendChild(startBtn);
        btnRow.appendChild(destBtn);
        container.appendChild(btnRow);

        popupRef.current = new maplibregl.Popup({ offset: 12 })
          .setLngLat(coords)
          .setDOMContent(container)
          .addTo(map);
      });

      syncPlacesAndWalkways();
    });

    map.on("rotate", () => {
      setMapBearing(map.getBearing());
    });

    map.on("dragstart", () => {
      if (navigatingRef.current) {
        setFollowUser(false);
      }
    });

    mapRef.current = map;

    return () => {
      popupRef.current?.remove();
      startMarkerRef.current?.remove();
      endMarkerRef.current?.remove();
      gpsMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      mapLoadedRef.current = false;
    };
  }, [syncPlacesAndWalkways]);

  useEffect(() => {
    syncPlacesAndWalkways();
  }, [places, selectedPlace, syncPlacesAndWalkways]);

  // Render active blue route & start/destination markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateRouteLayer = () => {
      const routeSrc = map.getSource("active-route");
      if (!routeSrc) return;

      startMarkerRef.current?.remove();
      startMarkerRef.current = null;
      endMarkerRef.current?.remove();
      endMarkerRef.current = null;

      if (!routeInfo || !routeInfo.coords || routeInfo.coords.length < 2) {
        routeSrc.setData({ type: "FeatureCollection", features: [] });
        return;
      }

      const lngLatCoords = routeInfo.coords.map(([lat, lon]) => [lon, lat]);
      routeSrc.setData({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            geometry: { type: "LineString", coordinates: lngLatCoords },
            properties: {},
          },
        ],
      });

      startMarkerRef.current = new maplibregl.Marker({
        element: createPinElement("S", "#16a34a"),
      })
        .setLngLat(lngLatCoords[0])
        .addTo(map);

      endMarkerRef.current = new maplibregl.Marker({
        element: createPinElement("D", "#dc2626"),
      })
        .setLngLat(lngLatCoords[lngLatCoords.length - 1])
        .addTo(map);

      if (!navigatingRef.current) {
        const bounds = new maplibregl.LngLatBounds(lngLatCoords[0], lngLatCoords[0]);
        lngLatCoords.forEach((c) => bounds.extend(c));
        map.fitBounds(bounds, { padding: 56, maxZoom: 19, duration: 700 });
      }
    };

    if (mapLoadedRef.current) {
      updateRouteLayer();
    } else {
      map.once("load", updateRouteLayer);
    }
  }, [routeInfo]);

  // Render live GPS puck & accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateGpsLayer = () => {
      const accSrc = map.getSource("gps-accuracy");
      if (!gpsPosition) {
        if (accSrc) accSrc.setData({ type: "FeatureCollection", features: [] });
        gpsMarkerRef.current?.remove();
        gpsMarkerRef.current = null;
        return;
      }

      const { lat, lon, accuracy, heading } = gpsPosition;
      if (accSrc) {
        accSrc.setData(createCirclePolygonGeoJson(lat, lon, Math.min(accuracy || 15, 120)));
      }

      if (!gpsMarkerRef.current) {
        gpsMarkerRef.current = new maplibregl.Marker({ element: createGpsPuckElement() })
          .setLngLat([lon, lat])
          .addTo(map);
      } else {
        gpsMarkerRef.current.setLngLat([lon, lat]);
      }

      const cone = gpsMarkerRef.current.getElement().querySelector(".gps-heading-cone");
      if (cone) {
        if (typeof heading === "number" && !Number.isNaN(heading)) {
          cone.style.display = "block";
          cone.style.transform = `rotate(${heading - map.getBearing()}deg)`;
        } else {
          cone.style.display = "none";
        }
      }
    };

    if (mapLoadedRef.current) {
      updateGpsLayer();
    }
  }, [gpsPosition, mapBearing]);

  // Calculate walking route (supports both location-to-location and live GPS-to-location)
  const computeRoute = useCallback(
    async (overrideGps = null, options = {}) => {
      const { preserveNavigation = false } = options;
      const targetDestId = Number(toId);
      const destPlace = placesRef.current.find((p) => p.id === targetDestId);
      if (!destPlace) return null;

      if (!preserveNavigation) {
        setArrived(false);
        setActiveStepIndex(1);
      }

      if (fromMode === "gps" || overrideGps) {
        const gps = overrideGps || gpsPosition;
        if (!gps) {
          setRouteError("Waiting for your GPS location inside BMSCE campus...");
          return null;
        }
        const boundaryCheck = isWithinBmsceCampus(gps.lat, gps.lon);
        if (!boundaryCheck.inside) {
          setRouteError(
            `You are outside the BMSCE campus boundary (~${boundaryCheck.distanceMeters} m from campus center). Walking navigation is restricted to BMSCE.`
          );
          setRouteInfo(null);
          return null;
        }

        const nearest = findNearestGraphNode(gps.lat, gps.lon, placesRef.current);
        if (!nearest) {
          setRouteError("Unable to snap your location to a campus walkway.");
          return null;
        }

        setCalculatingRoute(true);
        setRouteError("");

        const result = calculateOsmWalkingRoute(nearest.node.id, targetDestId, placesRef.current);
        if (!result) {
          setRouteError(
            "No walkable campus pathway found from your current position to that destination."
          );
          setRouteInfo(null);
          setCalculatingRoute(false);
          return null;
        }

        const coords = [
          [gps.lat, gps.lon],
          ...result.routeNodes.map((n) => [n.latitude, n.longitude]),
        ];
        const walkSnapDist = Math.round(
          haversineMeters(gps.lat, gps.lon, nearest.node.latitude, nearest.node.longitude)
        );
        const totalDist = result.totalDistanceMeters + walkSnapDist;

        const steps = [...result.steps];
        if (walkSnapDist > 8 && steps.length > 1) {
          steps[1] = {
            ...steps[1],
            instruction: `Walk ${walkSnapDist} m to ${nearest.node.name}, then ${steps[1].instruction}`,
            distanceMeters: steps[1].distanceMeters + walkSnapDist,
          };
        }

        const nextRoute = {
          startLocationName: `My Location (±${Math.round(gps.accuracy)} m)`,
          destinationLocationName: destPlace.name,
          totalDistanceMeters: totalDist,
          estimatedSeconds: Math.max(30, Math.round(totalDist / WALKING_SPEED_MPS)),
          estimatedMinutes: Math.max(1, Math.ceil(totalDist / 80)),
          coords,
          instructions: steps.map((s) => s.instruction),
          steps,
        };
        setRouteInfo(nextRoute);
        setCalculatingRoute(false);
        return nextRoute;
      }

      // Standard Location-to-Location routing
      const startLocId = Number(fromId);
      if (startLocId === targetDestId) {
        setRouteError("Source and destination must be different locations.");
        setRouteInfo(null);
        return null;
      }

      setCalculatingRoute(true);
      setRouteError("");

      try {
        const res = await api.get(
          `/api/campus/routes?startLocationId=${startLocId}&endLocationId=${targetDestId}`
        );
        if (res.data && Array.isArray(res.data.route) && res.data.route.length >= 2) {
          const validNodes = res.data.route.filter(
            (n) => typeof n.yCoordinate === "number" && typeof n.xCoordinate === "number"
          );
          const coords = validNodes.map((n) => [n.yCoordinate, n.xCoordinate]);
          const dist = Math.round(res.data.totalDistanceMeters || 0);
          const structuredFromNodes = buildStructuredSteps(
            validNodes.map((n, idx) => ({
              id: n.id ?? idx,
              name: n.name || `Waypoint ${idx + 1}`,
              latitude: n.yCoordinate,
              longitude: n.xCoordinate,
            }))
          );
          const instructionsList =
            Array.isArray(res.data.instructions) && res.data.instructions.length > 0
              ? res.data.instructions.map((ins) => ins.instruction || ins)
              : structuredFromNodes.map((s) => s.instruction);

          if (coords.length >= 2) {
            const nextRoute = {
              startLocationName: fromPlace?.name,
              destinationLocationName: destPlace.name,
              totalDistanceMeters: dist,
              estimatedSeconds: Math.max(30, Math.round(dist / WALKING_SPEED_MPS)),
              estimatedMinutes: Math.max(1, Math.ceil(dist / 80)),
              coords,
              instructions: instructionsList,
              steps: structuredFromNodes,
            };
            setRouteInfo(nextRoute);
            setCalculatingRoute(false);
            return nextRoute;
          }
        }
      } catch {
        // Fallback to verified client-side OSM Dijkstra graph
      }

      const fallback = calculateOsmWalkingRoute(startLocId, targetDestId, placesRef.current);
      if (fallback) {
        const nextRoute = {
          startLocationName: fromPlace?.name,
          destinationLocationName: destPlace.name,
          totalDistanceMeters: fallback.totalDistanceMeters,
          estimatedSeconds: fallback.estimatedSeconds,
          estimatedMinutes: Math.max(1, Math.ceil(fallback.totalDistanceMeters / 80)),
          coords: fallback.routeNodes.map((n) => [n.latitude, n.longitude]),
          instructions: fallback.instructions,
          steps: fallback.steps,
        };
        setRouteInfo(nextRoute);
        setCalculatingRoute(false);
        return nextRoute;
      } else {
        setRouteError("Could not find a walkable path between the selected locations.");
        setRouteInfo(null);
        setCalculatingRoute(false);
        return null;
      }
    },
    [fromMode, fromId, toId, gpsPosition, fromPlace]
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

  // Start live GPS tracking with automatic rerouting & arrival detection
  const startGpsTracking = useCallback(
    (autoComputeRoute = true) => {
      if (!navigator.geolocation) {
        setGpsStatus("error");
        setGpsError("Geolocation is not supported by your browser.");
        return;
      }

      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }

      setFromMode("gps");
      setGpsActive(true);
      setGpsStatus("locating");
      setGpsError("");
      setRouteError("");

      watchIdRef.current = navigator.geolocation.watchPosition(
        async (pos) => {
          const { latitude, longitude, accuracy, heading } = pos.coords;
          const check = isWithinBmsceCampus(latitude, longitude);
          const nearest = findNearestGraphNode(latitude, longitude, placesRef.current);
          const nextGps = {
            lat: latitude,
            lon: longitude,
            accuracy: accuracy || 0,
            heading: typeof heading === "number" && !Number.isNaN(heading) ? heading : null,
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
            setLiveProgress(null);
            return;
          }

          setGpsStatus("active");
          setGpsError(
            accuracy > 60
              ? `Low GPS accuracy (±${Math.round(accuracy)} m). Move to an open area for better precision.`
              : ""
          );

          const activeRoute = routeInfoRef.current;
          if (navigatingRef.current && activeRoute?.coords?.length >= 2) {
            const progress = computeRouteProgress(
              latitude,
              longitude,
              activeRoute.coords,
              activeRoute.steps
            );
            if (progress) {
              setLiveProgress(progress);
              setActiveStepIndex(progress.currentStepIndex);

              // Arrival Detection (within 15m of destination)
              if (progress.distanceToDestinationMeters <= 15) {
                setArrived(true);
              } else {
                // Automatic Rerouting if deviated > max(25m, accuracy) with 4s cooldown
                const deviationThreshold = Math.max(25, Math.min(accuracy || 20, 45));
                const now = Date.now();
                if (
                  progress.minDeviationMeters > deviationThreshold &&
                  now - lastRerouteAtRef.current > 4000
                ) {
                  lastRerouteAtRef.current = now;
                  setRerouting(true);
                  await computeRoute(nextGps, { preserveNavigation: true });
                  setRerouting(false);
                }
              }
            }

            // Smooth camera follow in Google Maps style
            if (mapRef.current && followUserRef.current) {
              const targetBearing =
                headingUpRef.current && nextGps.heading !== null
                  ? nextGps.heading
                  : activeRoute.steps?.[progress?.currentStepIndex || 1]?.bearing ?? 0;
              mapRef.current.easeTo({
                center: [longitude, latitude],
                zoom: 19.2,
                pitch: 45,
                bearing: headingUpRef.current ? targetBearing : 0,
                duration: 600,
              });
            }
          } else {
            if (mapRef.current && followUserRef.current) {
              mapRef.current.easeTo({ center: [longitude, latitude], duration: 500 });
            }
            if (autoComputeRoute && !activeRoute) {
              computeRoute(nextGps);
            }
          }
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setGpsStatus("denied");
            setGpsError(
              "Location permission denied. Enable location access in your browser settings or pick a campus start point."
            );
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
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 3000 }
      );
    },
    [computeRoute]
  );

  const handleUseCurrentLocation = () => {
    if (gpsActive) {
      stopGpsTracking();
      setFromMode("location");
      if (navigating) {
        setNavigating(false);
      }
      return;
    }
    startGpsTracking(true);
  };

  // Start / End Google Maps-style Turn-by-Turn Navigation
  const handleStartNavigation = async () => {
    let active = routeInfo;
    if (!active) {
      active = await computeRoute();
    }
    if (!active) return;

    setNavigating(true);
    setArrived(false);
    setFollowUser(true);
    setActiveStepIndex(1);

    if (!gpsActive && navigator.geolocation) {
      startGpsTracking(false);
    }

    if (mapRef.current) {
      const startPt = gpsPosition
        ? [gpsPosition.lon, gpsPosition.lat]
        : [active.coords[0][1], active.coords[0][0]];
      const initialBearing = active.steps?.[1]?.bearing ?? 0;
      mapRef.current.easeTo({
        center: startPt,
        zoom: 19.2,
        pitch: 45,
        bearing: headingUp ? initialBearing : 0,
        duration: 800,
      });
    }
  };

  const handleEndNavigation = () => {
    setNavigating(false);
    setArrived(false);
    setRerouting(false);
    setLiveProgress(null);
    setFollowUser(true);
    if (mapRef.current) {
      mapRef.current.easeTo({ pitch: 0, bearing: 0, zoom: 17.8, duration: 600 });
    }
  };

  const handleRecenter = () => {
    setFollowUser(true);
    const map = mapRef.current;
    if (!map) return;

    if (gpsPosition && gpsStatus === "active") {
      map.easeTo({
        center: [gpsPosition.lon, gpsPosition.lat],
        zoom: navigating ? 19.2 : 18.5,
        pitch: navigating ? 45 : 0,
        duration: 600,
      });
    } else if (routeInfo?.coords?.length >= 2) {
      const bounds = new maplibregl.LngLatBounds(
        [routeInfo.coords[0][1], routeInfo.coords[0][0]],
        [routeInfo.coords[0][1], routeInfo.coords[0][0]]
      );
      routeInfo.coords.forEach(([lat, lon]) => bounds.extend([lon, lat]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 19, duration: 600 });
    } else {
      map.easeTo({
        center: [BMSCE_CENTER[1], BMSCE_CENTER[0]],
        zoom: 17.8,
        pitch: 0,
        bearing: 0,
        duration: 600,
      });
    }
  };

  const handleCompassClick = () => {
    const map = mapRef.current;
    if (!map) return;
    if (navigating) {
      const nextHeadingUp = !headingUp;
      setHeadingUp(nextHeadingUp);
      if (!nextHeadingUp) {
        map.easeTo({ bearing: 0, duration: 450 });
      }
    } else {
      map.easeTo({ bearing: 0, pitch: 0, duration: 450 });
    }
  };

  const handleSwap = () => {
    if (navigating) handleEndNavigation();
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

  const currentStep = routeInfo?.steps?.[activeStepIndex] || routeInfo?.steps?.[0];
  const nextStep = routeInfo?.steps?.[activeStepIndex + 1];

  const remainingDist = liveProgress
    ? liveProgress.remainingDistanceMeters
    : routeInfo?.totalDistanceMeters ?? 0;
  const remainingSec = liveProgress
    ? liveProgress.remainingSeconds
    : routeInfo?.estimatedSeconds ?? 0;
  const [etaClock, setEtaClock] = useState("");
  useEffect(() => {
    if (!routeInfo) {
      setEtaClock("");
      return;
    }
    const updateClock = () => {
      const arrivalDate = new Date(Date.now() + remainingSec * 1000);
      setEtaClock(arrivalDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, [routeInfo, remainingSec]);

  return (
    <AppLayout activePage="Campus Explorer">
      <div className="eyebrow">REAL-WORLD CAMPUS NAVIGATION • MAPLIBRE &amp; OPENSTREETMAP</div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "16px",
        }}
      >
        <div>
          <h1 style={{ margin: "4px 0" }}>BMSCE Campus Explorer.</h1>
          <p className="muted" style={{ margin: 0, fontSize: "14px" }}>
            Google Maps-style walking navigation along verified OpenStreetMap campus pathways.
          </p>
        </div>
        <button
          type="button"
          className={gpsActive ? "" : "secondary"}
          onClick={handleUseCurrentLocation}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "9px 16px",
            fontSize: "13px",
            minHeight: "40px",
          }}
        >
          <LocateFixed size={16} aria-hidden="true" />
          <span>{gpsActive ? "Stop Live GPS" : "Use My Current Location"}</span>
        </button>
      </div>

      {/* GPS Status / Boundary Banner */}
      {(gpsStatus !== "idle" || gpsError) && (
        <div
          role="status"
          aria-live="polite"
          className="notice"
          style={{
            marginBottom: "14px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            background:
              gpsStatus === "out_of_bounds" || gpsStatus === "denied" || gpsStatus === "error"
                ? "#fef2f2"
                : gpsError
                  ? "#fffbeb"
                  : "#eff6ff",
            color:
              gpsStatus === "out_of_bounds" || gpsStatus === "denied" || gpsStatus === "error"
                ? "#991b1b"
                : gpsError
                  ? "#92400e"
                  : "#1e40af",
            border: "1px solid currentColor",
          }}
        >
          {gpsStatus === "locating" ? (
            <Loader2 size={16} className="spin" aria-hidden="true" />
          ) : gpsStatus === "active" && !gpsError ? (
            <CheckCircle2 size={16} aria-hidden="true" />
          ) : (
            <ShieldAlert size={16} aria-hidden="true" />
          )}
          <span style={{ fontSize: "13px" }}>
            {gpsStatus === "locating" && "Acquiring your GPS position…"}
            {gpsStatus === "active" &&
              !gpsError &&
              gpsPosition &&
              `Live GPS active (±${Math.round(gpsPosition.accuracy)} m) • Snapped to ${
                gpsPosition.nearestNode?.name || "campus walkway"
              }`}
            {gpsError && gpsError}
          </span>
        </div>
      )}

      {/* Route Planner Card */}
      <div className="card" style={{ marginBottom: "16px", padding: "16px" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "12px",
            alignItems: "end",
          }}
        >
          <label className="field" style={{ margin: 0 }}>
            <span style={{ fontSize: "12px", fontWeight: 600 }}>Start Point</span>
            <select
              value={fromMode === "gps" ? "gps" : fromId}
              onChange={(e) => {
                if (e.target.value === "gps") {
                  startGpsTracking(true);
                } else {
                  if (gpsActive) stopGpsTracking();
                  setFromMode("location");
                  setFromId(Number(e.target.value));
                }
              }}
            >
              <option value="gps">
                My Current Location (Live GPS){gpsPosition ? ` ±${Math.round(gpsPosition.accuracy)} m` : ""}
              </option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field" style={{ margin: 0 }}>
            <span style={{ fontSize: "12px", fontWeight: 600 }}>Destination</span>
            <select
              value={toId}
              onChange={(e) => {
                setToId(Number(e.target.value));
                if (navigating) setArrived(false);
              }}
            >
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
              aria-label="Swap start and destination"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "10px 14px",
                minHeight: "40px",
              }}
            >
              <ArrowRightLeft size={15} aria-hidden="true" />
              <span>Swap</span>
            </button>

            <button
              type="button"
              className={routeInfo ? "secondary" : ""}
              onClick={() => computeRoute()}
              disabled={calculatingRoute}
              style={{
                flex: 1,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "10px 16px",
                minHeight: "40px",
              }}
            >
              {calculatingRoute ? (
                <Loader2 size={15} className="spin" aria-hidden="true" />
              ) : (
                <Navigation size={15} aria-hidden="true" />
              )}
              <span>{calculatingRoute ? "Routing…" : "Get Directions"}</span>
            </button>

            {!navigating ? (
              <button
                type="button"
                onClick={handleStartNavigation}
                disabled={calculatingRoute}
                style={{
                  flex: 1,
                  background: "#1a73e8",
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "10px 16px",
                  minHeight: "40px",
                }}
              >
                <Play size={15} aria-hidden="true" />
                <span>Start Navigation</span>
              </button>
            ) : (
              <button
                type="button"
                className="danger"
                onClick={handleEndNavigation}
                style={{
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  padding: "10px 16px",
                  minHeight: "40px",
                }}
              >
                <Square size={14} aria-hidden="true" />
                <span>End Navigation</span>
              </button>
            )}
          </div>
        </div>

        {routeError && (
          <div
            role="alert"
            style={{
              marginTop: "10px",
              color: "var(--danger)",
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <AlertCircle size={15} aria-hidden="true" />
            <span>{routeError}</span>
          </div>
        )}
      </div>

      {/* Interactive MapLibre Map + Turn-by-Turn Panel */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "16px",
          marginBottom: "20px",
        }}
      >
        <div
          className="card"
          style={{
            padding: "8px",
            overflow: "hidden",
            position: "relative",
            gridColumn: routeInfo ? "span 1" : "1 / -1",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "clamp(380px, 56vh, 560px)",
              borderRadius: "8px",
              overflow: "hidden",
            }}
          >
            <div
              ref={mapContainerRef}
              style={{ width: "100%", height: "100%" }}
              aria-label="Interactive MapLibre OpenStreetMap BMSCE Campus Map"
            />

            {/* Top Google Maps-Style Navigation Banner */}
            {navigating && routeInfo && (
              <div
                role="region"
                aria-label="Active walking navigation instruction"
                style={{
                  position: "absolute",
                  top: "12px",
                  left: "12px",
                  right: "64px",
                  zIndex: 10,
                  borderRadius: "12px",
                  overflow: "hidden",
                  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.28)",
                }}
              >
                {arrived ? (
                  <div
                    style={{
                      background: "#15803d",
                      color: "#ffffff",
                      padding: "14px 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <Flag size={22} aria-hidden="true" />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "15px" }}>
                          You have arrived!
                        </div>
                        <div style={{ fontSize: "12px", opacity: 0.92 }}>
                          {routeInfo.destinationLocationName}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleEndNavigation}
                      style={{
                        background: "#ffffff",
                        color: "#15803d",
                        fontWeight: 700,
                        padding: "7px 14px",
                        fontSize: "12px",
                      }}
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        background: "#0f766e",
                        color: "#ffffff",
                        padding: "12px 14px",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                      }}
                    >
                      <div
                        style={{
                          width: "42px",
                          height: "42px",
                          borderRadius: "10px",
                          background: "rgba(255,255,255,0.16)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <ManeuverIcon maneuver={currentStep?.maneuver} size={24} color="#ffffff" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          {liveProgress && (
                            <span style={{ fontWeight: 800, fontSize: "16px" }}>
                              {formatDistance(liveProgress.distanceToNextTurnMeters)}
                            </span>
                          )}
                          {rerouting && (
                            <span
                              style={{
                                fontSize: "11px",
                                fontWeight: 700,
                                background: "#fef3c7",
                                color: "#92400e",
                                padding: "2px 7px",
                                borderRadius: "999px",
                              }}
                            >
                              Rerouting…
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: "13.5px", fontWeight: 600, lineHeight: 1.35 }}>
                          {currentStep?.instruction}
                        </div>
                      </div>
                    </div>
                    {nextStep && (
                      <div
                        style={{
                          background: "#134e4a",
                          color: "#ccfbf1",
                          padding: "6px 14px",
                          fontSize: "12px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                        }}
                      >
                        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          Then: {nextStep.instruction}
                        </span>
                        <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                          <button
                            type="button"
                            aria-label="Previous step"
                            disabled={activeStepIndex <= 1}
                            onClick={() => setActiveStepIndex((i) => Math.max(1, i - 1))}
                            style={{
                              padding: "2px 6px",
                              background: "rgba(255,255,255,0.15)",
                              color: "#fff",
                              opacity: activeStepIndex <= 1 ? 0.4 : 1,
                            }}
                          >
                            <ChevronLeft size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next step"
                            disabled={activeStepIndex >= (routeInfo.steps?.length || 1) - 1}
                            onClick={() =>
                              setActiveStepIndex((i) =>
                                Math.min((routeInfo.steps?.length || 1) - 1, i + 1)
                              )
                            }
                            style={{
                              padding: "2px 6px",
                              background: "rgba(255,255,255,0.15)",
                              color: "#fff",
                              opacity:
                                activeStepIndex >= (routeInfo.steps?.length || 1) - 1 ? 0.4 : 1,
                            }}
                          >
                            <ChevronRight size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Floating Map Controls (Compass, Recenter, Zoom) */}
            <div
              style={{
                position: "absolute",
                top: "12px",
                right: "12px",
                zIndex: 10,
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <button
                type="button"
                onClick={handleCompassClick}
                aria-label={
                  navigating
                    ? headingUp
                      ? "Switch to North-up map orientation"
                      : "Switch to Heading-up map orientation"
                    : "Reset map compass to North"
                }
                title={navigating ? (headingUp ? "Heading-up (tap for North-up)" : "North-up") : "Reset North"}
                style={{
                  width: "42px",
                  height: "42px",
                  padding: 0,
                  borderRadius: "50%",
                  background: "#ffffff",
                  color: Math.abs(mapBearing) > 2 ? "#1a73e8" : "#1e293b",
                  border: "1px solid #cbd5e1",
                  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.18)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Compass
                  size={20}
                  aria-hidden="true"
                  style={{
                    transform: `rotate(${-mapBearing}deg)`,
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>

              <button
                type="button"
                onClick={handleRecenter}
                aria-label="Recenter map"
                title="Recenter map"
                style={{
                  width: "42px",
                  height: "42px",
                  padding: 0,
                  borderRadius: "50%",
                  background: !followUser && navigating ? "#1a73e8" : "#ffffff",
                  color: !followUser && navigating ? "#ffffff" : "#1e293b",
                  border: "1px solid #cbd5e1",
                  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.18)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Crosshair size={19} aria-hidden="true" />
              </button>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: "1px solid #cbd5e1",
                  boxShadow: "0 2px 8px rgba(15, 23, 42, 0.18)",
                  background: "#ffffff",
                }}
              >
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
                  style={{
                    width: "42px",
                    height: "40px",
                    padding: 0,
                    borderRadius: 0,
                    background: "#ffffff",
                    color: "#1e293b",
                    borderBottom: "1px solid #e2e8f0",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
                  style={{
                    width: "42px",
                    height: "40px",
                    padding: 0,
                    borderRadius: 0,
                    background: "#ffffff",
                    color: "#1e293b",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Bottom Active Navigation Bar */}
            {navigating && routeInfo && !arrived && (
              <div
                style={{
                  position: "absolute",
                  bottom: "12px",
                  left: "12px",
                  right: "12px",
                  zIndex: 10,
                  background: "#ffffff",
                  borderRadius: "12px",
                  padding: "10px 14px",
                  boxShadow: "0 6px 20px rgba(15, 23, 42, 0.22)",
                  border: "1px solid #e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap" }}>
                  <span style={{ fontSize: "18px", fontWeight: 800, color: "#15803d" }}>
                    {formatDuration(remainingSec)}
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: "#475569" }}>
                    ({formatDistance(remainingDist)})
                  </span>
                  <span style={{ fontSize: "12px", color: "#64748b" }}>
                    Arrive ~{etaClock}
                  </span>
                </div>
                <button
                  type="button"
                  className="danger"
                  onClick={handleEndNavigation}
                  style={{ padding: "8px 14px", fontSize: "12.5px", fontWeight: 700 }}
                >
                  End Navigation
                </button>
              </div>
            )}
          </div>
        </div>

        {routeInfo && (
          <div
            className="card"
            style={{
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "1px solid #e5e7eb",
                paddingBottom: "10px",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Footprints size={18} color="#1a73e8" aria-hidden="true" />
                <strong style={{ fontSize: "15px" }}>Turn-by-Turn Walking Route</strong>
              </div>
              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  fontSize: "13px",
                  fontWeight: 700,
                  color: "#1e40af",
                }}
              >
                <span>{formatDistance(remainingDist)}</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                  <Clock3 size={14} aria-hidden="true" /> ~{formatDuration(remainingSec)}
                </span>
              </div>
            </div>

            <div style={{ fontSize: "12px", color: "var(--muted)" }}>
              <strong>From:</strong> {routeInfo.startLocationName} <br />
              <strong>To:</strong> {routeInfo.destinationLocationName}
            </div>

            <ol
              style={{
                margin: 0,
                paddingLeft: 0,
                listStyle: "none",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                fontSize: "13px",
                maxHeight: "360px",
                overflowY: "auto",
              }}
            >
              {(routeInfo.steps || []).map((step, idx) => {
                const isCurrent = navigating && idx === activeStepIndex;
                return (
                  <li
                    key={step.id ?? idx}
                    onClick={() => {
                      if (navigating) setActiveStepIndex(idx);
                      if (mapRef.current && step.fromNode) {
                        mapRef.current.easeTo({
                          center: [step.fromNode.longitude, step.fromNode.latitude],
                          zoom: 19,
                          duration: 450,
                        });
                      }
                    }}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "10px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      background: isCurrent ? "#eff6ff" : "#f8fafc",
                      border: isCurrent ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                    }}
                  >
                    <span
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        background: isCurrent ? "#1a73e8" : "#e2e8f0",
                        color: isCurrent ? "#ffffff" : "#334155",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        marginTop: "1px",
                      }}
                    >
                      <ManeuverIcon
                        maneuver={step.maneuver}
                        size={14}
                        color={isCurrent ? "#ffffff" : "#334155"}
                      />
                    </span>
                    <div style={{ flex: 1, lineHeight: 1.4 }}>
                      <div style={{ fontWeight: isCurrent ? 700 : 500, color: "#0f172a" }}>
                        {step.instruction}
                      </div>
                      {step.distanceMeters > 0 && (
                        <small style={{ color: "#64748b" }}>
                          {formatDistance(step.distanceMeters)} • ~{formatDuration(step.durationSeconds)}
                        </small>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      {/* Campus Directory */}
      <div className="card" style={{ padding: "18px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <h3 style={{ margin: 0 }}>Campus Locations ({filteredPlaces.length})</h3>
          <div style={{ position: "relative", minWidth: "220px", flex: "0 1 280px" }}>
            <Search
              size={15}
              aria-hidden="true"
              style={{
                position: "absolute",
                left: "10px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--muted)",
              }}
            />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search buildings, gates, library…"
              aria-label="Search campus locations"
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

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: "12px",
          }}
        >
          {filteredPlaces.map((p) => (
            <div
              key={p.id}
              onClick={() => {
                setSelectedPlace(p);
                if (mapRef.current && p.latitude && p.longitude) {
                  mapRef.current.easeTo({
                    center: [p.longitude, p.latitude],
                    zoom: 19,
                    duration: 550,
                  });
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
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "6px",
                }}
              >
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
                <Building2 size={12} aria-hidden="true" style={{ verticalAlign: "middle", marginRight: "4px" }} />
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
                    if (gpsActive) stopGpsTracking();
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

        <div
          style={{
            marginTop: "14px",
            fontSize: "12px",
            color: "var(--muted)",
            display: "flex",
            alignItems: "center",
            gap: "6px",
          }}
        >
          <Info size={14} aria-hidden="true" />
          <span>
            Map data &copy; OpenStreetMap contributors. Locations marked{" "}
            <strong>Verify On-Site</strong> are mapped to OSM buildings within BMSCE Way 172845845
            and should be confirmed on-site.
          </span>
        </div>
      </div>
    </AppLayout>
  );
}
