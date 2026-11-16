
"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Database,
  LoaderCircle,
  Play,
  RefreshCw,
  Route,
  ShieldAlert,
  Ship,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

type ModuleName = "behavior" | "trajectory" | "anomalies" | "collisions";
type AnalysisData = Record<string, unknown>;

interface Dataset {
  dataset_id: string;
  filename: string;
  status: string;
  validation: {
    valid_rows: number;
    unique_vessels: number;
  };
}

interface DatasetList {
  datasets: Dataset[];
  total_datasets: number;
}

interface Vessel {
  vessel_id: number;
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  timestamp: string;
}

interface VesselList {
  total_vessels: number;
  vessels: Vessel[];
}

interface Prediction {
  vessel_id: number;
  method: string;
  reference_timestamp: string;
  speed_knots: number;
  course_degrees: number;
  predictions: {
    minutes_ahead: number;
    timestamp: string;
    latitude: number;
    longitude: number;
  }[];
}

const modules = [
  {
    id: "behavior" as const,
    number: "01",
    title: "Vessel Behaviour",
    description: "Movement deviations and prolonged stops",
    href: "/workspace",
    icon: Activity,
  },
  {
    id: "trajectory" as const,
    number: "02",
    title: "Trajectory Prediction",
    description: "Historical vessel tracks and future positions",
    href: "/workspace/trajectory",
    icon: Route,
  },
  {
    id: "anomalies" as const,
    number: "03",
    title: "Anomaly Detection",
    description: "Isolation Forest movement anomaly scoring",
    href: "/workspace/anomalies",
    icon: ShieldAlert,
  },
  {
    id: "collisions" as const,
    number: "04",
    title: "Collision Assessment",
    description: "Encounter screening and CPA/TCPA risk",
    href: "/workspace/collisions",
    icon: Compass,
  },
];

const endpoints: Record<
  Exclude<ModuleName, "trajectory">,
  { read: string; run: string }
> = {
  behavior: {
    read: "/analysis",
    run: "/analyze",
  },
  anomalies: {
    read: "/anomalies",
    run: "/anomalies/analyze",
  },
  collisions: {
    read: "/collisions",
    run: "/collisions/analyze",
  },
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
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
      body &&
      typeof body === "object" &&
      "detail" in body &&
      typeof body.detail === "string"
    ) {
      return body.detail;
    }
  } catch {
    return `Request failed: HTTP ${response.status}`;
  }

  return `Request failed: HTTP ${response.status}`;
}

async function fetchData<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    cache: "no-store",
    ...options,
  });

  if (!response.ok) {
    throw new Error(await getError(response));
  }

  return (await response.json()) as T;
}

async function fetchSaved(
  endpoint: string,
  signal: AbortSignal
): Promise<AnalysisData | null> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    cache: "no-store",
    signal,
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await getError(response));
  }

  return (await response.json()) as AnalysisData;
}

