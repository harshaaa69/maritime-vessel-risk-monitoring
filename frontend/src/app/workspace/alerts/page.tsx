
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  Database,
  LoaderCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  Ship,
} from "lucide-react";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

type Severity = "High" | "Medium" | "Low" | "Review";
type SeverityFilter = "All" | Severity;
type EventType = "Collision" | "Anomaly" | "Movement";
type EventFilter = "All" | EventType;

interface MovementEvent {
  vessel_id: number;
  timestamp: string;
  latitude: number;
  longitude: number;
  bearing_change_degrees: number;
  cross_track_distance_km: number;
  reference: string;
}

interface BehaviourAnalysis {
  dataset_id: string;
  completed_at: string;
  summary: {
    movement_deviation_events: number;
    prolonged_stop_events: number;
  };
  deviation_events: MovementEvent[];
}

interface AnomalyEvent {
  vessel_id: number;
  timestamp: string;
  latitude: number;
  longitude: number;
  anomaly_score: number;
  speed: number | null;
  course_change: number | null;
}

interface AnomalyAnalysis {
  dataset_id: string;
  completed_at: string;
  summary: {
    anomaly_records: number;
    vessels_with_anomalies: number;
  };
  top_anomalies: AnomalyEvent[];
}

interface CollisionEvent {
  vessel_id1: number;
  vessel_id2: number;
  event_time: string;
  risk_level: "High" | "Medium" | "Low";
  current_distance_nm: number;
  dcpa_nm: number;
  tcpa_minutes: number;
  reason: string;
}

interface CollisionAnalysis {
  dataset_id: string;
  completed_at: string;
  summary: {
    discovered_encounters: number;
    high_risk: number;
    medium_risk: number;
    low_risk: number;
  };
  top_encounters: CollisionEvent[];
}

interface AlertItem {
  id: string;
  type: EventType;
  severity: Severity;
  vesselIds: number[];
  timestamp: string;
  title: string;
  description: string;
  measurements: {
    label: string;
    value: string;
  }[];
  href: string;
}

interface SavedResults {
  datasetId: string;
  requestKey: number;
  behaviour: BehaviourAnalysis | null;
  anomalies: AnomalyAnalysis | null;
  collisions: CollisionAnalysis | null;
  errors: string[];
}

