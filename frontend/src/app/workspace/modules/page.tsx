
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Compass,
  Database,
  LoaderCircle,
  RefreshCw,
  Route,
  ShieldAlert,
  Ship,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

interface WorkspaceDataset {
  dataset_id: string;
  filename: string;
  uploaded_at?: string;
  status: string;
  analysis_status?: string;
  behavior_analysis_status?: string;
  anomaly_analysis_status?: string;
  collision_analysis_status?: string;
  validation: {
    valid_rows: number;
    unique_vessels: number;
  };
  anomaly_summary?: {
    anomaly_records: number;
  };
  collision_summary?: {
    discovered_encounters: number;
    high_risk: number;
  };
}

interface DatasetListResponse {
  datasets: WorkspaceDataset[];
  total_datasets: number;
}

interface AnalysisModule {
  title: string;
  number: string;
  description: string;
  href: string;
  status: "Available" | "Completed" | "Ready";
  icon: typeof Activity;
  detail: string;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function formatDate(value?: string): string {
  if (!value) {
    return "Unavailable";
  }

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
      timeZone: "UTC",
      hour12: false,
    }).format(date) + " UTC"
  );
}

async function fetchDatasets(
  signal?: AbortSignal
): Promise<DatasetListResponse> {
  const response = await fetch(
    `${API_BASE}/workspace/datasets`,
    {
      cache: "no-store",
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(
      `Unable to load workspace datasets (HTTP ${response.status}).`
    );
  }

  return (await response.json()) as DatasetListResponse;
}

export default function WorkspaceModulesPage() {
  const [datasets, setDatasets] = useState<
    WorkspaceDataset[]
  >([]);
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(
    null
  );

  useEffect(() => {
    const controller = new AbortController();

    fetchDatasets(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setDatasets(result.datasets);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to retrieve datasets."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, []);

  const refresh = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchDatasets();

      setDatasets(result.datasets);

      if (
        selectedId &&
        !result.datasets.some(
          (dataset) =>
            dataset.dataset_id === selectedId
        )
      ) {
        setSelectedId("");
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to refresh datasets."
      );
    } finally {
      setLoading(false);
    }
  };

  const selectedDataset = datasets.find(
    (dataset) => dataset.dataset_id === selectedId
  );

  const behaviorCompleted =
    selectedDataset?.analysis_status === "completed" ||
    selectedDataset?.behavior_analysis_status === "completed";

  const anomalyCompleted =
    selectedDataset?.anomaly_analysis_status === "completed";

  const collisionCompleted =
    selectedDataset?.collision_analysis_status === "completed";

  const modules: AnalysisModule[] = [
    {
      number: "01",
      title: "Vessel Behaviour Analysis",
      description:
        "Examine vessel movement, unusual course changes, speed variations and prolonged stops.",
      href: "/workspace",
      status: behaviorCompleted
        ? "Completed"
        : "Available",
      icon: Activity,
      detail: behaviorCompleted
        ? "Saved behaviour results available"
        : "Open workspace to run behaviour analysis",
    },
    {
      number: "02",
      title: "Trajectory Prediction",
      description:
        "Explore historical vessel routes on a map and forecast positions at 5, 10 and 15-minute intervals.",
      href: "/workspace/trajectory",
      status: "Ready",
      icon: Route,
      detail: "Historical AIS route and baseline forecast",
    },
    {
      number: "03",
      title: "Anomaly Detection",
      description:
        "Use the trained Isolation Forest model to identify unusual AIS observations and inspect anomaly scores.",
      href: "/workspace/anomalies",
      status: anomalyCompleted
        ? "Completed"
        : "Available",
      icon: ShieldAlert,
      detail: anomalyCompleted
        ? `${formatNumber(
            selectedDataset?.anomaly_summary?.anomaly_records ?? 0
          )} detected anomalies`
        : "Analysis can be run from this module",
    },
    {
      number: "04",
      title: "Collision Risk Assessment",
      description:
        "Identify candidate vessel encounters and assess CPA, TCPA and High, Medium or Low collision risk.",
      href: "/workspace/collisions",
      status: collisionCompleted
        ? "Completed"
        : "Available",
      icon: Compass,
      detail: collisionCompleted
        ? `${formatNumber(
            selectedDataset?.collision_summary?.discovered_encounters ?? 0
          )} encounter groups`
        : "Analysis can be run from this module",
    },
  ];

  const completedCount = [
    behaviorCompleted,
    anomalyCompleted,
    collisionCompleted,
  ].filter(Boolean).length;

  return (
    <main className="min-h-screen bg-[#071015] text-[#e9f2f0]">
      <header className="border-b border-white/10 bg-[#08151b]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-5 px-6 py-6 lg:px-12">
          <Link
            href="/"
            className="flex items-center gap-3"
          >
            <span className="flex h-11 w-11 items-center justify-center border border-[#a6e5db]/40 text-[#a6e5db]">
              <Ship
                size={23}
                strokeWidth={1.3}
              />
            </span>

            <span>
              <span className="block text-2xl font-semibold tracking-[-0.08em]">
                NAVA
                <span className="text-[#a6e5db]">
                  .
                </span>
              </span>
              <span className="block text-[9px] uppercase tracking-[0.18em] text-[#93aeb3]">
                Maritime Intelligence
              </span>
            </span>
          </Link>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 text-xs text-[#b1c4c8] transition-colors hover:text-[#a6e5db]"
          >
            <ArrowLeft size={15} />
            Back to workspace
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-6 pb-24 pt-14 lg:px-12 lg:pt-20">
        <div className="mb-11 max-w-[850px]">
          <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
            <span className="h-px w-9 bg-[#a6e5db]" />
            NAVA / ANALYTICS WORKSPACE
          </div>

          <h1 className="text-[clamp(38px,5vw,68px)] font-medium leading-[1.08] tracking-[-0.065em]">
            Maritime analytics
            <br />
            <span className="text-[#a6e5db]">
              modules.
            </span>
          </h1>

          <p className="mt-6 max-w-[760px] text-sm leading-8 text-[#90a9af]">
            Access NAVA&apos;s vessel behaviour,
            trajectory prediction, anomaly detection
            and collision-risk assessment tools.
            All analyses operate on uploaded historical
            AIS datasets.
          </p>
        </div>

        <section className="border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                DATASET LIBRARY
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Select a workspace dataset
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-xs text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={
                  loading ? "animate-spin" : ""
                }
              />
              Refresh
            </button>
          </div>

          <select
            value={selectedId}
            onChange={(event) =>
              setSelectedId(event.target.value)
            }
            disabled={loading}
            aria-label="Select workspace dataset"
            className="w-full border border-[#55747b]/60 bg-[#071319] px-4 py-4 text-sm text-[#e9f2f0] outline-none focus:border-[#a6e5db] disabled:opacity-50"
          >
            <option value="">
              Choose an uploaded dataset
            </option>

            {datasets.map((dataset) => (
              <option
                key={dataset.dataset_id}
                value={dataset.dataset_id}
              >
                {dataset.filename} (
                {formatNumber(
                  dataset.validation.unique_vessels
                )} vessels)
              </option>
            ))}
          </select>

          {error && (
            <p
              role="alert"
              className="mt-5 flex items-center gap-2 text-sm text-[#e5a59c]"
            >
              <AlertCircle size={17} />
              {error}
            </p>
          )}

          {loading && (
            <p className="mt-5 flex items-center gap-2 text-xs text-[#90a9af]">
              <LoaderCircle
                size={15}
                className="animate-spin"
              />
              Loading datasets...
            </p>
          )}

          {!loading &&
            datasets.length === 0 &&
            !error && (
              <p className="mt-5 text-sm text-[#90a9af]">
                No uploaded datasets found.{" "}
                <Link
                  href="/workspace"
                  className="text-[#a6e5db] underline underline-offset-4"
                >
                  Upload a CSV
                </Link>
                .
              </p>
            )}

          {selectedDataset && (
            <div className="mt-6 grid gap-5 border-t border-white/10 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="flex items-center gap-2 text-xs text-[#819ba2]">
                  <Database size={14} />
                  Valid AIS records
                </p>
                <p className="mt-3 text-xl">
                  {formatNumber(
                    selectedDataset.validation.valid_rows
                  )}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-2 text-xs text-[#819ba2]">
                  <Ship size={14} />
                  Unique vessels
                </p>
                <p className="mt-3 text-xl">
                  {formatNumber(
                    selectedDataset.validation.unique_vessels
                  )}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-2 text-xs text-[#819ba2]">
                  <CheckCircle2 size={14} />
                  Completed saved analyses
                </p>
                <p className="mt-3 text-xl">
                  {completedCount} / 3
                </p>
              </div>

              <div>
                <p className="flex items-center gap-2 text-xs text-[#819ba2]">
                  <Clock3 size={14} />
                  Uploaded
                </p>
                <p className="mt-3 text-xs leading-7 text-[#e9f2f0]">
                  {formatDate(
                    selectedDataset.uploaded_at
                  )}
                </p>
              </div>
            </div>
          )}
        </section>

        <section className="mt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                ANALYTICAL CAPABILITIES
              </p>

              <h2 className="mt-3 text-2xl font-medium tracking-[-0.04em]">
                Available modules
              </h2>
            </div>

            <span className="text-xs text-[#8fa8ad]">
              04 analysis modules
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {modules.map((module) => {
              const Icon = module.icon;

              return (
                <div
                  key={module.number}
                  className="flex min-h-[310px] flex-col border border-white/10 bg-[#0b1920] p-7 transition-colors hover:border-[#a6e5db]/35 sm:p-8"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-12 w-12 items-center justify-center border border-[#a6e5db]/35 text-[#a6e5db]">
                      <Icon
                        size={23}
                        strokeWidth={1.4}
                      />
                    </div>

                    <span className="font-mono text-xs text-[#66868c]">
                      {module.number} / 04
                    </span>
                  </div>

                  <h3 className="mt-7 text-xl font-medium tracking-[-0.03em]">
                    {module.title}
                  </h3>

                  <p className="mt-4 flex-1 text-sm leading-7 text-[#91aab0]">
                    {module.description}
                  </p>

                  {selectedDataset && (
                    <div className="mt-6 flex items-center gap-2 border-t border-white/10 pt-5">
                      {module.status === "Completed" ? (
                        <CheckCircle2
                          size={15}
                          className="text-[#a6e5db]"
                        />
                      ) : (
                        <Activity
                          size={15}
                          className="text-[#8da7ac]"
                        />
                      )}

                      <p className="text-xs text-[#9eb5b7]">
                        {module.detail}
                      </p>
                    </div>
                  )}

                  <Link
                    href={module.href}
                    className="mt-6 inline-flex w-fit items-center gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#a6e5db] transition-colors hover:text-white"
                  >
                    Open module
                    <ArrowRight size={16} />
                  </Link>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-xs leading-7 text-[#829ba2]">
            Dataset selection on this overview is used
            for displaying saved analysis status.
            Each analysis module currently has its own
            dataset selector.
          </p>
        </section>

        <section className="mt-10 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                DATA MANAGEMENT
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Upload another AIS dataset
              </h2>

              <p className="mt-3 max-w-[700px] text-sm leading-7 text-[#91aab0]">
                Open the main Analytics Workspace to
                upload and validate a new CSV before
                using the analysis modules.
              </p>
            </div>

            <Link
              href="/workspace"
              className="inline-flex items-center gap-3 border border-[#a6e5db]/50 px-5 py-3 text-xs font-semibold text-[#a6e5db] transition-colors hover:bg-[#a6e5db]/10"
            >
              Open dataset workspace
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        <div className="mt-12 border-t border-white/10 pt-7">
          <p className="max-w-[900px] text-xs leading-7 text-[#819ba2]">
            NAVA&apos;s workspace analyses use historical
            AIS observations. Anomaly indicators,
            trajectory forecasts and collision-risk
            estimates do not constitute real-time
            navigational guidance or confirmed incidents.
          </p>
        </div>
      </div>
    </main>
  );
}