function isObject(value: unknown): value is AnalysisData {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getSummary(data: AnalysisData | null): [string, string][] {
  if (!data) {
    return [];
  }

  const source = isObject(data.summary) ? data.summary : data;

  return Object.entries(source)
    .filter(
      ([key, value]) =>
        typeof value === "number" &&
        !key.toLowerCase().includes("id")
    )
    .slice(0, 8)
    .map(([key, value]) => [
      key.replaceAll("_", " "),
      formatNumber(value as number),
    ]);
}

export default function WorkspaceModulesPage() {
  const selectionRef = useRef(0);

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [activeModule, setActiveModule] =
    useState<ModuleName>("behavior");

  const [behavior, setBehavior] = useState<AnalysisData | null>(null);
  const [anomalies, setAnomalies] = useState<AnalysisData | null>(null);
  const [collisions, setCollisions] = useState<AnalysisData | null>(null);

  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [vesselId, setVesselId] = useState("");
  const [prediction, setPrediction] = useState<Prediction | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingResults, setLoadingResults] = useState(false);
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moduleError, setModuleError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchData<DatasetList>("/workspace/datasets", {
      signal: controller.signal,
    })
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
              : "Unable to load datasets."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
      selectionRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      return;
    }

    const controller = new AbortController();
    const currentSelection = ++selectionRef.current;
    const base = `/workspace/datasets/${selectedId}`;

    const load = async () => {
      const results = await Promise.allSettled([
        fetchSaved(`${base}/analysis`, controller.signal),
        fetchSaved(`${base}/anomalies`, controller.signal),
        fetchSaved(`${base}/collisions`, controller.signal),
        fetchData<VesselList>(`${base}/vessels?limit=1000`, {
          signal: controller.signal,
        }),
      ]);

      if (
        controller.signal.aborted ||
        currentSelection !== selectionRef.current
      ) {
        return;
      }

      if (results[0].status === "fulfilled") {
        setBehavior(results[0].value);
      }

      if (results[1].status === "fulfilled") {
        setAnomalies(results[1].value);
      }

      if (results[2].status === "fulfilled") {
        setCollisions(results[2].value);
      }

      if (results[3].status === "fulfilled") {
        setVessels(results[3].value.vessels);
      }

      const failures = results
        .filter(
          (result): result is PromiseRejectedResult =>
            result.status === "rejected"
        )
        .map((result) =>
          result.reason instanceof Error
            ? result.reason.message
            : "Unable to load one analysis."
        );

      if (failures.length > 0) {
        setModuleError(failures.join(" | "));
      }

      setLoadingResults(false);
    };

    void load();

    return () => controller.abort();
  }, [selectedId]);

  const changeDataset = (datasetId: string) => {
    selectionRef.current += 1;

    setSelectedId(datasetId);
    setBehavior(null);
    setAnomalies(null);
    setCollisions(null);
    setVessels([]);
    setVesselId("");
    setPrediction(null);
    setModuleError(null);
    setLoadingResults(Boolean(datasetId));
    setRunning(null);
  };

  const refresh = async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchData<DatasetList>(
        "/workspace/datasets"
      );

      setDatasets(result.datasets);

      if (
        selectedId &&
        !result.datasets.some(
          (item) => item.dataset_id === selectedId
        )
      ) {
        changeDataset("");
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

  const runAnalysis = async (
    module: Exclude<ModuleName, "trajectory">
  ) => {
    if (!selectedId || running || loadingResults) {
      return;
    }

    const currentSelection = selectionRef.current;
    const currentDatasetId = selectedId;

    setRunning(module);
    setModuleError(null);

    try {
      const result = await fetchData<AnalysisData>(
        `/workspace/datasets/${currentDatasetId}${endpoints[module].run}`,
        { method: "POST" }
      );

      if (currentSelection !== selectionRef.current) {
        return;
      }

      if (module === "behavior") {
        setBehavior(result);
      } else if (module === "anomalies") {
        setAnomalies(result);
      } else {
        setCollisions(result);
      }
    } catch (caught) {
      if (currentSelection === selectionRef.current) {
        setModuleError(
          caught instanceof Error
            ? caught.message
            : "Analysis failed."
        );
      }
    } finally {
      if (currentSelection === selectionRef.current) {
        setRunning(null);
      }
    }
  };

  const generatePrediction = async () => {
    if (!selectedId || !vesselId || running) {
      return;
    }

    const currentSelection = selectionRef.current;
    const currentDatasetId = selectedId;

    setRunning("trajectory");
    setModuleError(null);
    setPrediction(null);

    try {
      const result = await fetchData<Prediction>(
        `/workspace/datasets/${currentDatasetId}/vessels/${vesselId}/prediction?horizon_minutes=15&step_minutes=5`
      );

      if (currentSelection === selectionRef.current) {
        setPrediction(result);
      }
    } catch (caught) {
      if (currentSelection === selectionRef.current) {
        setModuleError(
          caught instanceof Error
            ? caught.message
            : "Prediction failed."
        );
      }
    } finally {
      if (currentSelection === selectionRef.current) {
        setRunning(null);
      }
    }
  };

  const selectedDataset = datasets.find(
    (dataset) => dataset.dataset_id === selectedId
  );

  const currentData =
    activeModule === "behavior"
      ? behavior
      : activeModule === "anomalies"
        ? anomalies
        : activeModule === "collisions"
          ? collisions
          : null;

  const selectedModule = modules.find(
    (module) => module.id === activeModule
  )!;

  const summaryItems = getSummary(currentData);

  return (
    <main className="min-h-screen bg-[#071015] px-6 pb-24 pt-14 text-[#e9f2f0] lg:px-12 lg:pt-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
          <span className="h-px w-9 bg-[#a6e5db]" />
          NAVA / ANALYTICS WORKSPACE
        </div>

        <h1 className="text-[clamp(38px,5vw,68px)] font-medium leading-[1.08] tracking-[-0.065em]">
          Maritime analytics
          <br />
          <span className="text-[#a6e5db]">
            control centre.
          </span>
        </h1>

        <p className="mt-6 max-w-[780px] text-sm leading-8 text-[#90a9af]">
          Select one uploaded AIS dataset and work across all four
          analysis modules. Saved results are loaded automatically,
          and each analysis can be run independently.
        </p>

        <section className="mt-10 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                DATA SOURCE
              </p>
              <h2 className="mt-3 text-xl font-medium">
                Workspace dataset
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading || Boolean(running)}
              className="flex items-center gap-2 border border-white/15 px-4 py-3 text-xs text-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          <select
            value={selectedId}
            onChange={(event) => changeDataset(event.target.value)}
            disabled={loading || Boolean(running)}
            aria-label="Select AIS dataset"
            className="w-full border border-[#55747b]/60 bg-[#071319] px-4 py-4 text-sm outline-none focus:border-[#a6e5db] disabled:opacity-50"
          >
            <option value="">Choose an uploaded dataset</option>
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

          {selectedDataset && (
            <div className="mt-5 flex flex-wrap gap-7 text-xs text-[#91aab0]">
              <span className="flex items-center gap-2">
                <Database size={15} className="text-[#a6e5db]" />
                {formatNumber(selectedDataset.validation.valid_rows)} valid rows
              </span>
              <span className="flex items-center gap-2">
                <Ship size={15} className="text-[#a6e5db]" />
                {formatNumber(selectedDataset.validation.unique_vessels)} vessels
              </span>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm text-[#e5a59c]">
              {error}
            </p>
          )}
        </section>

        <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {modules.map((module) => {
            const Icon = module.icon;
            const completed =
              module.id === "behavior"
                ? behavior !== null
                : module.id === "anomalies"
                  ? anomalies !== null
                  : module.id === "collisions"
                    ? collisions !== null
                    : prediction !== null;

            return (
              <button
                key={module.id}
                type="button"
                onClick={() => {
                  setActiveModule(module.id);
                  setModuleError(null);
                }}
                className={`min-h-[180px] border p-6 text-left transition-colors ${
                  activeModule === module.id
                    ? "border-[#a6e5db] bg-[#10252b]"
                    : "border-white/10 bg-[#0b1920] hover:border-[#a6e5db]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <Icon size={23} className="text-[#a6e5db]" />
                  <span className="text-xs text-[#708d94]">
                    {module.number} / 04
                  </span>
                </div>

                <h3 className="mt-6 text-base font-medium">
                  {module.title}
                </h3>

                <p className="mt-3 text-xs leading-6 text-[#90a9af]">
                  {module.description}
                </p>

                {selectedId && (
                  <p className="mt-4 flex items-center gap-2 text-xs text-[#a6e5db]">
                    {completed ? (
                      <CheckCircle2 size={14} />
                    ) : (
                      <Activity size={14} />
                    )}
                    {completed ? "Results available" : "Ready to analyse"}
                  </p>
                )}
              </button>
            );
          })}
        </section>

        <section className="mt-8 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                SELECTED MODULE
              </p>

              <h2 className="mt-3 text-2xl font-medium">
                {selectedModule.title}
              </h2>

              <p className="mt-3 text-sm text-[#90a9af]">
                {selectedModule.description}
              </p>
            </div>

            <Link
              href={selectedModule.href}
              className="inline-flex items-center gap-2 border border-[#a6e5db]/35 px-4 py-3 text-xs text-[#a6e5db] hover:border-[#a6e5db]"
            >
              Open detailed screen
              <ArrowRight size={15} />
            </Link>
          </div>

          {moduleError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 border border-[#e5a59c]/30 p-4 text-sm text-[#e5a59c]"
            >
              <AlertCircle size={17} className="shrink-0" />
              {moduleError}
            </div>
          )}

          {!selectedId ? (
            <div className="mt-8 border border-dashed border-white/10 p-12 text-center text-sm text-[#90a9af]">
              Select an uploaded dataset to use this module.
            </div>
          ) : loadingResults ? (
            <div className="mt-8 flex items-center justify-center gap-3 py-14 text-sm text-[#90a9af]">
              <LoaderCircle size={19} className="animate-spin" />
              Loading dataset results...
            </div>
          ) : activeModule === "trajectory" ? (
            <div className="mt-8">
              <label
                htmlFor="module-vessel"
                className="mb-3 block text-xs text-[#90a9af]"
              >
                Select a vessel
              </label>

              <div className="flex flex-col gap-4 sm:flex-row">
                <select
                  id="module-vessel"
                  value={vesselId}
                  onChange={(event) => {
                    setVesselId(event.target.value);
                    setPrediction(null);
                  }}
                  className="min-h-[50px] flex-1 border border-white/15 bg-[#071319] px-4 text-sm outline-none focus:border-[#a6e5db]"
                >
                  <option value="">Choose vessel ID</option>
                  {vessels.map((vessel) => (
                    <option
                      key={vessel.vessel_id}
                      value={vessel.vessel_id}
                    >
                      Vessel {vessel.vessel_id}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => void generatePrediction()}
                  disabled={!vesselId || Boolean(running)}
                  className="flex min-h-[50px] items-center justify-center gap-2 bg-[#a6e5db] px-6 text-sm font-semibold text-[#071015] disabled:opacity-40"
                >
                  {running === "trajectory" ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Play size={16} />
                  )}
                  Generate forecast
                </button>
              </div>

              {prediction && (
                <div className="mt-8">
                  <p className="text-xs text-[#90a9af]">
                    Vessel {prediction.vessel_id} ·{" "}
                    {prediction.speed_knots.toFixed(2)} knots ·{" "}
                    {prediction.course_degrees.toFixed(2)}° course
                  </p>

                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/15 text-[#8ca7ad]">
                          <th className="px-3 py-4 font-medium">Forecast</th>
                          <th className="px-3 py-4 font-medium">Timestamp</th>
                          <th className="px-3 py-4 font-medium">Latitude</th>
                          <th className="px-3 py-4 font-medium">Longitude</th>
                        </tr>
                      </thead>

                      <tbody>
                        {prediction.predictions.map((point) => (
                          <tr
                            key={point.minutes_ahead}
                            className="border-b border-white/10"
                          >
                            <td className="px-3 py-4 text-[#a6e5db]">
                              +{point.minutes_ahead} min
                            </td>
                            <td className="px-3 py-4">
                              {formatDate(point.timestamp)}
                            </td>
                            <td className="px-3 py-4">
                              {point.latitude.toFixed(6)}
                            </td>
                            <td className="px-3 py-4">
                              {point.longitude.toFixed(6)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <p className="mt-6 text-xs leading-7 text-[#819ba2]">
                Open the detailed trajectory screen for the
                interactive historical and predicted route map.
              </p>
            </div>
          ) : (
            <div className="mt-8">
              <button
                type="button"
                onClick={() =>
                  void runAnalysis(
                    activeModule as Exclude<
                      ModuleName,
                      "trajectory"
                    >
                  )
                }
                disabled={Boolean(running)}
                className="inline-flex min-h-[50px] items-center justify-center gap-3 bg-[#a6e5db] px-7 text-sm font-semibold text-[#071015] disabled:opacity-40"
              >
                {running === activeModule ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Play size={17} />
                )}
                {currentData ? "Run analysis again" : "Run analysis"}
              </button>

              {currentData ? (
                <>
                  <div className="mt-8 flex items-center gap-3 text-xs text-[#a6e5db]">
                    <CheckCircle2 size={17} />
                    Saved analysis results available
                  </div>

                  {summaryItems.length > 0 ? (
                    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {summaryItems.map(([label, value]) => (
                        <div
                          key={label}
                          className="border border-white/10 bg-[#071319] p-5"
                        >
                          <p className="text-xs capitalize text-[#8fa8ae]">
                            {label}
                          </p>
                          <p className="mt-3 text-2xl font-medium">
                            {value}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-6 text-sm text-[#90a9af]">
                      Analysis completed. Open the detailed
                      screen to inspect its saved results.
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-6 text-sm leading-7 text-[#90a9af]">
                  No saved results are available for this dataset
                  and module yet.
                </p>
              )}
            </div>
          )}
        </section>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-5 border-t border-white/10 pt-7">
          <p className="max-w-[820px] text-xs leading-7 text-[#819ba2]">
            All results use historical uploaded AIS observations.
            Trajectory forecasts and collision-risk estimates
            are not live navigation instructions. Bounded
            collision screening may miss encounters in dense traffic.
          </p>

          <Link
            href="/workspace"
            className="inline-flex items-center gap-2 text-xs text-[#a6e5db]"
          >
            Upload or manage datasets
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </main>
  );
}