const severityOrder: Record<Severity, number> = {
  High: 0,
  Medium: 1,
  Review: 2,
  Low: 3,
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function formatDate(value: string): string {
  const date = new Date(value);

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

function formatDecimal(
  value: number | null | undefined,
  digits = 2
): string {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toFixed(digits)
    : "Unavailable";
}

async function readError(
  response: Response
): Promise<string> {
  try {
    const body: unknown = await response.json();

    if (
      typeof body === "object" &&
      body !== null &&
      "detail" in body &&
      typeof body.detail === "string"
    ) {
      return body.detail;
    }
  } catch {
    return `HTTP ${response.status}`;
  }

  return `HTTP ${response.status}`;
}

async function getSaved<T>(
  endpoint: string,
  signal: AbortSignal
): Promise<T | null> {
  const response = await fetch(
    `${API_BASE}${endpoint}`,
    {
      cache: "no-store",
      signal,
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  return (await response.json()) as T;
}

function severityClass(
  severity: Severity
): string {
  if (severity === "High") {
    return "border-[#e4a69d]/40 bg-[#e4a69d]/10 text-[#efb7ad]";
  }

  if (severity === "Medium") {
    return "border-[#dfc48f]/40 bg-[#dfc48f]/10 text-[#e8cf9c]";
  }

  if (severity === "Low") {
    return "border-[#a6e5db]/35 bg-[#a6e5db]/10 text-[#a6e5db]";
  }

  return "border-[#93b6ce]/35 bg-[#93b6ce]/10 text-[#b0d0e2]";
}

function collectAlerts(
  behaviour: BehaviourAnalysis | null,
  anomalies: AnomalyAnalysis | null,
  collisions: CollisionAnalysis | null
): AlertItem[] {
  const result: AlertItem[] = [];

  for (const [index, event] of (
    collisions?.top_encounters ?? []
  ).entries()) {
    result.push({
      id: `collision-${index}-${event.vessel_id1}-${event.vessel_id2}-${event.event_time}`,
      type: "Collision",
      severity: event.risk_level,
      vesselIds: [
        event.vessel_id1,
        event.vessel_id2,
      ],
      timestamp: event.event_time,
      title: `${event.risk_level} collision-risk encounter`,
      description:
        event.reason ||
        "A potential vessel encounter was identified using CPA/TCPA screening.",
      measurements: [
        {
          label: "Separation",
          value: `${formatDecimal(event.current_distance_nm, 4)} NM`,
        },
        {
          label: "DCPA",
          value: `${formatDecimal(event.dcpa_nm, 4)} NM`,
        },
        {
          label: "TCPA",
          value: `${formatDecimal(event.tcpa_minutes)} min`,
        },
      ],
      href: "/workspace/collisions",
    });
  }

  for (const [index, event] of (
    anomalies?.top_anomalies ?? []
  ).entries()) {
    result.push({
      id: `anomaly-${index}-${event.vessel_id}-${event.timestamp}`,
      type: "Anomaly",
      severity: "Review",
      vesselIds: [event.vessel_id],
      timestamp: event.timestamp,
      title: "Unusual AIS observation",
      description:
        "The trained Isolation Forest model identified this observation as anomalous. It requires interpretation and is not proof of unsafe navigation.",
      measurements: [
        {
          label: "Anomaly score",
          value: formatDecimal(event.anomaly_score, 6),
        },
        {
          label: "Speed",
          value: `${formatDecimal(event.speed)} kn`,
        },
        {
          label: "Course change",
          value: `${formatDecimal(event.course_change)}°`,
        },
      ],
      href: "/workspace/anomalies",
    });
  }

  for (const [index, event] of (
    behaviour?.deviation_events ?? []
  ).entries()) {
    result.push({
      id: `movement-${index}-${event.vessel_id}-${event.timestamp}`,
      type: "Movement",
      severity: "Review",
      vesselIds: [event.vessel_id],
      timestamp: event.timestamp,
      title: "Vessel movement deviation",
      description:
        "A significant change relative to recent recorded vessel movement was detected.",
      measurements: [
        {
          label: "Bearing change",
          value: `${formatDecimal(
            event.bearing_change_degrees
          )}°`,
        },
        {
          label: "Cross-track distance",
          value: `${formatDecimal(
            event.cross_track_distance_km,
            3
          )} km`,
        },
      ],
      href: "/workspace",
    });
  }

  result.sort((first, second) => {
    const severityDifference =
      severityOrder[first.severity] -
      severityOrder[second.severity];

    if (severityDifference !== 0) {
      return severityDifference;
    }

    const firstTime = Date.parse(first.timestamp);
    const secondTime = Date.parse(second.timestamp);

    return (
      (Number.isFinite(secondTime) ? secondTime : 0) -
      (Number.isFinite(firstTime) ? firstTime : 0)
    );
  });

  return result;
}

export default function WorkspaceAlertsPage() {
  const {
    selectedDatasetId,
    datasets,
  } = useWorkspaceDataset();

  const [refreshKey, setRefreshKey] = useState(0);
  const [saved, setSaved] = useState<SavedResults | null>(
    null
  );
  const [severityFilter, setSeverityFilter] =
    useState<SeverityFilter>("All");
  const [eventFilter, setEventFilter] =
    useState<EventFilter>("All");
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!selectedDatasetId) {
      return;
    }

    const controller = new AbortController();
    const datasetId = selectedDatasetId;
    const base = `/workspace/datasets/${datasetId}`;

    const load = async () => {
      const responses = await Promise.allSettled([
        getSaved<BehaviourAnalysis>(
          `${base}/analysis`,
          controller.signal
        ),
        getSaved<AnomalyAnalysis>(
          `${base}/anomalies`,
          controller.signal
        ),
        getSaved<CollisionAnalysis>(
          `${base}/collisions`,
          controller.signal
        ),
      ]);

      if (controller.signal.aborted) {
        return;
      }

      const getResult = <T,>(
        index: number
      ): T | null => {
        const response = responses[index];

        return response.status === "fulfilled"
          ? (response.value as T | null)
          : null;
      };

      const names = [
        "Behaviour analysis",
        "Anomaly detection",
        "Collision assessment",
      ];

      const errors = responses.flatMap(
        (response, index) => {
          if (response.status !== "rejected") {
            return [];
          }

          return [
            `${names[index]}: ${
              response.reason instanceof Error
                ? response.reason.message
                : "Request failed"
            }`,
          ];
        }
      );

      setSaved({
        datasetId,
        requestKey: refreshKey,
        behaviour: getResult<BehaviourAnalysis>(0),
        anomalies: getResult<AnomalyAnalysis>(1),
        collisions: getResult<CollisionAnalysis>(2),
        errors,
      });
    };

    void load();

    return () => controller.abort();
  }, [selectedDatasetId, refreshKey]);

  const current =
    saved?.datasetId === selectedDatasetId &&
    saved.requestKey === refreshKey
      ? saved
      : null;

  const loading = Boolean(selectedDatasetId) && !current;

  const selectedDataset = datasets.find(
    (dataset) =>
      dataset.dataset_id === selectedDatasetId
  );

  const alerts = useMemo(
    () =>
      collectAlerts(
        current?.behaviour ?? null,
        current?.anomalies ?? null,
        current?.collisions ?? null
      ),
    [current]
  );

  const filtered = alerts.filter((alert) => {
    const severityMatches =
      severityFilter === "All" ||
      alert.severity === severityFilter;

    const typeMatches =
      eventFilter === "All" ||
      alert.type === eventFilter;

    const query = search.trim().toLowerCase();

    const searchMatches =
      !query ||
      alert.vesselIds.some((id) =>
        String(id).includes(query)
      ) ||
      alert.title.toLowerCase().includes(query);

    return (
      severityMatches &&
      typeMatches &&
      searchMatches
    );
  });

  const visible = showAll
    ? filtered
    : filtered.slice(0, 20);

  const highCount = alerts.filter(
    (event) => event.severity === "High"
  ).length;

  const mediumCount = alerts.filter(
    (event) => event.severity === "Medium"
  ).length;

  const reviewCount = alerts.filter(
    (event) => event.severity === "Review"
  ).length;

  const lowCount = alerts.filter(
    (event) => event.severity === "Low"
  ).length;

  const totalDetected =
    (current?.behaviour?.summary
      .movement_deviation_events ?? 0) +
    (current?.anomalies?.summary.anomaly_records ?? 0) +
    (current?.collisions?.summary
      .discovered_encounters ?? 0);

  const missingAnalyses = [
    {
      name: "Behaviour analysis",
      exists: Boolean(current?.behaviour),
      href: "/workspace",
    },
    {
      name: "Anomaly detection",
      exists: Boolean(current?.anomalies),
      href: "/workspace/anomalies",
    },
    {
      name: "Collision assessment",
      exists: Boolean(current?.collisions),
      href: "/workspace/collisions",
    },
  ].filter((item) => !item.exists);

  return (
    <main className="min-h-screen bg-[#071015] px-6 pb-24 pt-14 text-[#e9f2f0] lg:px-12 lg:pt-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
          <span className="h-px w-9 bg-[#a6e5db]" />
          NAVA / ANALYTICS WORKSPACE / ALERTS
        </div>

        <h1 className="text-[clamp(38px,5vw,68px)] font-medium leading-[1.08] tracking-[-0.065em]">
          Maritime alert
          <br />
          <span className="text-[#a6e5db]">
            intelligence.
          </span>
        </h1>

        <p className="mt-6 max-w-[820px] text-sm leading-8 text-[#90a9af]">
          Review saved collision-risk encounters,
          anomalous AIS observations and vessel
          movement deviations from one selected
          historical dataset. Events are grouped
          by analysis category and severity.
        </p>

        <section className="mt-10 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                ACTIVE AIS DATASET
              </p>

              <h2 className="mt-3 flex items-center gap-3 text-lg font-medium">
                <Database
                  size={19}
                  className="text-[#a6e5db]"
                />
                {selectedDataset?.filename ??
                  (selectedDatasetId
                    ? "Selected dataset"
                    : "No dataset selected")}
              </h2>

              {selectedDataset && (
                <p className="mt-3 flex flex-wrap items-center gap-5 text-xs text-[#91aab0]">
                  <span>
                    {formatNumber(
                      selectedDataset.validation?.valid_rows ??
                        0
                    )}{" "}
                    valid AIS records
                  </span>

                  <span className="flex items-center gap-2">
                    <Ship size={13} />
                    {formatNumber(
                      selectedDataset.validation
                        ?.unique_vessels ?? 0
                    )}{" "}
                    vessels
                  </span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setRefreshKey((value) => value + 1)
              }
              disabled={!selectedDatasetId || loading}
              className="inline-flex items-center gap-2 border border-white/15 px-5 py-3 text-xs text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:opacity-40"
            >
              <RefreshCw size={15} />
              Refresh alerts
            </button>
          </div>
        </section>

        {!selectedDatasetId ? (
          <section className="mt-8 flex min-h-[310px] flex-col items-center justify-center border border-dashed border-white/15 bg-[#0b1920] px-6 text-center">
            <Bell
              size={42}
              strokeWidth={1.3}
              className="text-[#799da3]"
            />

            <h2 className="mt-6 text-xl">
              Select an AIS dataset
            </h2>

            <p className="mt-4 max-w-[440px] text-sm leading-7 text-[#90a9af]">
              Choose a dataset using the Active AIS Dataset
              selector in the workspace navigation to
              load its recorded analysis events.
            </p>

            <Link
              href="/workspace/modules"
              className="mt-6 inline-flex items-center gap-2 text-xs text-[#a6e5db]"
            >
              Open Analytics Modules
              <ArrowRight size={15} />
            </Link>
          </section>
        ) : loading ? (
          <section className="mt-8 flex min-h-[300px] items-center justify-center gap-3 border border-white/10 bg-[#0b1920] text-sm text-[#90a9af]">
            <LoaderCircle
              size={20}
              className="animate-spin text-[#a6e5db]"
            />
            Loading saved analytical events...
          </section>
        ) : (
          <>
            {current &&
              current.errors.length > 0 && (
                <div
                  role="alert"
                  className="mt-7 border border-[#e5a59c]/35 bg-[#0b1920] p-5 text-xs leading-7 text-[#e5a59c]"
                >
                  <div className="mb-2 flex items-center gap-2 font-medium">
                    <AlertCircle size={16} />
                    Some analysis results could not be loaded
                  </div>

                  {current.errors.map((message) => (
                    <p key={message}>{message}</p>
                  ))}
                </div>
              )}

            <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "High risk",
                  value: highCount,
                  color: "text-[#efb7ad]",
                  icon: ShieldAlert,
                },
                {
                  label: "Medium risk",
                  value: mediumCount,
                  color: "text-[#e8cf9c]",
                  icon: AlertCircle,
                },
                {
                  label: "Review required",
                  value: reviewCount,
                  color: "text-[#b0d0e2]",
                  icon: Activity,
                },
                {
                  label: "Low risk",
                  value: lowCount,
                  color: "text-[#a6e5db]",
                  icon: CheckCircle2,
                },
              ].map((metric) => {
                const Icon = metric.icon;

                return (
                  <div
                    key={metric.label}
                    className="border border-white/10 bg-[#0b1920] p-6"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-[#91aab0]">
                        {metric.label}
                      </p>

                      <Icon
                        size={19}
                        className={metric.color}
                      />
                    </div>

                    <p className="mt-5 text-3xl font-medium">
                      {formatNumber(metric.value)}
                    </p>
                  </div>
                );
              })}
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                    EVENT INVENTORY
                  </p>

                  <h2 className="mt-3 text-xl font-medium">
                    Saved analysis coverage
                  </h2>
                </div>

                <span className="flex items-center gap-2 text-xs text-[#92adaf]">
                  <Clock3 size={15} />
                  Historical dataset
                </span>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: "Collision encounters",
                    value:
                      current?.collisions?.summary
                        .discovered_encounters ?? 0,
                  },
                  {
                    label: "AIS anomalies",
                    value:
                      current?.anomalies?.summary
                        .anomaly_records ?? 0,
                  },
                  {
                    label: "Movement deviations",
                    value:
                      current?.behaviour?.summary
                        .movement_deviation_events ?? 0,
                  },
                  {
                    label: "Returned alert entries",
                    value: alerts.length,
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="border border-white/10 bg-[#071319] p-5"
                  >
                    <p className="text-xs text-[#90a9af]">
                      {metric.label}
                    </p>

                    <p className="mt-4 text-2xl font-medium text-[#a6e5db]">
                      {formatNumber(metric.value)}
                    </p>
                  </div>
                ))}
              </div>

              <p className="mt-5 text-xs leading-7 text-[#839ba2]">
                Total detected events across the available
                analysis summaries:{" "}
                <strong className="text-[#dbeae7]">
                  {formatNumber(totalDetected)}
                </strong>
                . The alert list contains the events returned
                by the saved analysis APIs, not necessarily
                every detected observation.
              </p>

              {missingAnalyses.length > 0 && (
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="mb-3 text-xs text-[#91aab0]">
                    Analyses without saved results
                  </p>

                  <div className="flex flex-wrap gap-5">
                    {missingAnalyses.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        className="inline-flex items-center gap-2 text-xs text-[#a6e5db]"
                      >
                        {item.name}
                        <ArrowRight size={14} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <div className="mb-6">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                  UNIFIED EVENT LOG
                </p>

                <h2 className="mt-3 text-xl font-medium">
                  Recorded alerts
                </h2>

                <p className="mt-3 text-xs leading-7 text-[#90a9af]">
                  Collision encounters retain their assessed
                  High, Medium or Low classification.
                  Anomalies and movement deviations are
                  marked Review because they do not have
                  an equivalent collision-risk severity.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1.3fr]">
                <div>
                  <label
                    htmlFor="alert-severity"
                    className="mb-2 block text-xs text-[#91aab0]"
                  >
                    Severity
                  </label>

                  <select
                    id="alert-severity"
                    value={severityFilter}
                    onChange={(event) => {
                      setSeverityFilter(
                        event.target.value as SeverityFilter
                      );
                      setShowAll(false);
                    }}
                    className="w-full border border-[#55747b]/60 bg-[#071319] px-4 py-3 text-sm text-[#e9f2f0] outline-none focus:border-[#a6e5db]"
                  >
                    {[
                      "All",
                      "High",
                      "Medium",
                      "Low",
                      "Review",
                    ].map((value) => (
                      <option key={value} value={value}>
                        {value === "All"
                          ? "All severities"
                          : value}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="alert-type"
                    className="mb-2 block text-xs text-[#91aab0]"
                  >
                    Event category
                  </label>

                  <select
                    id="alert-type"
                    value={eventFilter}
                    onChange={(event) => {
                      setEventFilter(
                        event.target.value as EventFilter
                      );
                      setShowAll(false);
                    }}
                    className="w-full border border-[#55747b]/60 bg-[#071319] px-4 py-3 text-sm text-[#e9f2f0] outline-none focus:border-[#a6e5db]"
                  >
                    {[
                      "All",
                      "Collision",
                      "Anomaly",
                      "Movement",
                    ].map((value) => (
                      <option key={value} value={value}>
                        {value === "All"
                          ? "All event types"
                          : value}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="alert-search"
                    className="mb-2 block text-xs text-[#91aab0]"
                  >
                    Search vessel or event
                  </label>

                  <div className="relative">
                    <Search
                      size={16}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[#86a1a7]"
                    />

                    <input
                      id="alert-search"
                      value={search}
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setShowAll(false);
                      }}
                      placeholder="Vessel ID or event..."
                      className="w-full border border-[#55747b]/60 bg-[#071319] py-3 pl-11 pr-4 text-sm text-[#e9f2f0] outline-none placeholder:text-[#718d94] focus:border-[#a6e5db]"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
                <p className="text-xs text-[#91aab0]">
                  {formatNumber(filtered.length)} matching
                  returned events
                </p>

                <p className="text-xs text-[#819ba2]">
                  Severity first, newest first within each level
                </p>
              </div>

              {visible.length === 0 ? (
                <div className="py-16 text-center">
                  <Bell
                    size={35}
                    className="mx-auto text-[#74969c]"
                  />

                  <p className="mt-5 text-sm text-[#91aab0]">
                    No matching events found.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {visible.map((alert) => (
                    <article
                      key={alert.id}
                      className="py-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <span
                              className={`inline-flex border px-3 py-1.5 text-[11px] font-medium ${severityClass(
                                alert.severity
                              )}`}
                            >
                              {alert.severity}
                            </span>

                            <span className="border border-white/15 px-3 py-1.5 text-[11px] text-[#9bb3b7]">
                              {alert.type}
                            </span>
                          </div>

                          <h3 className="mt-4 text-base font-medium">
                            {alert.title}
                          </h3>

                          <p className="mt-2 text-xs text-[#a5bcc0]">
                            Vessel{" "}
                            {alert.vesselIds.join(" / ")}
                          </p>

                          <p className="mt-4 max-w-[850px] text-xs leading-7 text-[#8fa8ae]">
                            {alert.description}
                          </p>

                          <div className="mt-5 flex flex-wrap gap-4">
                            {alert.measurements.map(
                              (measurement) => (
                                <div
                                  key={measurement.label}
                                  className="border border-white/10 bg-[#071319] px-4 py-3"
                                >
                                  <p className="text-[10px] text-[#819ba2]">
                                    {measurement.label}
                                  </p>

                                  <p className="mt-2 text-xs font-medium text-[#e9f2f0]">
                                    {measurement.value}
                                  </p>
                                </div>
                              )
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-start gap-4 sm:items-end">
                          <span className="flex items-center gap-2 text-xs text-[#8fa8ae]">
                            <Clock3 size={14} />
                            {formatDate(alert.timestamp)}
                          </span>

                          <Link
                            href={alert.href}
                            className="inline-flex items-center gap-2 text-xs font-medium text-[#a6e5db] hover:text-white"
                          >
                            Open analysis
                            <ArrowRight size={15} />
                          </Link>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {!showAll && filtered.length > 20 && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="mt-5 border border-[#a6e5db]/40 px-5 py-3 text-xs text-[#a6e5db] hover:border-[#a6e5db]"
                >
                  Show all {formatNumber(filtered.length)} returned events
                </button>
              )}

              {showAll && filtered.length > 20 && (
                <button
                  type="button"
                  onClick={() => setShowAll(false)}
                  className="mt-5 border border-white/15 px-5 py-3 text-xs text-[#a6e5db]"
                >
                  Show fewer events
                </button>
              )}
            </section>
          </>
        )}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-5 border-t border-white/10 pt-7">
          <p className="max-w-[880px] text-xs leading-7 text-[#819ba2]">
            Alerts are generated from saved historical AIS
            analyses. They do not represent real-time
            emergency notifications, confirmed incidents
            or operational navigation instructions.
            Different event categories may refer to
            overlapping observations.
          </p>

          <Link
            href="/workspace/modules"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#a6e5db]"
          >
            Analytics Modules
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </main>
  );
}
