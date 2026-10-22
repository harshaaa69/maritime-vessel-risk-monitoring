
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
  Compass,
  MapPin,
  Navigation2,
  RefreshCw,
  Route,
  Ship,
  X,
} from "lucide-react";
import {
  getVesselPositions,
  getVesselTrajectory,
  type VesselPosition,
  type VesselTrajectory,
} from "@/lib/api";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER: [number, number] = [37.0, 24.0];
const DEFAULT_ZOOM = 7;

const vesselIcon = L.divIcon({
  className: "nava-vessel-marker",
  html: `
    <div style="
      width:24px;
      height:24px;
      display:flex;
      align-items:center;
      justify-content:center;
      border:1px solid rgba(166,229,219,0.6);
      border-radius:50%;
      background:#0b2630;
      box-shadow:0 0 14px rgba(166,229,219,0.22);
    ">
      <div style="
        width:7px;
        height:7px;
        background:#a6e5db;
        transform:rotate(45deg);
      "></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const selectedIcon = L.divIcon({
  className: "nava-selected-marker",
  html: `
    <div style="
      width:34px;
      height:34px;
      display:flex;
      align-items:center;
      justify-content:center;
      border:2px solid #a6e5db;
      border-radius:50%;
      background:#103640;
      box-shadow:0 0 0 8px rgba(166,229,219,0.12);
    ">
      <div style="
        width:10px;
        height:10px;
        background:#e5fff7;
        transform:rotate(45deg);
      "></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function validCoordinate(latitude: number, longitude: number) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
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

function MapFocus({
  vessel,
}: {
  vessel: VesselPosition | null;
}) {
  const map = useMap();

  useEffect(() => {
    if (!vessel) {
      return;
    }

    map.flyTo(
      [vessel.latitude, vessel.longitude],
      Math.max(map.getZoom(), 9),
      { duration: 1.1 }
    );
  }, [map, vessel]);

  return null;
}

function MapBounds({
  vessels,
}: {
  vessels: VesselPosition[];
}) {
  const map = useMap();

  useEffect(() => {
    if (vessels.length === 0) {
      return;
    }

    const bounds = L.latLngBounds(
      vessels.map((vessel) => [
        vessel.latitude,
        vessel.longitude,
      ])
    );

    if (bounds.isValid()) {
      map.fitBounds(bounds, {
        padding: [45, 45],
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
  const [trajectory, setTrajectory] = useState<VesselTrajectory | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trajectoryError, setTrajectoryError] = useState<string | null>(
    null
  );
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadVessels() {
      try {
        const response = await getVesselPositions(
          100,
          controller.signal
        );

        if (controller.signal.aborted) {
          return;
        }

        setVessels(
          response.vessels.filter((vessel) =>
            validCoordinate(vessel.latitude, vessel.longitude)
          )
        );
        setError(null);
      } catch (caught) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to retrieve vessel positions."
        );
        setVessels([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadVessels();

    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (selectedId === null) {
      return;
    }

    const controller = new AbortController();

    async function loadTrajectory() {
      try {
        const result = await getVesselTrajectory(
          selectedId as number,
          200,
          controller.signal
        );

        if (!controller.signal.aborted) {
          setTrajectory(result);
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setTrajectoryError(
            caught instanceof Error
              ? caught.message
              : "Unable to retrieve vessel trajectory."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setTrajectoryLoading(false);
        }
      }
    }

    void loadTrajectory();

    return () => controller.abort();
  }, [selectedId]);

  const selectedVessel = useMemo(
    () =>
      vessels.find((vessel) => vessel.vessel_id === selectedId) ??
      null,
    [vessels, selectedId]
  );

  const filteredVessels = useMemo(
    () =>
      vessels.filter((vessel) =>
        String(vessel.vessel_id).includes(search.trim())
      ),
    [vessels, search]
  );

  const trajectoryCoordinates = useMemo(
    () =>
      (trajectory?.trajectory ?? [])
        .filter((point) =>
          validCoordinate(point.latitude, point.longitude)
        )
        .map(
          (point): [number, number] => [
            point.latitude,
            point.longitude,
          ]
        ),
    [trajectory]
  );

  const selectVessel = useCallback(
    (vesselId: number) => {
      if (vesselId === selectedId) {
        return;
      }

      setTrajectory(null);
      setTrajectoryError(null);
      setTrajectoryLoading(true);
      setSelectedId(vesselId);
    },
    [selectedId]
  );

  const clearSelection = () => {
    setSelectedId(null);
    setTrajectory(null);
    setTrajectoryError(null);
    setTrajectoryLoading(false);
  };

  const refresh = () => {
    clearSelection();
    setLoading(true);
    setError(null);
    setRefreshKey((current) => current + 1);
  };

  return (
    <section
      aria-label="Interactive vessel monitoring map"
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

            <p className="mt-3 text-sm leading-7 text-[#91a8af]">
              Select a vessel to inspect its latest recorded position
              and historical route.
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
                Search by vessel ID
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
                  Loading recorded positions...
                </p>
              )}

              {!loading && error && (
                <div className="flex items-start gap-3 p-4 text-sm leading-6 text-[#e5aaa5]">
                  <AlertCircle size={18} className="shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {!loading && !error && filteredVessels.length === 0 && (
                <p className="p-5 text-sm text-[#9bb0b6]">
                  No vessels found.
                </p>
              )}

              {!loading &&
                filteredVessels.map((vessel) => {
                  const active = vessel.vessel_id === selectedId;

                  return (
                    <button
                      key={vessel.vessel_id}
                      type="button"
                      onClick={() => selectVessel(vessel.vessel_id)}
                      className={`mb-1 flex w-full items-center gap-3 p-4 text-left transition-colors ${
                        active
                          ? "bg-[#a6e5db]/10 text-[#e3fff7]"
                          : "text-[#a9bfc4] hover:bg-white/[0.05]"
                      }`}
                    >
                      <Ship
                        size={18}
                        strokeWidth={1.5}
                        className={active ? "text-[#a6e5db]" : ""}
                      />

                      <span className="flex-1">
                        <span className="block text-sm font-medium">
                          Vessel {vessel.vessel_id}
                        </span>
                        <span className="mt-1 block text-[11px] text-[#81979f]">
                          {vessel.speed} knots
                        </span>
                      </span>

                      <ArrowUpRight size={15} />
                    </button>
                  );
                })}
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
                    vessel.vessel_id === selectedId
                      ? selectedIcon
                      : vesselIcon
                  }
                  eventHandlers={{
                    click: () => selectVessel(vessel.vessel_id),
                  }}
                >
                  <Tooltip>
                    Vessel {vessel.vessel_id}
                  </Tooltip>
                </Marker>
              ))}

              {trajectoryCoordinates.length > 1 && (
                <Polyline
                  positions={trajectoryCoordinates}
                  pathOptions={{
                    color: "#a6e5db",
                    weight: 3,
                    opacity: 0.9,
                  }}
                />
              )}

              {trajectoryCoordinates.length > 0 && (
                <CircleMarker
                  center={trajectoryCoordinates[0]}
                  radius={5}
                  pathOptions={{
                    color: "#ffffff",
                    fillColor: "#a6e5db",
                    fillOpacity: 1,
                    weight: 2,
                  }}
                >
                  <Tooltip>Trajectory start</Tooltip>
                </CircleMarker>
              )}
            </MapContainer>

            <div className="pointer-events-none absolute top-5 left-5 z-[400] border border-white/15 bg-[#071015]/90 px-4 py-3 backdrop-blur-md">
              <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[#a6e5db] uppercase">
                <MapPin size={14} />
                Historical vessel positions
              </span>
            </div>

            <div className="pointer-events-none absolute bottom-8 left-5 z-[400] border border-white/15 bg-[#071015]/90 px-4 py-3 backdrop-blur-md">
              <p className="text-[10px] tracking-[0.12em] text-[#b0c3c5] uppercase">
                Showing up to 100 vessel positions
              </p>
            </div>
          </div>

          <aside className="border-t border-white/10 bg-[#0d1a21] p-6 lg:border-t-0 lg:border-l">
            {!selectedVessel ? (
              <div className="flex h-full min-h-[280px] flex-col justify-center">
                <Navigation2
                  size={33}
                  strokeWidth={1.2}
                  className="text-[#a6e5db]"
                />

                <h4 className="mt-7 text-2xl font-medium tracking-[-0.04em]">
                  Select a vessel
                </h4>

                <p className="mt-4 text-sm leading-7 text-[#91a8af]">
                  Choose a marker or vessel ID to inspect its
                  recorded navigation data and route.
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
                    className="border border-white/15 p-2 text-[#a9bbc0] transition-colors hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-9 space-y-5 border-t border-white/10 pt-6">
                  {[
                    ["Speed", `${selectedVessel.speed} knots`],
                    ["Course", `${selectedVessel.course}°`],
                    [
                      "Heading",
                      selectedVessel.heading === null
                        ? "Unavailable"
                        : `${selectedVessel.heading}°`,
                    ],
                    [
                      "Latitude",
                      selectedVessel.latitude.toFixed(5),
                    ],
                    [
                      "Longitude",
                      selectedVessel.longitude.toFixed(5),
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex justify-between gap-3 text-sm"
                    >
                      <span className="text-[#8ea5ac]">
                        {label}
                      </span>

                      <span className="text-right text-[#e7f2ef]">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <div className="flex items-center gap-2 text-[#a6e5db]">
                    <Route size={17} />
                    <span className="text-[11px] font-semibold tracking-[0.1em] uppercase">
                      Movement history
                    </span>
                  </div>

                  {trajectoryLoading ? (
                    <p className="mt-5 text-sm text-[#9cb1b7]">
                      Loading trajectory...
                    </p>
                  ) : trajectoryError ? (
                    <p className="mt-5 text-sm leading-6 text-[#e5aaa5]">
                      {trajectoryError}
                    </p>
                  ) : trajectory ? (
                    <div className="mt-5 space-y-3 text-sm">
                      <div className="flex justify-between gap-3">
                        <span className="text-[#8ea5ac]">
                          Positions
                        </span>
                        <span>{trajectory.total_positions}</span>
                      </div>

                      <div className="flex justify-between gap-3">
                        <span className="text-[#8ea5ac]">
                          Average speed
                        </span>
                        <span>
                          {trajectory.average_speed} knots
                        </span>
                      </div>

                      <div className="flex justify-between gap-3">
                        <span className="text-[#8ea5ac]">
                          Maximum speed
                        </span>
                        <span>
                          {trajectory.maximum_speed} knots
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="mt-8 border-t border-white/10 pt-6">
                  <div className="flex items-center gap-2 text-[#a6e5db]">
                    <Compass size={16} />
                    <span className="text-[10px] font-semibold tracking-[0.12em] uppercase">
                      Last recorded observation
                    </span>
                  </div>

                  <p className="mt-4 text-xs leading-6 text-[#aebfc3]">
                    {formatTimestamp(selectedVessel.timestamp)}
                  </p>
                </div>
              </div>
            )}
          </aside>
        </div>

        <p className="mt-6 text-[12px] leading-7 text-[#829aa1]">
          Positions and trajectories come from the historical AIS
          dataset. Map locations are not live tracking signals.
          Basemap tiles require an internet connection.
        </p>
      </div>
    </section>
  );
}
