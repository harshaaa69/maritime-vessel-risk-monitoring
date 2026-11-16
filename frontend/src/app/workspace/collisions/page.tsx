
"use client";

import Link from "next/link";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";
import {
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Database,
  LoaderCircle,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Ship,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

type RiskLevel = "High" | "Medium" | "Low";
type RiskFilter = "All" | RiskLevel;

interface Dataset {
  dataset_id: string;
  filename: string;
  validation: {
    valid_rows: number;
    unique_vessels: number;
  };
}

interface DatasetResponse {
  datasets: Dataset[];
}

interface VesselPosition {
  vessel_id: number;
  lat: number;
  lon: number;
  speed: number;
  course: number;
  timestamp: string;
}

interface Encounter {
  vessel_id1: number;
  vessel_id2: number;
  event_time: string;
  time_gap_seconds: number;
  current_distance_nm: number;
  dcpa_nm: number;
  tcpa_minutes: number;
  motion_status: string;
  relative_speed_mps: number;
  risk_level: RiskLevel;
  risk_score: number;
  reason: string;
  vessel_1: VesselPosition;
  vessel_2: VesselPosition;
}

interface CollisionAnalysis {
  dataset_id: string;
  filename: string;
  status: string;
  completed_at: string;
  method: string;
  configuration: {
    encounter_radius_nm: number;
    time_tolerance_seconds: number;
    encounter_group_minutes: number;
    max_nearest_observations: number;
  };
  summary: {
    total_observations: number;
    unique_vessels: number;
    candidate_pairs_examined: number;
    discovered_encounters: number;
    evaluated_encounters: number;
    high_risk: number;
    medium_risk: number;
    low_risk: number;
    vessels_in_encounters: number;
  };
  top_encounters: Encounter[];
  interpretation: string;
}

function number(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function dateTime(value: string): string {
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

async function getError(response: Response): Promise<string> {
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

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    cache: "no-store",
    ...options,
  });

  if (!response.ok) {
    throw new Error(await getError(response));
  }

  return (await response.json()) as T;
}

async function loadSaved(
  datasetId: string,
  signal: AbortSignal
): Promise<CollisionAnalysis | null> {
  const response = await fetch(
    `${API_BASE}/workspace/datasets/${datasetId}/collisions`,
    {
      cache: "no-store",
      signal,
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await getError(response));
  }

  return (await response.json()) as CollisionAnalysis;
}

function riskClass(risk: RiskLevel): string {
  if (risk === "High") {
    return "border-[#dca295]/40 bg-[#dca295]/10 text-[#f0b4a7]";
  }

  if (risk === "Medium") {
    return "border-[#d9c08f]/40 bg-[#d9c08f]/10 text-[#e8d09d]";
  }

  return "border-[#a6e5db]/35 bg-[#a6e5db]/10 text-[#a6e5db]";
}

export default function WorkspaceCollisionsPage() {
  const {
    selectedDatasetId: sharedDatasetId,
    setSelectedDatasetId: setSharedDatasetId,
  } = useWorkspaceDataset();

  const requestRef = useRef<AbortController | null>(null);
  const runIdRef = useRef(0);

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [datasetId, setDatasetId] = useState("");
  const [analysis, setAnalysis] = useState<CollisionAnalysis | null>(null);

  const [datasetsLoading, setDatasetsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [datasetError, setDatasetError] = useState<string | null>(
    null
  );

  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] =
    useState<RiskFilter>("All");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    request<DatasetResponse>(
      "/workspace/datasets",
      { signal: controller.signal }
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setDatasets(result.datasets);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setDatasetError(
            caught instanceof Error
              ? caught.message
              : "Unable to load datasets."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDatasetsLoading(false);
        }
      });

    return () => {
      controller.abort();
      requestRef.current?.abort();
      runIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!datasetId) {
      return;
    }

    const controller = new AbortController();
    requestRef.current = controller;

    loadSaved(datasetId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setAnalysis(result);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load saved collision results."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [datasetId]);

  const changeDataset = (nextId: string) => {
    requestRef.current?.abort();
    runIdRef.current += 1;

    setDatasetId(nextId);
    setAnalysis(null);
    setLoading(Boolean(nextId));
    setRunning(false);
    setError(null);
    setSearch("");
    setRiskFilter("All");
    setExpanded(null);
    setShowAll(false);
  };

  useEffect(() => {
    if (datasetId === sharedDatasetId) {
      return;
    }

    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        changeDataset(sharedDatasetId);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sharedDatasetId, datasetId]);

  const refreshDatasets = async () => {
    setDatasetsLoading(true);
    setDatasetError(null);

    try {
      const result = await request<DatasetResponse>(
        "/workspace/datasets"
      );

      setDatasets(result.datasets);
    } catch (caught) {
      setDatasetError(
        caught instanceof Error
          ? caught.message
          : "Unable to refresh datasets."
      );
    } finally {
      setDatasetsLoading(false);
    }
  };

  const runAssessment = async () => {
    if (!datasetId || running || loading) {
      return;
    }

    const currentRun = ++runIdRef.current;
    const currentDataset = datasetId;

    setRunning(true);
    setError(null);
    setExpanded(null);

    try {
      const result = await request<CollisionAnalysis>(
        `/workspace/datasets/${currentDataset}/collisions/analyze`,
        { method: "POST" }
      );

      if (runIdRef.current !== currentRun) {
        return;
      }

      setAnalysis(result);
      setRiskFilter("All");
      setSearch("");
      setShowAll(false);
    } catch (caught) {
      if (runIdRef.current === currentRun) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Collision assessment failed."
        );
      }
    } finally {
      if (runIdRef.current === currentRun) {
        setRunning(false);
      }
    }
  };

  const activeAnalysis =
    analysis?.dataset_id === datasetId
      ? analysis
      : null;

  const selectedDataset = datasets.find(
    (item) => item.dataset_id === datasetId
  );

  const filtered = (activeAnalysis?.top_encounters ?? []).filter(
    (event) => {
      const matchRisk =
        riskFilter === "All" ||
        event.risk_level === riskFilter;

      const query = search.trim();

      const matchVessel =
        !query ||
        String(event.vessel_id1).includes(query) ||
        String(event.vessel_id2).includes(query);

      return matchRisk && matchVessel;
    }
  );

  const visible = showAll ? filtered : filtered.slice(0, 10);

  const summary = activeAnalysis?.summary;

  return (
    <main className="min-h-screen bg-[#071015] text-[#e9f2f0]">
      <header className="border-b border-white/10 bg-[#08151b]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-6 lg:px-12">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center border border-[#a6e5db]/40 text-[#a6e5db]">
              <Ship size={23} strokeWidth={1.3} />
            </span>
            <span>
              <span className="block text-2xl font-semibold tracking-[-0.08em]">
                NAVA<span className="text-[#a6e5db]">.</span>
              </span>
              <span className="block text-[9px] uppercase tracking-[0.18em] text-[#93aeb3]">
                Maritime Intelligence
              </span>
            </span>
          </Link>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 text-xs text-[#b1c4c8] hover:text-[#a6e5db]"
          >
            <ArrowLeft size={15} />
            Back to workspace
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-6 pb-24 pt-14 lg:px-12 lg:pt-20">
        <div className="mb-10">
          <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
            <span className="h-px w-9 bg-[#a6e5db]" />
            NAVA / ANALYTICS WORKSPACE / COLLISIONS
          </div>

          <h1 className="text-[clamp(38px,5vw,68px)] font-medium leading-[1.08] tracking-[-0.065em]">
            Collision risk
            <br />
            <span className="text-[#a6e5db]">
              intelligence.
            </span>
          </h1>

          <p className="mt-6 max-w-[770px] text-sm leading-8 text-[#90a9af]">
            Discover potential vessel encounters from uploaded AIS
            observations. Assess separation, closest point of approach
            and time to closest approach using NAVA&apos;s existing
            collision-risk rules.
          </p>
        </div>

        <section className="border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                01 / DATA SOURCE
              </p>
              <h2 className="mt-3 text-xl font-medium">
                Uploaded AIS dataset
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void refreshDatasets()}
              disabled={datasetsLoading || running}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-xs text-[#a6e5db] hover:border-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={datasetsLoading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
            <select
              value={datasetId}
              onChange={(event) => {
                changeDataset(event.target.value);
                setSharedDatasetId(event.target.value);
              }}
              disabled={datasetsLoading || running}
              aria-label="Select AIS dataset"
              className="min-h-[52px] w-full border border-[#55747b]/60 bg-[#071319] px-4 text-sm text-[#e9f2f0] outline-none focus:border-[#a6e5db] disabled:opacity-50"
            >
              <option value="">Choose a dataset</option>
              {datasets.map((item) => (
                <option
                  key={item.dataset_id}
                  value={item.dataset_id}
                >
                  {item.filename} (
                  {number(item.validation.unique_vessels)} vessels)
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void runAssessment()}
              disabled={!datasetId || loading || running}
              className="inline-flex min-h-[52px] items-center justify-center gap-3 bg-[#a6e5db] px-7 text-sm font-semibold text-[#071015] hover:bg-[#c1f1e9] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {running ? (
                <>
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                  Assessing...
                </>
              ) : (
                <>
                  <Play size={17} />
                  {activeAnalysis
                    ? "Run assessment again"
                    : "Run collision assessment"}
                </>
              )}
            </button>
          </div>

          {selectedDataset && (
            <div className="mt-5 flex flex-wrap gap-6 text-xs text-[#91aab0]">
              <span className="flex items-center gap-2">
                <Database size={15} className="text-[#a6e5db]" />
                {number(selectedDataset.validation.valid_rows)}{" "}
                valid rows
              </span>
              <span className="flex items-center gap-2">
                <Ship size={15} className="text-[#a6e5db]" />
                {number(selectedDataset.validation.unique_vessels)}{" "}
                vessels
              </span>
            </div>
          )}

          {(error || datasetError) && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-3 border border-[#dca295]/30 p-4 text-sm text-[#eab3a8]"
            >
              <AlertCircle size={17} className="shrink-0" />
              {error || datasetError}
            </div>
          )}
        </section>

        {loading || running ? (
          <div className="mt-7 flex min-h-[270px] items-center justify-center gap-3 border border-white/10 bg-[#0b1920] text-sm text-[#9cb5b8]">
            <LoaderCircle
              size={20}
              className="animate-spin text-[#a6e5db]"
            />
            {running
              ? "Screening vessel encounters..."
              : "Loading saved collision analysis..."}
          </div>
        ) : activeAnalysis && summary ? (
          <>
            <section className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                {
                  label: "Encounter groups",
                  value: summary.discovered_encounters,
                  icon: Activity,
                },
                {
                  label: "High risk",
                  value: summary.high_risk,
                  icon: ShieldAlert,
                },
                {
                  label: "Medium risk",
                  value: summary.medium_risk,
                  icon: AlertCircle,
                },
                {
                  label: "Low risk",
                  value: summary.low_risk,
                  icon: CheckCircle2,
                },
              ].map((metric) => {
                const Icon = metric.icon;

                return (
                  <div
                    key={metric.label}
                    className="border border-white/10 bg-[#0c1b22] p-5 sm:p-6"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#8fa9ae]">
                        {metric.label}
                      </p>
                      <Icon size={18} className="text-[#a6e5db]" />
                    </div>
                    <p className="mt-5 text-3xl font-medium tracking-[-0.05em]">
                      {number(metric.value)}
                    </p>
                  </div>
                );
              })}
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                    02 / RISK DISTRIBUTION
                  </p>
                  <h2 className="mt-3 text-xl font-medium">
                    Encounter classification
                  </h2>
                </div>

                <span className="inline-flex items-center gap-2 border border-[#a6e5db]/30 px-3 py-2 text-xs text-[#a6e5db]">
                  <CheckCircle2 size={15} />
                  Assessment completed
                </span>
              </div>

              <div className="mt-8 flex h-3 w-full overflow-hidden bg-white/5">
                {(
                  [
                    ["high_risk", "#dca295"],
                    ["medium_risk", "#d9c08f"],
                    ["low_risk", "#a6e5db"],
                  ] as const
                ).map(([key, color]) => (
                  <div
                    key={key}
                    style={{
                      width: `${
                        summary.evaluated_encounters > 0
                          ? (summary[key] /
                              summary.evaluated_encounters) *
                            100
                          : 0
                      }%`,
                      backgroundColor: color,
                    }}
                  />
                ))}
              </div>

              <div className="mt-6 grid gap-5 text-sm sm:grid-cols-3">
                {(
                  [
                    ["High", summary.high_risk, "#dca295"],
                    ["Medium", summary.medium_risk, "#d9c08f"],
                    ["Low", summary.low_risk, "#a6e5db"],
                  ] as const
                ).map(([label, count, color]) => (
                  <div key={label} className="flex items-center gap-3">
                    <span
                      className="h-2.5 w-2.5"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-[#9eb4b7]">
                      {label}
                    </span>
                    <strong className="font-medium">
                      {number(count)}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="mt-8 grid gap-5 border-t border-white/10 pt-6 text-xs sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Scored observations", summary.total_observations],
                  ["Unique vessels", summary.unique_vessels],
                  ["Candidate pairs", summary.candidate_pairs_examined],
                  ["Vessels involved", summary.vessels_in_encounters],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-[#819ba2]">{label}</p>
                    <p className="mt-2 text-lg text-[#e9f2f0]">
                      {number(value as number)}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                03 / ENCOUNTER INSPECTION
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Highest-priority encounters
              </h2>

              <p className="mt-3 max-w-[760px] text-xs leading-7 text-[#90a9af]">
                Inspect up to 50 returned encounter groups.
                Select a row to view both vessel observations
                and the risk assessment reason.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                {(
                  ["All", "High", "Medium", "Low"] as const
                ).map((risk) => (
                  <button
                    key={risk}
                    type="button"
                    onClick={() => {
                      setRiskFilter(risk);
                      setExpanded(null);
                      setShowAll(false);
                    }}
                    className={`border px-4 py-2.5 text-xs transition-colors ${
                      riskFilter === risk
                        ? "border-[#a6e5db] bg-[#a6e5db]/10 text-[#a6e5db]"
                        : "border-white/15 text-[#91aab0] hover:border-[#a6e5db]/50"
                    }`}
                  >
                    {risk}
                  </button>
                ))}

                <div className="relative min-w-[190px] flex-1 sm:max-w-[270px] sm:ml-auto">
                  <Search
                    size={15}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#86a1a7]"
                  />
                  <input
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setExpanded(null);
                      setShowAll(false);
                    }}
                    placeholder="Search vessel ID..."
                    aria-label="Search vessel IDs"
                    className="w-full border border-white/15 bg-[#071319] py-3 pl-11 pr-4 text-xs outline-none placeholder:text-[#718d94] focus:border-[#a6e5db]"
                  />
                </div>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[810px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-[#8ca7ad]">
                      <th className="px-3 py-4 font-medium">Vessel pair</th>
                      <th className="px-3 py-4 font-medium">Encounter time</th>
                      <th className="px-3 py-4 font-medium">Distance (NM)</th>
                      <th className="px-3 py-4 font-medium">DCPA (NM)</th>
                      <th className="px-3 py-4 font-medium">TCPA (min)</th>
                      <th className="px-3 py-4 font-medium">Risk</th>
                      <th className="px-3 py-4 font-medium">Details</th>
                    </tr>
                  </thead>

                  <tbody>
                    {visible.map((event, index) => (
                      <tr
                        key={`${event.vessel_id1}-${event.vessel_id2}-${event.event_time}-${index}`}
                        className="border-b border-white/10"
                      >
                        <td className="px-3 py-4 text-[#a6e5db]">
                          {event.vessel_id1} / {event.vessel_id2}
                        </td>
                        <td className="px-3 py-4 text-[#d5e6e3]">
                          {dateTime(event.event_time)}
                        </td>
                        <td className="px-3 py-4">
                          {event.current_distance_nm.toFixed(4)}
                        </td>
                        <td className="px-3 py-4">
                          {event.dcpa_nm.toFixed(4)}
                        </td>
                        <td className="px-3 py-4">
                          {event.tcpa_minutes.toFixed(2)}
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`inline-block border px-3 py-1.5 ${riskClass(event.risk_level)}`}
                          >
                            {event.risk_level}
                          </span>
                        </td>
                        <td className="px-3 py-4">
                          <button
                            type="button"
                            onClick={() =>
                              setExpanded(
                                expanded === index ? null : index
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-[#a6e5db]"
                            aria-expanded={expanded === index}
                          >
                            View
                            <ChevronDown
                              size={14}
                              className={
                                expanded === index ? "rotate-180" : ""
                              }
                            />
                          </button>

                          {expanded === index && (
                            <div className="mt-4 min-w-[210px] space-y-3 border border-white/10 bg-[#071319] p-4 text-[#c6d8d5]">
                              <p>
                                <strong>Motion:</strong>{" "}
                                {event.motion_status}
                              </p>
                              <p>
                                <strong>Reason:</strong>{" "}
                                {event.reason}
                              </p>
                              <p>
                                <strong>Time gap:</strong>{" "}
                                {event.time_gap_seconds} seconds
                              </p>
                              <p>
                                <strong>Vessel 1:</strong>{" "}
                                {event.vessel_1.lat.toFixed(5)},{" "}
                                {event.vessel_1.lon.toFixed(5)}
                              </p>
                              <p>
                                <strong>Vessel 2:</strong>{" "}
                                {event.vessel_2.lat.toFixed(5)},{" "}
                                {event.vessel_2.lon.toFixed(5)}
                              </p>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {filtered.length === 0 && (
                <p className="py-8 text-center text-sm text-[#91aab0]">
                  No matching encounters in the returned results.
                </p>
              )}

              {filtered.length > 10 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAll(!showAll);
                    setExpanded(null);
                  }}
                  className="mt-6 text-xs font-semibold text-[#a6e5db]"
                >
                  {showAll
                    ? "Show fewer encounters"
                    : `Show all ${filtered.length} returned matches`}
                </button>
              )}

              <p className="mt-6 text-xs leading-7 text-[#829ba2]">
                Showing {visible.length} of{" "}
                {number(summary.discovered_encounters)} discovered
                encounter groups. Search and risk filters apply
                to the API&apos;s top 50 encounters only.
              </p>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                04 / ANALYSIS SETTINGS
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Encounter screening configuration
              </h2>

              <div className="mt-6 grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
                {[
                  [
                    "Search radius",
                    `${activeAnalysis.configuration.encounter_radius_nm} NM`,
                  ],
                  [
                    "Time tolerance",
                    `${activeAnalysis.configuration.time_tolerance_seconds} sec`,
                  ],
                  [
                    "Grouping window",
                    `${activeAnalysis.configuration.encounter_group_minutes} min`,
                  ],
                  [
                    "Nearest observations",
                    String(
                      activeAnalysis.configuration.max_nearest_observations
                    ),
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="border border-white/10 bg-[#071319] p-4"
                  >
                    <p className="text-xs text-[#829ba2]">{label}</p>
                    <p className="mt-3 font-medium text-[#e9f2f0]">
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex items-center gap-3 border-t border-white/10 pt-6 text-xs text-[#8da7ac]">
                <Clock3 size={16} className="text-[#a6e5db]" />
                Last completed: {dateTime(activeAnalysis.completed_at)}
              </div>

              <p className="mt-5 text-xs leading-7 text-[#8ea8ad]">
                {activeAnalysis.interpretation}
              </p>
            </section>
          </>
        ) : (
          <section className="mt-7 flex min-h-[260px] flex-col items-center justify-center border border-dashed border-white/10 bg-[#0b1920] px-6 text-center">
            <ShieldAlert
              size={39}
              strokeWidth={1.2}
              className="text-[#74969c]"
            />
            <h2 className="mt-5 text-lg font-medium">
              {datasetId
                ? "No collision analysis available"
                : "Select a dataset to begin"}
            </h2>
            <p className="mt-3 max-w-[420px] text-sm leading-7 text-[#8fa8ad]">
              {datasetId
                ? "Run collision assessment to discover potential vessel encounters."
                : "Choose an uploaded AIS dataset to load saved results or run a new assessment."}
            </p>
          </section>
        )}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-5 border-t border-white/10 pt-7">
          <p className="max-w-[830px] text-xs leading-7 text-[#829ba2]">
            Collision-risk classifications are based on historical AIS
            data and constant-motion CPA/TCPA estimates. Encounter
            screening is bounded and may miss candidates in dense
            traffic. Results must not be used for live navigational
            decisions.
          </p>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#a6e5db]"
          >
            <ArrowLeft size={15} />
            Return to workspace
          </Link>
        </div>
      </div>
    </main>
  );
}
