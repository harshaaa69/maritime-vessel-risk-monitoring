
"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  LoaderCircle,
  MapPinned,
  RefreshCw,
  ShieldAlert,
  Ship,
} from "lucide-react";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";
import type {
  MapAnomaly,
  MapEncounter,
} from "./RiskMap";

const RiskMap = dynamic(
  () => import("./RiskMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center gap-3 bg-[#071319] text-sm text-[#91adb0] lg:h-[650px]">
        <LoaderCircle
          size={18}
          className="animate-spin"
        />
        Loading maritime map...
      </div>
    ),
  }
);

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

type RiskFilter = "All" | "High" | "Medium" | "Low";

interface AnomalyAnalysis {
  dataset_id: string;
  summary: {
    total_records: number;
    anomaly_records: number;
    vessels_with_anomalies: number;
  };
  top_anomalies: MapAnomaly[];
}

interface CollisionAnalysis {
  dataset_id: string;
  summary: {
    discovered_encounters: number;
    high_risk: number;
    medium_risk: number;
    low_risk: number;
  };
  top_encounters: MapEncounter[];
}

interface AnalysisState {
  datasetId: string;
  anomalies: AnomalyAnalysis | null;
  collisions: CollisionAnalysis | null;
  loading: boolean;
  error: string | null;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

async function getSavedAnalysis<T>(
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
    let message = `Request failed: HTTP ${response.status}`;

    try {
      const body: unknown = await response.json();

      if (
        typeof body === "object" &&
        body !== null &&
        "detail" in body &&
        typeof body.detail === "string"
      ) {
        message = body.detail;
      }
    } catch {
      message = `Request failed: HTTP ${response.status}`;
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export default function WorkspaceRiskMapPage() {
  const {
    selectedDatasetId,
    datasets,
  } = useWorkspaceDataset();

  const [analysis, setAnalysis] = useState<AnalysisState>({
    datasetId: "",
    anomalies: null,
    collisions: null,
    loading: false,
    error: null,
  });

  const [showAnomalies, setShowAnomalies] = useState(true);
  const [showCollisions, setShowCollisions] = useState(true);
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("All");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!selectedDatasetId) {
      return;
    }

    const controller = new AbortController();

    const load = async () => {
      const base = `/workspace/datasets/${selectedDatasetId}`;

      try {
        const [anomalies, collisions] = await Promise.all([
          getSavedAnalysis<AnomalyAnalysis>(
            `${base}/anomalies`,
            controller.signal
          ),
          getSavedAnalysis<CollisionAnalysis>(
            `${base}/collisions`,
            controller.signal
          ),
        ]);

        if (controller.signal.aborted) {
          return;
        }

        setAnalysis({
          datasetId: selectedDatasetId,
          anomalies,
          collisions,
          loading: false,
          error: null,
        });
      } catch (caught) {
        if (controller.signal.aborted) {
          return;
        }

        setAnalysis({
          datasetId: selectedDatasetId,
          anomalies: null,
          collisions: null,
          loading: false,
          error:
            caught instanceof Error
              ? caught.message
              : "Unable to load saved risk analysis.",
        });
      }
    };

    void load();

    return () => {
      controller.abort();
    };
  }, [selectedDatasetId, refreshKey]);

  const selectedDataset = datasets.find(
    (dataset) => dataset.dataset_id === selectedDatasetId
  );

  const currentAnalysis =
    analysis.datasetId === selectedDatasetId
      ? analysis
      : null;

  const anomalies = currentAnalysis?.anomalies ?? null;
  const collisions = currentAnalysis?.collisions ?? null;

  const loading =
    Boolean(selectedDatasetId) &&
    currentAnalysis === null;

  const anomalyPoints = anomalies?.top_anomalies ?? [];
  const encounterPoints = collisions?.top_encounters ?? [];

  const filteredEncounters = encounterPoints.filter(
    (event) =>
      riskFilter === "All" ||
      event.risk_level === riskFilter
  );

  const visibleAnomalyCount = showAnomalies
    ? anomalyPoints.length
    : 0;

  const visibleEncounterCount = showCollisions
    ? filteredEncounters.length
    : 0;

