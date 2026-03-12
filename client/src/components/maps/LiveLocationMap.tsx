import { useEffect, useMemo, useRef, useState } from "react";
import type { CareCenter, Pharmacy } from "@shared/schema";

declare global {
  interface Window {
    L?: any;
  }
}

const LAST_USER_COORDS_KEY = "aushadhara_last_user_coords";
const LEAFLET_CSS_ID = "leaflet-css";
const LEAFLET_SCRIPT_ID = "leaflet-script";
const NEARBY_RADIUS_KM = 12;
const MAX_PHARMACY_MARKERS = 15;
const MAX_HOSPITAL_MARKERS = 10;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

function loadLeaflet(): Promise<void> {
  if (window.L) return Promise.resolve();

  return new Promise((resolve, reject) => {
    if (!document.getElementById(LEAFLET_CSS_ID)) {
      const css = document.createElement("link");
      css.id = LEAFLET_CSS_ID;
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(css);
    }

    const existing = document.getElementById(LEAFLET_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Leaflet failed to load.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = LEAFLET_SCRIPT_ID;
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Leaflet failed to load."));
    document.head.appendChild(script);
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

type Props = {
  pharmacies: Pharmacy[];
  hospitals?: CareCenter[];
  userCoords?: { lat: number; lng: number } | null;
};

type MapPoint = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  kind: "USER" | "PHARMACY" | "HOSPITAL";
};

function createDivIcon(color: string, pulse = false) {
  const pulseMarkup = pulse
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:${color};opacity:0.22;"></span>`
    : "";

  return window.L.divIcon({
    className: "",
    html: `
      <div style="position:relative;width:20px;height:20px;">
        ${pulseMarkup}
        <span style="position:absolute;inset:0;border-radius:9999px;background:${color};border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.28);"></span>
      </div>
    `,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -12],
  });
}

export function LiveLocationMap({ pharmacies, hospitals = [], userCoords = null }: Props) {
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const layerGroupRef = useRef<any>(null);
  const watchIdRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string>("user");

  useEffect(() => {
    if (!currentCoords) {
      const saved = localStorage.getItem(LAST_USER_COORDS_KEY);
      if (!saved) return;
      try {
        const parsed = JSON.parse(saved) as { lat: number; lng: number };
        if (Number.isFinite(parsed?.lat) && Number.isFinite(parsed?.lng)) {
          setCurrentCoords(parsed);
        }
      } catch {
        // ignore stale cache
      }
    }
  }, [currentCoords]);

  useEffect(() => {
    if (userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lng)) {
      setCurrentCoords(userCoords);
      localStorage.setItem(LAST_USER_COORDS_KEY, JSON.stringify(userCoords));
    }
  }, [userCoords]);

  useEffect(() => {
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }

    const applyCoords = (lat: number, lng: number) => {
      const next = { lat, lng };
      setCurrentCoords(next);
      localStorage.setItem(LAST_USER_COORDS_KEY, JSON.stringify(next));
      setError(null);
    };

    navigator.geolocation.getCurrentPosition(
      (position) => applyCoords(position.coords.latitude, position.coords.longitude),
      () => setError("Location permission denied. Enable GPS access to view nearby pharmacies and hospitals."),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 3000 },
    );

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => applyCoords(position.coords.latitude, position.coords.longitude),
      () => setError("Live location update failed. Using the last known location."),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const nearbyPharmacies = useMemo<MapPoint[]>(() => {
    if (!currentCoords) return [];

    return pharmacies
      .filter((p) => p.status === "APPROVED" && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)))
      .map((pharmacy) => ({
        id: `pharmacy-${pharmacy.id}`,
        name: pharmacy.storeName,
        address: pharmacy.address,
        lat: Number(pharmacy.lat),
        lng: Number(pharmacy.lng),
        distanceKm: distanceKm(currentCoords.lat, currentCoords.lng, Number(pharmacy.lat), Number(pharmacy.lng)),
        kind: "PHARMACY" as const,
      }))
      .filter((point) => point.distanceKm <= NEARBY_RADIUS_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, MAX_PHARMACY_MARKERS);
  }, [pharmacies, currentCoords]);

  const nearbyHospitals = useMemo<MapPoint[]>(() => {
    if (!currentCoords) return [];

    return hospitals
      .filter((h) => h.centerType === "HOSPITAL" && Number.isFinite(Number(h.lat)) && Number.isFinite(Number(h.lng)))
      .map((hospital) => ({
        id: `hospital-${hospital.id}`,
        name: hospital.name,
        address: hospital.address,
        lat: Number(hospital.lat),
        lng: Number(hospital.lng),
        distanceKm: distanceKm(currentCoords.lat, currentCoords.lng, Number(hospital.lat), Number(hospital.lng)),
        kind: "HOSPITAL" as const,
      }))
      .filter((point) => point.distanceKm <= NEARBY_RADIUS_KM)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, MAX_HOSPITAL_MARKERS);
  }, [hospitals, currentCoords]);

  const points = useMemo<MapPoint[]>(() => {
    if (!currentCoords) return [];

    return [
      {
        id: "user",
        name: "Your live location",
        address: `${currentCoords.lat.toFixed(6)}, ${currentCoords.lng.toFixed(6)}`,
        lat: currentCoords.lat,
        lng: currentCoords.lng,
        distanceKm: 0,
        kind: "USER",
      },
      ...nearbyPharmacies,
      ...nearbyHospitals,
    ];
  }, [currentCoords, nearbyPharmacies, nearbyHospitals]);

  const selectedPoint =
    points.find((point) => point.id === selectedPointId) ??
    points.find((point) => point.kind !== "USER") ??
    points[0] ??
    null;

  useEffect(() => {
    let cancelled = false;

    const initializeMap = async () => {
      try {
        await loadLeaflet();
        if (cancelled || !mapElementRef.current || mapRef.current || !window.L) return;

        const map = window.L.map(mapElementRef.current, {
          zoomControl: true,
          attributionControl: true,
        }).setView([16.5449, 81.5212], 13);

        window.L.tileLayer("https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png", {
          subdomains: "abcd",
          maxZoom: 20,
          attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
        }).addTo(map);

        layerGroupRef.current = window.L.layerGroup().addTo(map);
        mapRef.current = map;
        setMapReady(true);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Map failed to load.");
      }
    };

    void initializeMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layerGroupRef.current = null;
      setMapReady(false);
    };
  }, []);

  useEffect(() => {
    if (!mapReady || !mapRef.current || !layerGroupRef.current || !window.L) return;

    const layerGroup = layerGroupRef.current;
    layerGroup.clearLayers();

    if (!currentCoords) return;

    const bounds: Array<[number, number]> = [];

    points.forEach((point) => {
      const color =
        point.kind === "USER"
          ? "#2563eb"
          : point.kind === "PHARMACY"
            ? "#16a34a"
            : "#dc2626";

      const marker = window.L.marker([point.lat, point.lng], {
        icon: createDivIcon(color, point.kind === "USER"),
      });

      marker.bindPopup(`
        <div style="min-width:180px;font-family:system-ui,sans-serif;">
          <strong>${escapeHtml(point.name)}</strong><br/>
          ${escapeHtml(point.address)}<br/>
          <span style="color:#64748b;">${point.distanceKm.toFixed(1)} km away</span>
        </div>
      `);
      marker.on("click", () => setSelectedPointId(point.id));
      marker.addTo(layerGroup);
      bounds.push([point.lat, point.lng]);
    });

    if (bounds.length === 1) {
      mapRef.current.setView(bounds[0], 15);
      return;
    }

    mapRef.current.fitBounds(bounds, { padding: [40, 40] });
  }, [mapReady, currentCoords, points]);

  return (
    <div className="space-y-4">
      <div className="text-sm text-muted-foreground">
        Blue marker: your live GPS. Green markers: nearby approved pharmacies. Red markers: nearby hospitals.
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-blue-500/10 px-3 py-1 font-semibold text-blue-700">You: {currentCoords ? 1 : 0}</span>
        <span className="rounded-full bg-green-500/10 px-3 py-1 font-semibold text-green-700">Nearby pharmacies: {nearbyPharmacies.length}</span>
        <span className="rounded-full bg-red-500/10 px-3 py-1 font-semibold text-red-700">Nearby hospitals: {nearbyHospitals.length}</span>
      </div>

      {currentCoords ? (
        <div className="text-xs text-muted-foreground">
          Live coordinates: {currentCoords.lat.toFixed(6)}, {currentCoords.lng.toFixed(6)}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-hidden rounded-2xl border">
          <div className="flex items-center justify-between border-b bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
            <span>Patient-centered live map</span>
            <span>Base map hides shop and building labels</span>
          </div>
          <div
            ref={mapElementRef}
            className="w-full bg-muted/10"
            style={{ height: "520px", minHeight: "520px" }}
          />
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="text-sm font-semibold text-foreground">
              {selectedPoint?.name ?? "Nearby place details"}
            </div>
            <div className="mt-2 text-sm text-muted-foreground">
              {selectedPoint?.address ?? "Select a marker to see its details."}
            </div>
            {selectedPoint ? (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                  {selectedPoint.kind === "USER"
                    ? "Patient"
                    : selectedPoint.kind === "PHARMACY"
                      ? "Pharmacy"
                      : "Hospital"}
                </span>
                <span className="rounded-full bg-muted px-2 py-1 text-muted-foreground">
                  {selectedPoint.distanceKm.toFixed(1)} km away
                </span>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="mb-3 text-sm font-semibold text-foreground">Nearby locations list</div>
            <div className="space-y-2">
              {points.length <= 1 ? (
                <div className="text-sm text-muted-foreground">No nearby hospitals or pharmacies inside the configured radius.</div>
              ) : (
                points
                  .filter((point) => point.kind !== "USER")
                  .sort((a, b) => a.distanceKm - b.distanceKm)
                  .map((point) => (
                    <button
                      key={point.id}
                      type="button"
                      onClick={() => setSelectedPointId(point.id)}
                      className="flex w-full items-start justify-between rounded-xl border px-3 py-2 text-left hover:bg-muted/50"
                    >
                      <div>
                        <div className="text-sm font-medium text-foreground">{point.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {point.kind === "PHARMACY" ? "Approved pharmacy" : "Hospital"}
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-muted-foreground">
                        {point.distanceKm.toFixed(1)} km
                      </div>
                    </button>
                  ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
