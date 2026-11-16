
"use client";

import Link from "next/link";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";
import {
  type ChangeEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Database,
  FileSearch,
  LoaderCircle,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Ship,
} from "lucide-react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

interface WorkspaceDataset {
  dataset_id: string;
  filename: string;
  uploaded_at: string;
  status: string;
  anomaly_analysis_status?: string;
  validation: {
    total_rows: number;
    valid_rows: number;
    invalid_rows: number;
    unique_vessels: number;
  };
}

interface WorkspaceDatasetList {
  total_datasets: number;
  datasets: WorkspaceDataset[];
}

interface AnomalyRecord {
  vessel_id: number;
  timestamp: string;
  latitude: number;
  longitude: number;
  speed: number | null;
  course_change: number | null;
  absolute_speed_change: number | null;
  distance_from_previous_km: number | null;
  anomaly_score: number;
}

interface AnomalyAnalysis {
  dataset_id: string;
  filename: string;
  analysis_type: string;
  status: string;
  completed_at: string;
  data_source: string;
  model: string;
  model_file: string;
  features_used: string[];
  summary: {
    total_records: number;
    normal_records: number;
    anomaly_records: number;
    vessels_with_anomalies: number;
    anomaly_percentage: number;
  };
  top_anomalies: AnomalyRecord[];
  interpretation: string;
}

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

function formatOptionalNumber(
  value: number | null,
  digits = 2
): string {
  return value === null ? "Unavailable" : value.toFixed(digits);
}

async function readError(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();

    if (
      typeof data === "object" &&
      data !== null &&
      "detail" in data &&
      typeof data.detail === "string"
    ) {
      return data.detail;
    }
  } catch {
    return `Request failed with HTTP ${response.status}.`;
  }

  return `Request failed with HTTP ${response.status}.`;
}

async function requestJson<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      cache: "no-store",
      ...options,
    }
  );

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  return (await response.json()) as T;
}