  return (
    <main className="min-h-screen bg-[#071015] px-6 pb-24 pt-14 text-[#e9f2f0] lg:px-12 lg:pt-20">
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
          <span className="h-px w-9 bg-[#a6e5db]" />
          NAVA / MARITIME RISK INTELLIGENCE
        </div>

        <h1 className="text-[clamp(38px,5vw,68px)] font-medium leading-[1.08] tracking-[-0.065em]">
          Maritime risk
          <br />
          <span className="text-[#a6e5db]">
            visualization.
          </span>
        </h1>

        <p className="mt-6 max-w-[850px] text-sm leading-8 text-[#90a9af]">
          Explore detected vessel anomalies and potential
          collision encounters from historical AIS observations.
          Risk classifications and locations are derived from
          the saved analysis results of your selected dataset.
        </p>

        <section className="mt-10 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                ACTIVE DATA SOURCE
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
                <p className="mt-3 text-xs text-[#91aab0]">
                  {formatNumber(
                    selectedDataset.validation?.valid_rows ?? 0
                  )}{" "}
                  validated records
                  {" · "}
                  {formatNumber(
                    selectedDataset.validation?.unique_vessels ?? 0
                  )}{" "}
                  vessels
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
              disabled={!selectedDatasetId || loading}
              className="inline-flex items-center gap-2 border border-white/15 px-5 py-3 text-xs text-[#a6e5db] hover:border-[#a6e5db] disabled:opacity-40"
            >
              <RefreshCw size={15} />
              Refresh analysis
            </button>
          </div>
        </section>

        {!selectedDatasetId ? (
          <section className="mt-8 flex min-h-[300px] flex-col items-center justify-center border border-dashed border-white/15 bg-[#0b1920] px-6 text-center">
            <MapPinned
              size={42}
              strokeWidth={1.3}
              className="text-[#7c9fa3]"
            />

            <h2 className="mt-6 text-xl">
              Select an AIS dataset
            </h2>

            <p className="mt-4 max-w-[440px] text-sm leading-7 text-[#90a9af]">
              Use the Active AIS Dataset selector in the
              workspace navigation bar to load saved
              anomaly and collision locations.
            </p>

            <Link
              href="/workspace"
              className="mt-7 inline-flex items-center gap-2 text-xs text-[#a6e5db]"
            >
              Open workspace
              <ArrowRight size={15} />
            </Link>
          </section>
        ) : loading ? (
          <section className="mt-8 flex min-h-[300px] items-center justify-center gap-3 border border-white/10 bg-[#0b1920] text-sm text-[#90a9af]">
            <LoaderCircle
              size={20}
              className="animate-spin text-[#a6e5db]"
            />
            Loading saved risk analysis...
          </section>
        ) : currentAnalysis?.error ? (
          <section
            role="alert"
            className="mt-8 flex items-start gap-3 border border-[#e5a59c]/35 bg-[#0b1920] p-6 text-sm text-[#e5a59c]"
          >
            <AlertCircle size={19} />
            {currentAnalysis.error}
          </section>
        ) : !anomalies && !collisions ? (
          <section className="mt-8 border border-white/10 bg-[#0b1920] p-8">
            <h2 className="text-xl font-medium">
              No saved risk analysis found
            </h2>

            <p className="mt-4 text-sm leading-7 text-[#90a9af]">
              Run Anomaly Detection or Collision Risk
              Assessment for this dataset first, then
              refresh the risk map.
            </p>

            <div className="mt-6 flex flex-wrap gap-6 text-xs text-[#a6e5db]">
              <Link href="/workspace/anomalies">
                Open anomaly detection
              </Link>
              <Link href="/workspace/collisions">
                Open collision assessment
              </Link>
            </div>
          </section>
        ) : (
          <>
            <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-white/10 bg-[#0b1920] p-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[#91aab0]">
                    Detected anomalies
                  </p>
                  <Activity
                    size={18}
                    className="text-[#eec09b]"
                  />
                </div>

                <p className="mt-5 text-3xl font-medium">
                  {formatNumber(
                    anomalies?.summary.anomaly_records ?? 0
                  )}
                </p>
              </div>

              <div className="border border-white/10 bg-[#0b1920] p-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[#91aab0]">
                    Encounter groups
                  </p>
                  <Ship
                    size={18}
                    className="text-[#a6e5db]"
                  />
                </div>

                <p className="mt-5 text-3xl font-medium">
                  {formatNumber(
                    collisions?.summary.discovered_encounters ?? 0
                  )}
                </p>
              </div>

              <div className="border border-white/10 bg-[#0b1920] p-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[#91aab0]">
                    High risk
                  </p>
                  <ShieldAlert
                    size={18}
                    className="text-[#f1a398]"
                  />
                </div>

                <p className="mt-5 text-3xl font-medium">
                  {formatNumber(
                    collisions?.summary.high_risk ?? 0
                  )}
                </p>
              </div>

              <div className="border border-white/10 bg-[#0b1920] p-6">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-[#91aab0]">
                    Visible events
                  </p>
                  <CheckCircle2
                    size={18}
                    className="text-[#a6e5db]"
                  />
                </div>

                <p className="mt-5 text-3xl font-medium">
                  {formatNumber(
                    visibleAnomalyCount +
                    visibleEncounterCount
                  )}
                </p>
              </div>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-5 sm:p-8">
              <div className="mb-6 flex flex-wrap items-start justify-between gap-5">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                    INTERACTIVE MARITIME MAP
                  </p>

                  <h2 className="mt-3 text-xl font-medium">
                    Observation and encounter locations
                  </h2>
                </div>

                <div className="flex flex-wrap gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setShowAnomalies((value) => !value)
                    }
                    aria-pressed={showAnomalies}
                    className={`border px-4 py-2.5 ${
                      showAnomalies
                        ? "border-[#eec09b] text-[#eec09b]"
                        : "border-white/15 text-[#91aab0]"
                    }`}
                  >
                    Anomalies
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowCollisions((value) => !value)
                    }
                    aria-pressed={showCollisions}
                    className={`border px-4 py-2.5 ${
                      showCollisions
                        ? "border-[#a6e5db] text-[#a6e5db]"
                        : "border-white/15 text-[#91aab0]"
                    }`}
                  >
                    Collisions
                  </button>
                </div>
              </div>

              <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className="mr-2 text-xs text-[#91aab0]">
                  Collision risk:
                </span>

                {(
                  ["All", "High", "Medium", "Low"] as const
                ).map((risk) => (
                  <button
                    key={risk}
                    type="button"
                    onClick={() => setRiskFilter(risk)}
                    aria-pressed={riskFilter === risk}
                    className={`border px-4 py-2 text-xs ${
                      riskFilter === risk
                        ? "border-[#a6e5db] bg-[#a6e5db]/10 text-[#a6e5db]"
                        : "border-white/15 text-[#91aab0]"
                    }`}
                  >
                    {risk}
                  </button>
                ))}
              </div>

              <RiskMap
                anomalies={anomalyPoints}
                encounters={encounterPoints}
                showAnomalies={showAnomalies}
                showCollisions={showCollisions}
                riskFilter={riskFilter}
              />

              <div className="mt-5 flex flex-wrap gap-6 text-xs text-[#90a9af]">
                <span>
                  Anomaly observations shown:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    {visibleAnomalyCount}
                  </strong>
                </span>

                <span>
                  Encounter groups shown:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    {visibleEncounterCount}
                  </strong>
                </span>
              </div>

              <p className="mt-5 text-xs leading-7 text-[#819ba2]">
                The map displays up to 50 saved anomaly
                observations and 50 saved encounter groups.
                Each collision group is represented by the
                two vessel positions and a connecting line.
                These are historical observations, not live
                vessel positions.
              </p>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <h2 className="text-lg font-medium">
                Analysis details
              </h2>

              <div className="mt-5 flex flex-wrap gap-6 text-xs text-[#a6e5db]">
                <Link
                  href="/workspace/anomalies"
                  className="inline-flex items-center gap-2"
                >
                  View anomaly analysis
                  <ArrowRight size={15} />
                </Link>

                <Link
                  href="/workspace/collisions"
                  className="inline-flex items-center gap-2"
                >
                  View collision assessment
                  <ArrowRight size={15} />
                </Link>
              </div>
            </section>
          </>
        )}

        <p className="mt-12 border-t border-white/10 pt-7 text-xs leading-7 text-[#819ba2]">
          NAVA visualizations are based on historical AIS
          observations and analytical screening. Map markers,
          anomaly scores and CPA/TCPA classifications are
          not confirmed collision events or live navigational guidance.
        </p>
      </div>
    </main>
  );
}
