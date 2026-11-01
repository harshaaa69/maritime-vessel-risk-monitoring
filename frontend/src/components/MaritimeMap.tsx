
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import {
  AlertCircle,
  ArrowUpRight,
  Clock3,
  MapPin,
  Navigation2,
  RefreshCw,
  Route,
  Ship,
  X,
} from "lucide-react";
import {
  getVesselPositions,
  getVesselPrediction,
  getVesselTrajectory,
  type VesselPosition,
  type VesselPrediction,
  type VesselTrajectory,
} from "@/lib/api";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER: [number, number] = [37, 24];
const DEFAULT_ZOOM = 7;

function createVesselIcon(selected: boolean) {
  const size = selected ? 34 : 24;

  return L.divIcon({
    className: "nava-vessel-marker",
    html: `<div style="width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;border:${selected ? 2 : 1}px solid #a6e5db;border-radius:50%;background:#102b35;box-shadow:0 0 0 ${selected ? 7 : 0}px rgba(166,229,219,0.12)">
      <div style="height:${selected ? 10 : 7}px;width:${selected ? 10 : 7}px;background:#a6e5db;transform:rotate(45deg)"></div>
    </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const vesselIcon = createVesselIcon(false);
const selectedIcon = createVesselIcon(true);

function validCoordinate(lat: number, lon: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function formatTimestamp(timestamp: string) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return (
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}

function MapFocus({ vessel }: { vessel: VesselPosition | null }) {
  const map = useMap();

  useEffect(() => {
    if (vessel) {
      map.flyTo(
        [vessel.latitude, vessel.longitude],
        Math.max(map.getZoom(), 9),
        { duration: 1 }
      );
    }
  }, [map, vessel]);

  return null;
}

function MapBounds({ vessels }: { vessels: VesselPosition[] }) {
  const map = useMap();

  useEffect(() => {
    if (vessels.length === 0) return;

    const bounds = L.latLngBounds(
      vessels.map((vessel) => [vessel.latitude, vessel.longitude])
    );

    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [40, 40],
        maxZoom: 9,
        animate: false,
      });
    }
  }, [map, vessels]);

  return null;
}

export default function MaritimeMap() {
  const [vessels, setVessels] = useState<VesselPosition[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [trajectory, setTrajectory] = useState<VesselTrajectory | null>(null);
  const [prediction, setPrediction] = useState<VesselPrediction | null>(null);
  const [loading, setLoading] = useState(true);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trajectoryError, setTrajectoryError] = useState<string | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState("");
  const [showPrediction, setShowPrediction] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadVessels() {
      try {
        const result = await getVesselPositions(100, controller.signal);

        if (!controller.signal.aborted) {
          setVessels(
            result.vessels.filter((vessel) =>
              validCoordinate(vessel.latitude, vessel.longitude)
            )
          );
          setError(null);
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setVessels([]);
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to retrieve vessel positions."
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadVessels();
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (selectedId === null) return;

    const controller = new AbortController();

    async function loadDetails() {
      const [history, forecast] = await Promise.allSettled([
        getVesselTrajectory(selectedId as number, 200, controller.signal),
        getVesselPrediction(selectedId as number, 15, 5, controller.signal),
      ]);

      if (controller.signal.aborted) return;

      if (history.status === "fulfilled") {
        setTrajectory(history.value);
        setTrajectoryError(null);
      } else {
        setTrajectoryError(
          history.reason instanceof Error
            ? history.reason.message
            : "Unable to retrieve vessel trajectory."
        );
      }

      if (forecast.status === "fulfilled") {
        setPrediction(forecast.value);
        setPredictionError(null);
      } else {
        setPredictionError(
          forecast.reason instanceof Error
            ? forecast.reason.message
            : "Unable to retrieve vessel prediction."
        );
      }

      setTrajectoryLoading(false);
      setPredictionLoading(false);
    }

    void loadDetails();

    return () => controller.abort();
  }, [selectedId]);

  const selectedVessel = useMemo(
    () => vessels.find((v) => v.vessel_id === selectedId) ?? null,
    [vessels, selectedId]
  );

  const filteredVessels = useMemo(
    () =>
      vessels.filter((v) =>
        String(v.vessel_id).includes(search.trim())
      ),
    [vessels, search]
  );

  const historicalCoordinates = useMemo(
    () =>
      (trajectory?.trajectory ?? [])
        .filter((p) => validCoordinate(p.latitude, p.longitude))
        .map((p): [number, number] => [p.latitude, p.longitude]),
    [trajectory]
  );

  const forecastCoordinates = useMemo(() => {
    if (!prediction) return [];

    const coordinates: [number, number][] = [
      [
        prediction.reference_position.latitude,
        prediction.reference_position.longitude,
      ],
    ];

    for (const point of prediction.predictions) {
      if (validCoordinate(point.latitude, point.longitude)) {
        coordinates.push([point.latitude, point.longitude]);
      }
    }

    return coordinates;
  }, [prediction]);

  const selectVessel = useCallback(
    (vesselId: number) => {
      if (selectedId === vesselId) return;

      setSelectedId(vesselId);
      setTrajectory(null);
      setPrediction(null);
      setTrajectoryError(null);
      setPredictionError(null);
      setTrajectoryLoading(true);
      setPredictionLoading(true);
      setShowPrediction(true);
    },
    [selectedId]
  );

  const clearSelection = () => {
    setSelectedId(null);
    setTrajectory(null);
    setPrediction(null);
    setTrajectoryError(null);
    setPredictionError(null);
    setTrajectoryLoading(false);
    setPredictionLoading(false);
  };

  const refresh = () => {
    clearSelection();
    setLoading(true);
    setError(null);
    setRefreshKey((current) => current + 1);
  };

  return (
    <section
      aria-label="Interactive historical vessel monitoring and forecasting"
      className="border-t border-white/10 bg-[#071015] py-20"
    >
      <div className="container">
        <div className="mb-9 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="section-label">
              Vessel exploration / Historical AIS
            </span>
            <h3 className="mt-5 text-[clamp(30px,4vw,55px)] font-medium tracking-[-0.06em]">
              Explore the fleet.
            </h3>
            <p className="mt-3 max-w-[680px] text-sm leading-7 text-[#91a8af]">
              Inspect recorded vessel movements and explore short-term
              position forecasts based on the last available AIS observation.
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-3 self-start border border-white/20 px-5 py-3 text-[11px] font-semibold tracking-[0.1em] uppercase transition-colors hover:border-[#a6e5db] hover:text-[#a6e5db] disabled:opacity-50"
          >
            <RefreshCw size={15} />
            Refresh positions
          </button>
        </div>

        <div className="grid overflow-hidden border border-white/10 lg:grid-cols-[290px_minmax(0,1fr)_300px]">
          <aside className="flex max-h-[650px] flex-col border-b border-white/10 bg-[#0d1a21] lg:border-r lg:border-b-0">
            <div className="border-b border-white/10 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-[0.12em] uppercase">
                  Vessel directory
                </span>
                <span className="text-xs text-[#a6e5db]">
                  {vessels.length}
                </span>
              </div>

              <label htmlFor="vessel-search" className="sr-only">
                Search vessel ID
              </label>
              <input
                id="vessel-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search vessel ID"
                className="mt-5 w-full border border-white/15 bg-[#071015] px-4 py-3 text-sm text-white outline-none placeholder:text-[#687e86] focus:border-[#a6e5db]"
              />
            </div>

            <div className="overflow-y-auto p-2">
              {loading && (
                <p className="p-5 text-sm text-[#9bb0b6]">
                  Loading vessel positions...
                </p>
              )}

              {!loading && error && (
                <p role="alert" className="flex gap-3 p-4 text-sm leading-6 text-[#e5aaa5]">
                  <AlertCircle size={18} className="shrink-0" />
                  {error}
                </p>
              )}

              {!loading && !error && filteredVessels.length === 0 && (
                <p className="p-5 text-sm text-[#9bb0b6]">
                  No vessels found.
                </p>
              )}

              {!loading &&
                filteredVessels.map((vessel) => (
                  <button
                    key={vessel.vessel_id}
                    type="button"
                    onClick={() => selectVessel(vessel.vessel_id)}
                    className={`mb-1 flex w-full items-center gap-3 p-4 text-left transition-colors ${
                      selectedId === vessel.vessel_id
                        ? "bg-[#a6e5db]/10 text-[#e3fff7]"
                        : "text-[#a9bfc4] hover:bg-white/[0.05]"
                    }`}
                  >
                    <Ship size={18} strokeWidth={1.5} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        Vessel {vessel.vessel_id}
                      </span>
                      <span className="mt-1 block text-[11px] text-[#81979f]">
                        {vessel.speed} knots
                      </span>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                ))}
            </div>
          </aside>

          <div className="relative min-h-[460px] bg-[#12212a] lg:min-h-[650px]">
            <MapContainer
              center={DEFAULT_CENTER}
              zoom={DEFAULT_ZOOM}
              scrollWheelZoom={false}
              className="absolute inset-0 z-0 h-full w-full"
              style={{ background: "#12212a" }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                subdomains="abcd"
                maxZoom={19}
              />

              <MapBounds vessels={vessels} />
              <MapFocus vessel={selectedVessel} />

              {vessels.map((vessel) => (
                <Marker
                  key={vessel.vessel_id}
                  position={[vessel.latitude, vessel.longitude]}
                  icon={
                    selectedId === vessel.vessel_id
                      ? selectedIcon
                      : vesselIcon
                  }
                  eventHandlers={{
                    click: () => selectVessel(vessel.vessel_id),
                  }}
                >
                  <Tooltip>Vessel {vessel.vessel_id}</Tooltip>
                </Marker>
              ))}

              {historicalCoordinates.length > 1 && (
                <Polyline
                  positions={historicalCoordinates}
                  pathOptions={{
                    color: "#a6e5db",
                    weight: 3,
                    opacity: 0.9,
                  }}
                />
              )}

              {historicalCoordinates.length > 0 && (
                <CircleMarker
                  center={historicalCoordinates[0]}
                  radius={5}
                  pathOptions={{
                    color: "#ffffff",
                    fillColor: "#a6e5db",
                    fillOpacity: 1,
                    weight: 2,
                  }}
                >
                  <Tooltip>Historical trajectory start</Tooltip>
                </CircleMarker>
              )}

              {showPrediction && forecastCoordinates.length > 1 && (
                <Polyline
                  positions={forecastCoordinates}
                  pathOptions={{
                    color: "#f5bd73",
                    weight: 3,
                    opacity: 0.95,
                    dashArray: "9 8",
                  }}
                />
              )}

              {showPrediction &&
                prediction?.predictions.map((point) => (
                  <CircleMarker
                    key={point.minutes_ahead}
                    center={[point.latitude, point.longitude]}
                    radius={6}
                    pathOptions={{
                      color: "#fff0d8",
                      fillColor: "#f5bd73",
                      fillOpacity: 1,
                      weight: 2,
                    }}
                  >
                    <Tooltip>
                      +{point.minutes_ahead} min predicted position
                    </Tooltip>
                  </CircleMarker>
                ))}
            </MapContainer>

            <div className="pointer-events-none absolute top-5 left-5 z-[400] border border-white/15 bg-[#071015]/90 px-4 py-3 backdrop-blur-md">
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[#a6e5db] uppercase">
                <MapPin size={14} />
                Historical AIS chart
              </p>
            </div>

            <div className="pointer-events-none absolute bottom-5 left-5 z-[400] flex flex-col gap-2 border border-white/15 bg-[#071015]/90 px-4 py-3 backdrop-blur-md">
              <span className="flex items-center gap-2 text-[11px] text-[#c5d6d4]">
                <span className="h-[3px] w-7 bg-[#a6e5db]" />
                Recorded trajectory
              </span>
              <span className="flex items-center gap-2 text-[11px] text-[#c5d6d4]">
                <span className="w-7 border-t-[3px] border-dashed border-[#f5bd73]" />
                Predicted trajectory
              </span>
            </div>
          </div>

          <aside className="max-h-[650px] overflow-y-auto border-t border-white/10 bg-[#0d1a21] p-6 lg:border-t-0 lg:border-l">
            {!selectedVessel ? (
              <div className="flex h-full min-h-[280px] flex-col justify-center">
                <Navigation2 size={33} strokeWidth={1.2} className="text-[#a6e5db]" />
                <h4 className="mt-7 text-2xl font-medium tracking-[-0.04em]">
                  Select a vessel
                </h4>
                <p className="mt-4 text-sm leading-7 text-[#91a8af]">
                  Choose a vessel to inspect recorded movement and
                  forecast its next positions.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-semibold tracking-[0.14em] text-[#a6e5db] uppercase">
                      Selected vessel
                    </span>
                    <h4 className="mt-3 text-3xl font-medium tracking-[-0.05em]">
                      {selectedVessel.vessel_id}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={clearSelection}
                    aria-label="Close vessel details"
                    className="border border-white/15 p-2 text-[#a9bbc0] hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-8 space-y-4 border-t border-white/10 pt-6">
                  {[
                    ["Speed", `${selectedVessel.speed} knots`],
                    ["Course", `${selectedVessel.course}°`],
                    [
                      "Heading",
                      selectedVessel.heading === null
                        ? "Unavailable"
                        : `${selectedVessel.heading}°`,
                    ],
                    ["Latitude", selectedVessel.latitude.toFixed(5)],
                    ["Longitude", selectedVessel.longitude.toFixed(5)],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between gap-3 text-sm">
                      <span className="text-[#8ea5ac]">{label}</span>
                      <span className="text-right text-[#e7f2ef]">{value}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-[#a6e5db] uppercase">
                    <Route size={17} />
                    Movement history
                  </p>

                  {trajectoryLoading ? (
                    <p className="mt-4 text-sm text-[#9cb1b7]">
                      Loading recorded trajectory...
                    </p>
                  ) : trajectoryError ? (
                    <p role="alert" className="mt-4 text-sm text-[#e5aaa5]">
                      {trajectoryError}
                    </p>
                  ) : trajectory ? (
                    <div className="mt-4 space-y-3 text-sm text-[#c7d5d5]">
                      <p>{trajectory.total_positions} recorded positions</p>
                      <p>Average speed: {trajectory.average_speed} knots</p>
                      <p>Maximum speed: {trajectory.maximum_speed} knots</p>
                    </div>
                  ) : null}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.1em] text-[#f5bd73] uppercase">
                      <Navigation2 size={16} />
                      Route forecast
                    </p>

                    <button
                      type="button"
                      onClick={() => setShowPrediction((value) => !value)}
                      aria-pressed={showPrediction}
                      className="text-[11px] text-[#d0dcdc] underline underline-offset-4"
                    >
                      {showPrediction ? "Hide" : "Show"}
                    </button>
                  </div>

                  {predictionLoading ? (
                    <p className="mt-5 text-sm text-[#9cb1b7]">
                      Calculating forecast...
                    </p>
                  ) : predictionError ? (
                    <p role="alert" className="mt-5 text-sm leading-6 text-[#e5aaa5]">
                      {predictionError}
                    </p>
                  ) : prediction ? (
                    <>
                      <p className="mt-4 text-[12px] leading-6 text-[#a6b9bb]">
                        Constant-velocity baseline / {prediction.horizon_minutes}
                        -minute horizon
                      </p>

                      <div className="mt-5 space-y-4">
                        {prediction.predictions.map((point) => (
                          <div
                            key={point.minutes_ahead}
                            className="border-t border-white/10 pt-4"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[13px] font-medium text-[#f5bd73]">
                                +{point.minutes_ahead} min
                              </span>
                              <span className="text-[10px] text-[#9aaeb4]">
                                Forecast
                              </span>
                            </div>

                            <p className="mt-2 text-[11px] leading-5 text-[#c0d0d0]">
                              {point.latitude.toFixed(5)},{" "}
                              {point.longitude.toFixed(5)}
                            </p>
                            <p className="mt-1 text-[10px] leading-5 text-[#849da3]">
                              {formatTimestamp(point.timestamp)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : null}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[#a6e5db] uppercase">
                    <Clock3 size={15} />
                    Last recorded observation
                  </p>
                  <p className="mt-3 text-xs leading-6 text-[#aebfc3]">
                    {formatTimestamp(selectedVessel.timestamp)}
                  </p>
                </div>
              </div>
            )}
          </aside>
        </div>

        <p className="mt-6 text-[12px] leading-7 text-[#829aa1]">
          Solid sea-green lines represent historical AIS observations.
          Dashed amber lines represent calculated future positions, not
          observed vessel movements. This is an academic forecasting
          demonstration and must not be used for navigation or collision
          avoidance. Basemap tiles require internet access.
        </p>
      </div>
    </section>
  );
}
