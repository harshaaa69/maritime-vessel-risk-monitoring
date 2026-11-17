
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import L from "leaflet";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Clock3,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Search,
  X,
} from "lucide-react";
import {
  getBehaviorSummary,
  getVesselBehavior,
  getVesselPositions,
  getVesselPrediction,
  getVesselTrajectory,
  type BehaviorSummary,
  type VesselBehavior,
  type VesselPosition,
  type VesselPrediction,
  type VesselTrajectory,
} from "@/lib/api";
import "leaflet/dist/leaflet.css";
import "./MaritimeMap.css";

const INITIAL_CENTER: [number, number] = [37.5, 24.5];

function validPosition(
  latitude: number,
  longitude: number
): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function formatDate(timestamp: string): string {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return (
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}

function makeVesselIcon(
  course: number,
  selected: boolean
): L.DivIcon {
  const rotation = Number.isFinite(course) ? course : 0;

  return L.divIcon({
    className: "nava-ship-icon",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    html: `
      <div class="nava-ship-symbol ${
        selected ? "is-selected" : ""
      }">
        <span
          class="nava-ship-direction"
          style="transform:rotate(${rotation}deg)"
        >
          <svg
            viewBox="0 0 24 24"
            width="19"
            height="19"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M12 2L19 21L12 17L5 21L12 2Z"
              fill="${selected ? "#071015" : "#A6E5DB"}"
              stroke="${selected ? "#071015" : "#A6E5DB"}"
              stroke-width="1.2"
              stroke-linejoin="round"
            />
          </svg>
        </span>
      </div>
    `,
  });
}

export default function MaritimeMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const vesselLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const [vessels, setVessels] = useState<VesselPosition[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(
    null
  );
  const [trajectory, setTrajectory] =
    useState<VesselTrajectory | null>(null);
  const [prediction, setPrediction] =
    useState<VesselPrediction | null>(null);
  const [behaviorSummary, setBehaviorSummary] =
    useState<BehaviorSummary | null>(null);
  const [vesselBehavior, setVesselBehavior] =
    useState<VesselBehavior | null>(null);

  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [behaviorLoading, setBehaviorLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(
    null
  );
  const [forecastError, setForecastError] = useState<
    string | null
  >(null);
  const [behaviorError, setBehaviorError] = useState<
    string | null
  >(null);
  const [behaviorSummaryError, setBehaviorSummaryError] =
    useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [showForecast, setShowForecast] = useState(true);

  const selectedVessel = useMemo(
    () =>
      vessels.find(
        (vessel) => vessel.vessel_id === selectedId
      ) ?? null,
    [vessels, selectedId]
  );

  const filteredVessels = useMemo(
    () =>
      vessels.filter((vessel) =>
        String(vessel.vessel_id).includes(search.trim())
      ),
    [vessels, search]
  );

  const historyCoordinates = useMemo(
    () =>
      (trajectory?.trajectory ?? [])
        .filter((point) =>
          validPosition(point.latitude, point.longitude)
        )
        .map(
          (point): [number, number] => [
            point.latitude,
            point.longitude,
          ]
        ),
    [trajectory]
  );

  const forecastCoordinates = useMemo(() => {
    if (!prediction || !showForecast) {
      return [];
    }

    const origin = prediction.reference_position;

    if (!validPosition(origin.latitude, origin.longitude)) {
      return [];
    }

    return [
      [origin.latitude, origin.longitude] as [
        number,
        number,
      ],
      ...prediction.predictions
        .filter((point) =>
          validPosition(point.latitude, point.longitude)
        )
        .map(
          (point): [number, number] => [
            point.latitude,
            point.longitude,
          ]
        ),
    ];
  }, [prediction, showForecast]);

  const selectVessel = useCallback((vesselId: number) => {
    setSelectedId(vesselId);
    setTrajectory(null);
    setPrediction(null);
    setVesselBehavior(null);
    setHistoryError(null);
    setForecastError(null);
    setBehaviorError(null);
    setHistoryLoading(true);
    setForecastLoading(true);
    setBehaviorLoading(true);
    setShowForecast(true);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setTrajectory(null);
    setPrediction(null);
    setVesselBehavior(null);
    setHistoryError(null);
    setForecastError(null);
    setBehaviorError(null);
    setHistoryLoading(false);
    setForecastLoading(false);
    setBehaviorLoading(false);
  }, []);

  const refresh = useCallback(() => {
    clearSelection();
    setLoading(true);
    setError(null);
    setBehaviorSummaryError(null);
    setRefreshKey((key) => key + 1);
  }, [clearSelection]);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    let map: L.Map;

    try {
      map = L.map(container, {
        center: INITIAL_CENTER,
        zoom: 7,
        zoomControl: false,
        scrollWheelZoom: false,
      });
    } catch (caught) {
      console.error("Unable to initialize maritime map", caught);
      return;
    }

    const baseLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution:
          'Map tiles &copy; Esri, HERE, Garmin, FAO, NOAA, USGS, &copy; OpenStreetMap contributors',
        maxZoom: 16,
        zIndex: 1,
      }
    );

    const referenceLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        attribution:
          "Place labels &copy; Esri and its data providers",
        maxZoom: 16,
        zIndex: 10,
      }
    );

    const vesselLayer = L.layerGroup();
    const routeLayer = L.layerGroup();

    baseLayer.addTo(map);
    referenceLayer.addTo(map);
    vesselLayer.addTo(map);
    routeLayer.addTo(map);

    mapRef.current = map;
    vesselLayerRef.current = vesselLayer;
    routeLayerRef.current = routeLayer;

    const tilePane = map.getPane("tilePane");

    if (tilePane) {
      tilePane.style.filter = "none";
    }

    const observer = new ResizeObserver(() => {
      if (mapRef.current === map) {
        map.invalidateSize({
          animate: false,
        });
      }
    });

    observer.observe(container);

    map.invalidateSize({
      animate: false,
    });

    return () => {
      observer.disconnect();

      if (mapRef.current === map) {
        mapRef.current = null;
      }

      if (vesselLayerRef.current === vesselLayer) {
        vesselLayerRef.current = null;
      }

      if (routeLayerRef.current === routeLayer) {
        routeLayerRef.current = null;
      }

      map.remove();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    Promise.allSettled([
      getVesselPositions(100, controller.signal),
      getBehaviorSummary(20, controller.signal),
    ]).then(([positionsResult, behaviorResult]) => {
      if (controller.signal.aborted) {
        return;
      }

      if (positionsResult.status === "fulfilled") {
        setVessels(
          positionsResult.value.vessels.filter((vessel) =>
            validPosition(
              vessel.latitude,
              vessel.longitude
            )
          )
        );
        setError(null);
      } else {
        setVessels([]);
        setError(
          positionsResult.reason instanceof Error
            ? positionsResult.reason.message
            : "Unable to load vessel positions."
        );
      }

      if (behaviorResult.status === "fulfilled") {
        setBehaviorSummary(behaviorResult.value);
        setBehaviorSummaryError(null);
      } else {
        setBehaviorSummary(null);
        setBehaviorSummaryError(
          behaviorResult.reason instanceof Error
            ? behaviorResult.reason.message
            : "Behaviour summary unavailable."
        );
      }

      setLoading(false);
    });

    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (selectedId === null) {
      return;
    }

    const controller = new AbortController();

    async function fetchDetails(vesselId: number) {
      const [history, forecast, behavior] =
        await Promise.allSettled([
          getVesselTrajectory(
            vesselId,
            200,
            controller.signal
          ),
          getVesselPrediction(
            vesselId,
            15,
            5,
            controller.signal
          ),
          getVesselBehavior(
            vesselId,
            100,
            controller.signal
          ),
        ]);

      if (controller.signal.aborted) {
        return;
      }

      if (history.status === "fulfilled") {
        setTrajectory(history.value);
        setHistoryError(null);
      } else {
        setHistoryError(
          history.reason instanceof Error
            ? history.reason.message
            : "History unavailable."
        );
      }

      if (forecast.status === "fulfilled") {
        setPrediction(forecast.value);
        setForecastError(null);
      } else {
        setForecastError(
          forecast.reason instanceof Error
            ? forecast.reason.message
            : "Forecast unavailable."
        );
      }

      if (behavior.status === "fulfilled") {
        setVesselBehavior(behavior.value);
        setBehaviorError(null);
      } else {
        setBehaviorError(
          behavior.reason instanceof Error
            ? behavior.reason.message
            : "Behaviour analysis unavailable."
        );
      }

      setHistoryLoading(false);
      setForecastLoading(false);
      setBehaviorLoading(false);
    }

    void fetchDetails(selectedId);

    return () => controller.abort();
  }, [selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = vesselLayerRef.current;

    if (!map || !layer) {
      return;
    }

    layer.clearLayers();

    for (const vessel of vessels) {
      const marker = L.marker(
        [vessel.latitude, vessel.longitude],
        {
          icon: makeVesselIcon(
            vessel.course,
            vessel.vessel_id === selectedId
          ),
        }
      );

      marker.bindTooltip(
        `Vessel ${vessel.vessel_id} | ${vessel.speed} knots`
      );

      marker.on("click", () => {
        selectVessel(vessel.vessel_id);
      });

      marker.addTo(layer);
    }

    return () => {
      layer.clearLayers();
    };
  }, [vessels, selectedId, selectVessel]);

  useEffect(() => {
    const layer = routeLayerRef.current;

    if (!layer) {
      return;
    }

    layer.clearLayers();

    if (historyCoordinates.length > 1) {
      L.polyline(historyCoordinates, {
        color: "#a6e5db",
        weight: 3,
        opacity: 0.95,
      }).addTo(layer);
    }

    if (forecastCoordinates.length > 1) {
      L.polyline(forecastCoordinates, {
        color: "#ffc078",
        weight: 3,
        opacity: 1,
        dashArray: "8 7",
      }).addTo(layer);
    }

    if (showForecast && prediction) {
      for (const point of prediction.predictions) {
        if (
          !validPosition(
            point.latitude,
            point.longitude
          )
        ) {
          continue;
        }

        L.circleMarker(
          [point.latitude, point.longitude],
          {
            radius: 6,
            color: "#fff1da",
            fillColor: "#ffc078",
            fillOpacity: 1,
            weight: 2,
          }
        )
          .bindTooltip(
            `Forecast +${point.minutes_ahead} min`
          )
          .addTo(layer);
      }
    }

    return () => {
      layer.clearLayers();
    };
  }, [
    historyCoordinates,
    forecastCoordinates,
    prediction,
    showForecast,
  ]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    if (selectedVessel) {
      const coordinates: [number, number][] = [
        [
          selectedVessel.latitude,
          selectedVessel.longitude,
        ],
      ];

      if (
        showForecast &&
        prediction?.vessel_id === selectedVessel.vessel_id
      ) {
        coordinates.push(
          ...prediction.predictions
            .filter((point) =>
              validPosition(
                point.latitude,
                point.longitude
              )
            )
            .map(
              (point): [number, number] => [
                point.latitude,
                point.longitude,
              ]
            )
        );
      }

      if (coordinates.length > 1) {
        map.fitBounds(
          L.latLngBounds(coordinates),
          {
            padding: [70, 70],
            maxZoom: 11,
            animate: true,
          }
        );
      } else {
        map.flyTo(coordinates[0], 10, {
          duration: 0.8,
        });
      }

      return;
    }

    if (vessels.length > 0) {
      map.fitBounds(
        L.latLngBounds(
          vessels.map((vessel) => [
            vessel.latitude,
            vessel.longitude,
          ])
        ),
        {
          padding: [65, 65],
          maxZoom: 9,
          animate: false,
        }
      );
    }
  }, [
    vessels,
    selectedVessel,
    prediction,
    showForecast,
  ]);

  return (
    <section
      aria-label="Maritime vessel exploration"
      className="nava-map-section"
    >
      <div className="container">
        <div className="nava-map-intro">
          <div>
            <span className="section-label">
              Maritime Intelligence / Vessel Explorer
            </span>

            <h2 className="nava-map-title">
              The fleet, <em>in focus.</em>
            </h2>

            <p className="nava-map-description">
              Explore recorded vessel positions, investigate
              historical movement and visualize short-term
              route forecasts.
            </p>
          </div>

          <div className="nava-map-intro-right">
            <span className="nava-map-dataset-label">
              HISTORICAL AIS DATASET
            </span>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="nava-map-refresh"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh data
            </button>
          </div>
        </div>
      </div>

      <div className="nava-workspace">
        <aside className="nava-directory">
          <div className="nava-directory-top">
            <div className="nava-panel-heading">
              <span>VESSEL DIRECTORY</span>
              <span className="nava-count">
                {vessels.length}
              </span>
            </div>

            <label className="nava-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Find vessel ID"
                aria-label="Find vessel ID"
              />
            </label>
          </div>

          <div className="nava-vessel-list">
            {loading && (
              <p className="nava-list-message">
                Loading recorded positions...
              </p>
            )}

            {!loading && error && (
              <div role="alert" className="nava-list-error">
                <AlertCircle size={17} />
                <p>{error}</p>
              </div>
            )}

            {!loading &&
              !error &&
              filteredVessels.length === 0 && (
                <p className="nava-list-message">
                  No vessels found.
                </p>
              )}

            {!loading &&
              filteredVessels.map((vessel) => (
                <button
                  key={vessel.vessel_id}
                  type="button"
                  className={`nava-vessel-row ${
                    selectedId === vessel.vessel_id
                      ? "active"
                      : ""
                  }`}
                  onClick={() =>
                    selectVessel(vessel.vessel_id)
                  }
                >
                  <span className="nava-vessel-row-icon">
                    <Navigation
                      size={16}
                      strokeWidth={1.6}
                    />
                  </span>

                  <span className="nava-vessel-row-info">
                    <strong>{vessel.vessel_id}</strong>
                    <small>{vessel.speed} knots</small>
                  </span>

                  <ArrowUpRight
                    size={15}
                    className="nava-row-arrow"
                  />
                </button>
              ))}
          </div>

          <div className="nava-directory-bottom">
            <span className="nava-status-dot" />
            {loading
              ? "LOADING DATA"
              : `${vessels.length} POSITIONS SHOWN`}
          </div>

          <div
            style={{
              padding: "14px 16px",
              borderTop:
                "1px solid rgba(255,255,255,0.1)",
            }}
          >
            <div
              className="nava-panel-heading"
              style={{ marginBottom: 12 }}
            >
              <span>BEHAVIOUR ANALYSIS</span>
              <Activity size={14} />
            </div>

            {loading ? (
              <p className="nava-list-message">
                Loading analysis...
              </p>
            ) : behaviorSummaryError ? (
              <p
                className="nava-inspector-error"
                role="alert"
              >
                {behaviorSummaryError}
              </p>
            ) : behaviorSummary ? (
              <>
                <div className="nava-data-row">
                  <span>Movement deviations</span>
                  <strong>
                    {
                      behaviorSummary.movement_deviation_events
                    }
                  </strong>
                </div>

                <div className="nava-data-row">
                  <span>Qualifying stops</span>
                  <strong>
                    {behaviorSummary.prolonged_stop_events}
                  </strong>
                </div>

                <p
                  className="nava-prediction-description"
                  style={{
                    marginTop: 10,
                    fontSize: 11,
                  }}
                >
                  Historical dataset totals. Deviations
                  are relative to recent observed movement.
                </p>
              </>
            ) : null}
          </div>
        </aside>

        <div className="nava-map-canvas">
          <div
            ref={containerRef}
            className="nava-leaflet-map"
            aria-label="Interactive historical AIS vessel map"
          />

          <div className="nava-chart-label">
            <Crosshair size={14} />
            AIS POSITION CHART
          </div>

          <div className="nava-chart-caption">
            HISTORICAL POSITIONS / NOT LIVE TRACKING
          </div>

          <div className="nava-map-legend">
            <div>
              <span className="nava-legend-solid" />
              Recorded route
            </div>

            <div>
              <span className="nava-legend-dashed" />
              Forecast route
            </div>
          </div>

          {selectedVessel && (
            <div className="nava-map-selected">
              <span className="nava-status-dot" />
              VESSEL {selectedVessel.vessel_id} SELECTED
            </div>
          )}
        </div>

        <aside className="nava-inspector">
          {!selectedVessel ? (
            <div className="nava-empty-inspector">
              <div className="nava-inspector-symbol">
                <Compass size={32} strokeWidth={1.1} />
              </div>

              <span className="nava-overline">
                VESSEL INSPECTOR
              </span>

              <h3>Choose a vessel.</h3>

              <p>
                Select a vessel from the directory or
                directly on the map to inspect recorded
                movement and forecasts.
              </p>
            </div>
          ) : (
            <>
              <div className="nava-inspector-header">
                <div>
                  <span className="nava-overline">
                    VESSEL INSPECTOR
                  </span>

                  <h3>{selectedVessel.vessel_id}</h3>
                </div>

                <button
                  type="button"
                  onClick={clearSelection}
                  aria-label="Close vessel inspector"
                  className="nava-close"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="nava-inspector-group">
                <span className="nava-group-title">
                  RECORDED MOVEMENT
                </span>

                <div className="nava-inspector-metrics">
                  <div>
                    <span>SPEED</span>
                    <strong>
                      {selectedVessel.speed}
                      <small> kn</small>
                    </strong>
                  </div>

                  <div>
                    <span>COURSE</span>
                    <strong>
                      {selectedVessel.course}
                      <small>°</small>
                    </strong>
                  </div>
                </div>

                <div className="nava-data-row">
                  <span>Heading</span>
                  <strong>
                    {selectedVessel.heading === null
                      ? "N/A"
                      : `${selectedVessel.heading}°`}
                  </strong>
                </div>

                <div className="nava-data-row">
                  <span>Latitude</span>
                  <strong>
                    {selectedVessel.latitude.toFixed(5)}
                  </strong>
                </div>

                <div className="nava-data-row">
                  <span>Longitude</span>
                  <strong>
                    {selectedVessel.longitude.toFixed(5)}
                  </strong>
                </div>
              </div>

              <div className="nava-inspector-group">
                <span className="nava-group-title">
                  <Route size={14} />
                  TRAJECTORY HISTORY
                </span>

                {historyLoading ? (
                  <p className="nava-inspector-message">
                    Loading historical route...
                  </p>
                ) : historyError ? (
                  <p
                    role="alert"
                    className="nava-inspector-error"
                  >
                    {historyError}
                  </p>
                ) : trajectory ? (
                  <div className="nava-data-row">
                    <span>Recorded positions</span>
                    <strong>
                      {trajectory.total_positions}
                    </strong>
                  </div>
                ) : null}
              </div>

              <div className="nava-inspector-group">
                <span className="nava-group-title">
                  <Activity size={14} />
                  BEHAVIOUR ANALYSIS
                </span>

                {behaviorLoading ? (
                  <p className="nava-inspector-message">
                    Checking historical behaviour...
                  </p>
                ) : behaviorError ? (
                  <p
                    role="alert"
                    className="nava-inspector-error"
                  >
                    {behaviorError}
                  </p>
                ) : vesselBehavior ? (
                  <>
                    <div className="nava-data-row">
                      <span>Movement deviations</span>
                      <strong>
                        {
                          vesselBehavior.movement_deviation_events
                        }
                      </strong>
                    </div>

                    <div className="nava-data-row">
                      <span>Qualifying stops</span>
                      <strong>
                        {
                          vesselBehavior.prolonged_stop_events
                        }
                      </strong>
                    </div>

                    {vesselBehavior.deviation_events.length >
                    0 ? (
                      <div className="nava-forecast-list">
                        {vesselBehavior.deviation_events.map(
                          (event, index) => (
                            <div
                              className="nava-forecast-row"
                              key={`${event.timestamp}-${index}`}
                              style={{
                                display: "block",
                                padding: "12px 0",
                              }}
                            >
                              <div
                                className="nava-forecast-time"
                                style={{ marginBottom: 7 }}
                              >
                                <Clock3 size={13} />
                                {formatDate(event.timestamp)}
                              </div>

                              <div className="nava-data-row">
                                <span>Bearing change</span>
                                <strong>
                                  {event.bearing_change_degrees.toFixed(
                                    2
                                  )}
                                  °
                                </strong>
                              </div>

                              <div className="nava-data-row">
                                <span>
                                  Cross-track distance
                                </span>
                                <strong>
                                  {event.cross_track_distance_km.toFixed(
                                    3
                                  )}{" "}
                                  km
                                </strong>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    ) : (
                      <p
                        className="nava-prediction-description"
                        style={{ marginTop: 10 }}
                      >
                        No qualifying movement deviation
                        events detected for this vessel.
                      </p>
                    )}

                    {vesselBehavior.stop_events.length >
                      0 && (
                      <div className="nava-forecast-list">
                        {vesselBehavior.stop_events.map(
                          (event, index) => (
                            <div
                              key={`${event.start_time}-${index}`}
                              className="nava-forecast-row"
                              style={{
                                display: "block",
                                padding: "12px 0",
                              }}
                            >
                              <div className="nava-forecast-time">
                                <Clock3 size={13} />
                                {formatDate(event.start_time)}
                              </div>

                              <div className="nava-data-row">
                                <span>
                                  Observed low-speed duration
                                </span>
                                <strong>
                                  {event.observed_duration_minutes.toFixed(
                                    1
                                  )}{" "}
                                  min
                                </strong>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}

                    <p
                      className="nava-prediction-description"
                      style={{
                        marginTop: 10,
                        fontSize: 11,
                      }}
                    >
                      Deviations are measured against
                      recent observed movement, not a
                      planned route. A zero stop count does
                      not prove the vessel never stopped.
                    </p>
                  </>
                ) : null}
              </div>

              <div className="nava-inspector-group">
                <div className="nava-forecast-heading">
                  <span className="nava-group-title nava-forecast-color">
                    <Navigation size={14} />
                    ROUTE FORECAST
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setShowForecast(
                        (value) => !value
                      )
                    }
                    aria-pressed={showForecast}
                    className="nava-forecast-toggle"
                  >
                    {showForecast ? (
                      <Eye size={16} />
                    ) : (
                      <EyeOff size={16} />
                    )}
                    {showForecast ? "Hide" : "Show"}
                  </button>
                </div>

                {forecastLoading ? (
                  <p className="nava-inspector-message">
                    Calculating prediction...
                  </p>
                ) : forecastError ? (
                  <p
                    role="alert"
                    className="nava-inspector-error"
                  >
                    {forecastError}
                  </p>
                ) : prediction ? (
                  <>
                    <p className="nava-prediction-description">
                      Constant-velocity estimate based on
                      the last recorded speed and course.
                    </p>

                    <div className="nava-forecast-list">
                      {prediction.predictions.map(
                        (point) => (
                          <div
                            className="nava-forecast-row"
                            key={point.minutes_ahead}
                          >
                            <div className="nava-forecast-time">
                              <Clock3 size={13} />+
                              {point.minutes_ahead} min
                            </div>

                            <span>
                              {point.latitude.toFixed(4)},{" "}
                              {point.longitude.toFixed(4)}
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  </>
                ) : null}
              </div>

              <div className="nava-recorded-time">
                <MapPin size={14} />
                <span>
                  {formatDate(selectedVessel.timestamp)}
                </span>
              </div>
            </>
          )}
        </aside>
      </div>

      <div className="container">
        <p className="nava-map-disclaimer">
          Recorded routes are based on historical AIS
          observations. Forecast routes are model estimates,
          not actual vessel positions or live navigation
          guidance. Basemap imagery requires internet access.
        </p>
      </div>
    </section>
  );
}