async function getSavedAnalysis(
  datasetId: string,
  signal?: AbortSignal
): Promise<AnomalyAnalysis | null> {
  const response = await fetch(
    `${API_BASE_URL}/workspace/datasets/${datasetId}/anomalies`,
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

  return (await response.json()) as AnomalyAnalysis;
}

export default function WorkspaceAnomaliesPage() {
  const {
    selectedDatasetId: sharedDatasetId,
    setSelectedDatasetId: setSharedDatasetId,
  } = useWorkspaceDataset();

  const analysisRequestRef = useRef<AbortController | null>(null);

  const [datasets, setDatasets] = useState<WorkspaceDataset[]>([]);
  const [datasetId, setDatasetId] = useState("");
  const [analysis, setAnalysis] = useState<AnomalyAnalysis | null>(null);

  const [datasetsLoading, setDatasetsLoading] = useState(true);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisRunning, setAnalysisRunning] = useState(false);

  const [datasetsError, setDatasetsError] = useState<string | null>(
    null
  );
  const [analysisError, setAnalysisError] = useState<string | null>(
    null
  );
  const [success, setSuccess] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    requestJson<WorkspaceDatasetList>(
      "/workspace/datasets",
      {
        signal: controller.signal,
      }
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setDatasets(result.datasets);
          setDatasetsError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setDatasetsError(
            caught instanceof Error
              ? caught.message
              : "Unable to retrieve uploaded datasets."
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
      analysisRequestRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!datasetId) {
      return;
    }

    const controller = new AbortController();
    analysisRequestRef.current = controller;

    getSavedAnalysis(datasetId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setAnalysis(result);
          setAnalysisError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setAnalysisError(
            caught instanceof Error
              ? caught.message
              : "Unable to retrieve saved anomaly results."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAnalysisLoading(false);
        }
      });

    return () => controller.abort();
  }, [datasetId]);

  useEffect(() => {
    if (datasetId === sharedDatasetId) {
      return;
    }

    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) {
        return;
      }

      analysisRequestRef.current?.abort();
      setDatasetId(sharedDatasetId);
      setAnalysis(null);
      setAnalysisLoading(Boolean(sharedDatasetId));
      setAnalysisError(null);
      setSuccess(null);
      setSearch("");
      setShowAll(false);
    });

    return () => {
      cancelled = true;
    };
  }, [sharedDatasetId, datasetId]);

  const selectDataset = (event: ChangeEvent<HTMLSelectElement>) => {
    const selectedId = event.target.value;

    analysisRequestRef.current?.abort();

    setDatasetId(selectedId);
    setSharedDatasetId(selectedId);
    setAnalysis(null);
    setAnalysisLoading(Boolean(selectedId));
    setAnalysisError(null);
    setSuccess(null);
    setSearch("");
    setShowAll(false);
  };

  const refreshDatasets = async () => {
    setDatasetsLoading(true);
    setDatasetsError(null);

    try {
      const result = await requestJson<WorkspaceDatasetList>(
        "/workspace/datasets"
      );

      setDatasets(result.datasets);
    } catch (caught) {
      setDatasetsError(
        caught instanceof Error
          ? caught.message
          : "Unable to refresh the dataset library."
      );
    } finally {
      setDatasetsLoading(false);
    }
  };

  const runAnomalyDetection = async () => {
    if (!datasetId || analysisRunning || analysisLoading) {
      return;
    }

    analysisRequestRef.current?.abort();

    const currentDatasetId = datasetId;

    setAnalysisRunning(true);
    setAnalysisError(null);
    setSuccess(null);

    try {
      const result = await requestJson<AnomalyAnalysis>(
        `/workspace/datasets/${currentDatasetId}/anomalies/analyze`,
        {
          method: "POST",
        }
      );

      setAnalysis(result);
      setShowAll(false);
      setSuccess("Anomaly detection completed successfully.");

      setDatasets((previous) =>
        previous.map((dataset) =>
          dataset.dataset_id === currentDatasetId
            ? {
                ...dataset,
                anomaly_analysis_status: "completed",
              }
            : dataset
        )
      );
    } catch (caught) {
      setAnalysisError(
        caught instanceof Error
          ? caught.message
          : "Unable to complete anomaly detection."
      );
    } finally {
      setAnalysisRunning(false);
    }
  };

  const selectedDataset = datasets.find(
    (dataset) => dataset.dataset_id === datasetId
  );

  const activeAnalysis =
    analysis?.dataset_id === datasetId ? analysis : null;

  const filteredAnomalies = activeAnalysis
    ? activeAnalysis.top_anomalies.filter((record) =>
        String(record.vessel_id).includes(search.trim())
      )
    : [];

  const visibleAnomalies = showAll
    ? filteredAnomalies
    : filteredAnomalies.slice(0, 10);

  const anomalyPercentage = activeAnalysis
    ? activeAnalysis.summary.anomaly_percentage
    : 0;

  const normalPercentage = Math.max(
    0,
    100 - anomalyPercentage
  );

  return (
    <main className="min-h-screen bg-[#071015] text-[#e9f2f0]">
      <header className="border-b border-white/10 bg-[#08151b]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-5 px-6 py-6 lg:px-12">
          <Link
            href="/"
            className="flex items-center gap-3"
          >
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
            NAVA / ANALYTICS WORKSPACE / ANOMALIES
          </div>

          <h1 className="text-[clamp(38px,5vw,70px)] font-medium leading-[1.08] tracking-[-0.065em]">
            Vessel anomaly
            <br />
            <span className="text-[#a6e5db]">
              intelligence.
            </span>
          </h1>

          <p className="mt-6 max-w-[750px] text-sm leading-8 text-[#90a9af]">
            Analyse uploaded AIS observations using NAVA&apos;s trained
            Isolation Forest model. Identify unusual movement patterns,
            examine anomaly scores and review affected vessels.
          </p>
        </div>

        <section className="border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                01 / DATA SOURCE
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Select an uploaded dataset
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void refreshDatasets()}
              disabled={datasetsLoading || analysisRunning}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-xs text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={datasetsLoading ? "animate-spin" : ""}
              />
              Refresh datasets
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <div>
              <label
                htmlFor="anomaly-dataset"
                className="mb-3 block text-xs text-[#91aab0]"
              >
                Workspace dataset
              </label>

              <select
                id="anomaly-dataset"
                value={datasetId}
                onChange={selectDataset}
                disabled={datasetsLoading || analysisRunning}
                className="w-full border border-[#55747b]/60 bg-[#071319] px-4 py-4 text-sm text-[#e9f2f0] outline-none focus:border-[#a6e5db] disabled:opacity-50"
              >
                <option value="">
                  Choose a dataset
                </option>

                {datasets.map((dataset) => (
                  <option
                    key={dataset.dataset_id}
                    value={dataset.dataset_id}
                  >
                    {dataset.filename} (
                    {formatNumber(dataset.validation.unique_vessels)} vessels)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void runAnomalyDetection()}
              disabled={
                !datasetId ||
                analysisLoading ||
                analysisRunning ||
                datasetsLoading
              }
              className="inline-flex min-h-[53px] items-center justify-center gap-3 bg-[#a6e5db] px-7 text-sm font-semibold text-[#071015] transition-colors hover:bg-[#c1f1e9] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {analysisRunning ? (
                <>
                  <LoaderCircle size={17} className="animate-spin" />
                  Analysing dataset...
                </>
              ) : (
                <>
                  <Play size={17} />
                  {activeAnalysis
                    ? "Run detection again"
                    : "Run anomaly detection"}
                </>
              )}
            </button>
          </div>

          {datasetsError && (
            <p
              role="alert"
              className="mt-5 flex items-center gap-2 text-sm text-[#e5a59c]"
            >
              <AlertCircle size={16} />
              {datasetsError}
            </p>
          )}

          {!datasetsLoading &&
            datasets.length === 0 &&
            !datasetsError && (
              <p className="mt-5 text-sm text-[#90a9af]">
                No uploaded datasets found.{" "}
                <Link
                  href="/workspace"
                  className="text-[#a6e5db] underline underline-offset-4"
                >
                  Upload an AIS CSV
                </Link>
                .
              </p>
            )}

          {selectedDataset && (
            <div className="mt-6 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/10 pt-5 text-xs text-[#91aab0]">
              <span className="flex items-center gap-2">
                <Database size={14} className="text-[#a6e5db]" />
                {formatNumber(selectedDataset.validation.valid_rows)}{" "}
                validated records
              </span>

              <span className="flex items-center gap-2">
                <Ship size={14} className="text-[#a6e5db]" />
                {formatNumber(selectedDataset.validation.unique_vessels)}{" "}
                vessels
              </span>

              <span className="flex items-center gap-2">
                <Clock3 size={14} className="text-[#a6e5db]" />
                Uploaded {formatDate(selectedDataset.uploaded_at)}
              </span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mt-6 flex items-start gap-3 border border-[#a6e5db]/30 bg-[#a6e5db]/5 p-4 text-sm text-[#a6e5db]"
            >
              <CheckCircle2 size={18} className="shrink-0" />
              {success}
            </div>
          )}

          {analysisError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 border border-[#e5a59c]/30 bg-[#e5a59c]/5 p-4 text-sm text-[#e5a59c]"
            >
              <AlertCircle size={18} className="shrink-0" />
              {analysisError}
            </div>
          )}
        </section>

        {!datasetId ? (
          <section className="mt-7 flex min-h-[280px] flex-col items-center justify-center border border-dashed border-white/10 bg-[#0b1920] px-6 text-center">
            <FileSearch
              size={43}
              strokeWidth={1.2}
              className="text-[#74969c]"
            />

            <h2 className="mt-6 text-lg font-medium">
              Select a dataset to begin
            </h2>

            <p className="mt-3 max-w-[420px] text-sm leading-7 text-[#8fa8ad]">
              Previously saved anomaly results will load automatically.
              You can also run detection again using the existing
              trained model.
            </p>
          </section>
        ) : analysisLoading || analysisRunning ? (
          <section className="mt-7 flex min-h-[280px] items-center justify-center gap-4 border border-white/10 bg-[#0b1920] px-6 text-sm text-[#a4b9bc]">
            <LoaderCircle
              size={21}
              className="animate-spin text-[#a6e5db]"
            />

            {analysisRunning
              ? "Scoring AIS observations with Isolation Forest..."
              : "Retrieving saved anomaly results..."}
          </section>
        ) : activeAnalysis ? (
          <>
            <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                {
                  label: "Scored records",
                  value: formatNumber(
                    activeAnalysis.summary.total_records
                  ),
                  icon: Database,
                },
                {
                  label: "Anomalous records",
                  value: formatNumber(
                    activeAnalysis.summary.anomaly_records
                  ),
                  icon: ShieldAlert,
                },
                {
                  label: "Affected vessels",
                  value: formatNumber(
                    activeAnalysis.summary.vessels_with_anomalies
                  ),
                  icon: Ship,
                },
                {
                  label: "Anomaly rate",
                  value: `${activeAnalysis.summary.anomaly_percentage.toFixed(2)}%`,
                  icon: Activity,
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

                      <Icon
                        size={18}
                        className="shrink-0 text-[#a6e5db]"
                      />
                    </div>

                    <p className="mt-5 text-3xl font-medium tracking-[-0.05em] text-[#e9f2f0]">
                      {metric.value}
                    </p>
                  </div>
                );
              })}
            </div>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                    02 / CLASSIFICATION SUMMARY
                  </p>

                  <h2 className="mt-3 text-xl font-medium">
                    Observation classification
                  </h2>
                </div>

                <span className="inline-flex items-center gap-2 border border-[#a6e5db]/25 px-3 py-2 text-xs text-[#a6e5db]">
                  <CheckCircle2 size={15} />
                  Analysis completed
                </span>
              </div>

              <div className="mt-8 flex h-3 w-full overflow-hidden bg-[#a6e5db]/15">
                <div
                  className="h-full bg-[#a6e5db]"
                  style={{
                    width: `${normalPercentage}%`,
                  }}
                />
                <div
                  className="h-full bg-[#dca295]"
                  style={{
                    width: `${anomalyPercentage}%`,
                  }}
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-8 text-xs text-[#a6babb]">
                <span className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 bg-[#a6e5db]" />
                  Normal:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    {formatNumber(
                      activeAnalysis.summary.normal_records
                    )}
                  </strong>
                </span>

                <span className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 bg-[#dca295]" />
                  Anomalous:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    {formatNumber(
                      activeAnalysis.summary.anomaly_records
                    )}
                  </strong>
                </span>
              </div>

              <div className="mt-8 grid gap-5 border-t border-white/10 pt-6 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[#849da3]">
                    Detection model
                  </p>
                  <p className="mt-2 text-sm text-[#e9f2f0]">
                    {activeAnalysis.model}
                  </p>
                </div>

                <div>
                  <p className="text-[#849da3]">
                    Last completed
                  </p>
                  <p className="mt-2 text-sm text-[#e9f2f0]">
                    {formatDate(activeAnalysis.completed_at)}
                  </p>
                </div>
              </div>

              <p className="mt-7 text-xs leading-7 text-[#8ea8ad]">
                {activeAnalysis.interpretation}
              </p>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                    03 / ANOMALY INSPECTION
                  </p>

                  <h2 className="mt-3 text-xl font-medium">
                    Highest-scoring anomalies
                  </h2>

                  <p className="mt-3 max-w-[750px] text-xs leading-7 text-[#90a9af]">
                    Up to 50 detected anomalies are returned by the
                    analysis API, ordered by anomaly score. Higher
                    scores represent more unusual observations.
                  </p>
                </div>

                <div className="relative w-full sm:w-[250px]">
                  <Search
                    size={15}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[#86a1a7]"
                  />

                  <input
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setShowAll(false);
                    }}
                    placeholder="Search vessel ID..."
                    aria-label="Search anomaly vessel IDs"
                    className="w-full border border-white/15 bg-[#071319] py-3 pl-11 pr-4 text-xs outline-none placeholder:text-[#718d94] focus:border-[#a6e5db]"
                  />
                </div>
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-[#8ca7ad]">
                      <th className="px-3 py-4 font-medium">
                        Vessel ID
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Timestamp
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Speed (kn)
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Course change
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Distance (km)
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Anomaly score
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {visibleAnomalies.map((record, index) => (
                      <tr
                        key={`${record.vessel_id}-${record.timestamp}-${index}`}
                        className="border-b border-white/10 text-[#d5e6e3]"
                      >
                        <td className="px-3 py-4 font-medium text-[#a6e5db]">
                          {record.vessel_id}
                        </td>

                        <td className="px-3 py-4">
                          {formatDate(record.timestamp)}
                        </td>

                        <td className="px-3 py-4">
                          {formatOptionalNumber(record.speed)}
                        </td>

                        <td className="px-3 py-4">
                          {formatOptionalNumber(
                            record.course_change
                          )}°
                        </td>

                        <td className="px-3 py-4">
                          {formatOptionalNumber(
                            record.distance_from_previous_km,
                            3
                          )}
                        </td>

                        <td className="px-3 py-4 font-medium text-[#dca295]">
                          {record.anomaly_score.toFixed(6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {visibleAnomalies.length === 0 && (
                <p className="border-b border-white/10 py-8 text-center text-sm text-[#90a9af]">
                  No matching anomalies found.
                </p>
              )}

              {filteredAnomalies.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAll((previous) => !previous)}
                  className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#a6e5db] hover:text-white"
                >
                  <ChevronDown
                    size={16}
                    className={showAll ? "rotate-180" : ""}
                  />

                  {showAll
                    ? "Show fewer anomalies"
                    : `View all ${filteredAnomalies.length} returned anomalies`}
                </button>
              )}

              <p className="mt-6 text-xs leading-7 text-[#829ba2]">
                Displaying {visibleAnomalies.length} of{" "}
                {formatNumber(
                  activeAnalysis.summary.anomaly_records
                )} detected anomalous records. Search applies to
                the returned top 50 observations only.
              </p>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                04 / MODEL INFORMATION
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Features used for detection
              </h2>

              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {activeAnalysis.features_used.map((feature) => (
                  <div
                    key={feature}
                    className="flex items-center gap-3 border border-white/10 bg-[#071319] px-4 py-4"
                  >
                    <CheckCircle2
                      size={15}
                      className="shrink-0 text-[#a6e5db]"
                    />

                    <span className="break-all font-mono text-xs text-[#bfd2d0]">
                      {feature}
                    </span>
                  </div>
                ))}
              </div>

              <p className="mt-6 text-xs leading-7 text-[#8ea8ad]">
                The workspace uses the existing trained Isolation
                Forest model. Uploaded data is scored using the same
                feature order as model training. Detection does not
                retrain or overwrite the original model.
              </p>
            </section>
          </>
        ) : !analysisError ? (
          <section className="mt-7 flex min-h-[250px] flex-col items-center justify-center border border-white/10 bg-[#0b1920] px-6 text-center">
            <ShieldAlert
              size={39}
              strokeWidth={1.2}
              className="text-[#74969c]"
            />

            <h2 className="mt-6 text-lg font-medium">
              No anomaly analysis available
            </h2>

            <p className="mt-3 max-w-[420px] text-sm leading-7 text-[#8fa8ad]">
              Select Run anomaly detection to score the uploaded
              observations using the existing trained model.
            </p>
          </section>
        ) : null}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-5 border-t border-white/10 pt-7">
          <p className="max-w-[800px] text-xs leading-7 text-[#829ba2]">
            NAVA uses historical AIS records for anomaly analysis.
            Detection results are analytical indicators, not verified
            evidence of unsafe navigation or real-time maritime risk.
            Results remain associated with the selected uploaded dataset.
          </p>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#a6e5db]"
          >
            Return to workspace
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </main>
  );
}
