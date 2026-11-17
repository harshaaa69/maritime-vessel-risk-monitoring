
"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Printer,
  RefreshCw,
  Ship,
} from "lucide-react";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

interface StopEvent {
  vessel_id: number;
  start_time: string;
  end_time: string;
  observed_duration_minutes: number;
  observation_count: number;
  maximum_speed_knots: number;
  cumulative_movement_km: number;
}

interface DeviationEvent {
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
    input_records: number;
    valid_records: number;
    unique_vessels: number;
    prolonged_stop_events: number;
    movement_deviation_events: number;
  };
  stop_events: StopEvent[];
  deviation_events: DeviationEvent[];
}

interface AnomalyEvent {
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
  completed_at: string;
  model: string;
  features_used: string[];
  summary: {
    total_records: number;
    normal_records: number;
    anomaly_records: number;
    vessels_with_anomalies: number;
    anomaly_percentage: number;
  };
  top_anomalies: AnomalyEvent[];
}

interface CollisionEvent {
  vessel_id1: number;
  vessel_id2: number;
  event_time: string;
  time_gap_seconds: number;
  current_distance_nm: number;
  dcpa_nm: number;
  tcpa_minutes: number;
  motion_status: string;
  relative_speed_mps: number;
  risk_level: string;
  risk_score: number;
  reason: string;
}

interface CollisionAnalysis {
  dataset_id: string;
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
  top_encounters: CollisionEvent[];
}

interface ReportData {
  datasetId: string;
  refreshKey: number;
  behaviour: BehaviourAnalysis | null;
  anomalies: AnomalyAnalysis | null;
  collisions: CollisionAnalysis | null;
  errors: string[];
}

type CsvValue = string | number | boolean | null | undefined;

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

function formatDate(value?: string | null): string {
  if (!value) {
    return "Unavailable";
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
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
    }).format(parsed) + " UTC"
  );
}

async function readError(response: Response): Promise<string> {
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
    return `Request failed: HTTP ${response.status}`;
  }

  return `Request failed: HTTP ${response.status}`;
}

async function fetchSaved<T>(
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

function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);

  if (
    typeof value === "string" &&
    /^[\s]*[=+\-@]/.test(text)
  ) {
    text = "'" + text;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

function buildCsv(
  columns: string[],
  rows: CsvValue[][]
): string {
  return [
    columns.map(csvCell).join(","),
    ...rows.map((row) =>
      row.map(csvCell).join(",")
    ),
  ].join("\r\n");
}

function downloadBlob(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], {
    type: mimeType,
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function safeFilename(value: string): string {
  return (
    value
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 80) || "nava_dataset"
  );
}

function exportBehaviourCsv(
  data: BehaviourAnalysis,
  filename: string
): void {
  const rows: CsvValue[][] = [
    ...data.deviation_events.map(
      (event): CsvValue[] => [
        "Movement deviation",
        event.vessel_id,
        event.timestamp,
        "",
        event.latitude,
        event.longitude,
        "",
        "",
        event.bearing_change_degrees,
        event.cross_track_distance_km,
        "",
        "",
        "",
      ]
    ),
    ...data.stop_events.map(
      (event): CsvValue[] => [
        "Prolonged stop",
        event.vessel_id,
        event.start_time,
        event.end_time,
        "",
        "",
        event.observed_duration_minutes,
        event.observation_count,
        "",
        "",
        event.maximum_speed_knots,
        event.cumulative_movement_km,
        "",
      ]
    ),
  ];

  const content = buildCsv(
    [
      "event_type",
      "vessel_id",
      "start_or_observation_time",
      "end_time",
      "latitude",
      "longitude",
      "duration_minutes",
      "observation_count",
      "bearing_change_degrees",
      "cross_track_distance_km",
      "maximum_speed_knots",
      "cumulative_movement_km",
      "notes",
    ],
    rows
  );

  downloadBlob(
    `${filename}_behaviour.csv`,
    "\uFEFF" + content,
    "text/csv;charset=utf-8"
  );
}

function exportAnomaliesCsv(
  data: AnomalyAnalysis,
  filename: string
): void {
  const content = buildCsv(
    [
      "vessel_id",
      "timestamp",
      "latitude",
      "longitude",
      "speed_knots",
      "course_change_degrees",
      "absolute_speed_change",
      "distance_from_previous_km",
      "anomaly_score",
    ],
    data.top_anomalies.map((event) => [
      event.vessel_id,
      event.timestamp,
      event.latitude,
      event.longitude,
      event.speed,
      event.course_change,
      event.absolute_speed_change,
      event.distance_from_previous_km,
      event.anomaly_score,
    ])
  );

  downloadBlob(
    `${filename}_anomalies_top_results.csv`,
    "\uFEFF" + content,
    "text/csv;charset=utf-8"
  );
}

function exportCollisionsCsv(
  data: CollisionAnalysis,
  filename: string
): void {
  const content = buildCsv(
    [
      "vessel_id1",
      "vessel_id2",
      "event_time",
      "time_gap_seconds",
      "current_distance_nm",
      "dcpa_nm",
      "tcpa_minutes",
      "motion_status",
      "relative_speed_mps",
      "risk_level",
      "risk_score",
      "reason",
    ],
    data.top_encounters.map((event) => [
      event.vessel_id1,
      event.vessel_id2,
      event.event_time,
      event.time_gap_seconds,
      event.current_distance_nm,
      event.dcpa_nm,
      event.tcpa_minutes,
      event.motion_status,
      event.relative_speed_mps,
      event.risk_level,
      event.risk_score,
      event.reason,
    ])
  );

  downloadBlob(
    `${filename}_collisions_top_results.csv`,
    "\uFEFF" + content,
    "text/csv;charset=utf-8"
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="border border-white/10 bg-[#071319] p-5 print:border-gray-300 print:bg-white">
      <p className="text-xs text-[#90a9af] print:text-gray-600">
        {label}
      </p>
      <p className="mt-3 text-2xl font-medium text-[#a6e5db] print:text-black">
        {typeof value === "number"
          ? formatNumber(value)
          : value}
      </p>
    </div>
  );
}

export default function WorkspaceReportsPage() {
  const {
    selectedDatasetId,
    datasets,
  } = useWorkspaceDataset();

  const [refreshKey, setRefreshKey] = useState(0);
  const [saved, setSaved] = useState<ReportData | null>(
    null
  );

  useEffect(() => {
    if (!selectedDatasetId) {
      return;
    }

    const controller = new AbortController();
    const datasetId = selectedDatasetId;
    const base = `/workspace/datasets/${datasetId}`;

    async function load() {
      const results = await Promise.allSettled([
        fetchSaved<BehaviourAnalysis>(
          `${base}/analysis`,
          controller.signal
        ),
        fetchSaved<AnomalyAnalysis>(
          `${base}/anomalies`,
          controller.signal
        ),
        fetchSaved<CollisionAnalysis>(
          `${base}/collisions`,
          controller.signal
        ),
      ]);

      if (controller.signal.aborted) {
        return;
      }

      const extract = <T,>(
        index: number
      ): T | null => {
        const result = results[index];

        return result.status === "fulfilled"
          ? (result.value as T | null)
          : null;
      };

      const labels = [
        "Behaviour analysis",
        "Anomaly detection",
        "Collision assessment",
      ];

      const errors = results.flatMap(
        (result, index) =>
          result.status === "rejected"
            ? [
                `${labels[index]}: ${
                  result.reason instanceof Error
                    ? result.reason.message
                    : "Unable to load results"
                }`,
              ]
            : []
      );

      setSaved({
        datasetId,
        refreshKey,
        behaviour: extract<BehaviourAnalysis>(0),
        anomalies: extract<AnomalyAnalysis>(1),
        collisions: extract<CollisionAnalysis>(2),
        errors,
      });
    }

    void load();

    return () => controller.abort();
  }, [selectedDatasetId, refreshKey]);

  const current =
    saved?.datasetId === selectedDatasetId &&
    saved.refreshKey === refreshKey
      ? saved
      : null;

  const loading = Boolean(selectedDatasetId) && !current;

  const selectedDataset = datasets.find(
    (item) => item.dataset_id === selectedDatasetId
  );

  const filename = safeFilename(
    selectedDataset?.filename.replace(/\.csv$/i, "") ??
      selectedDatasetId
  );

  const behaviour = current?.behaviour ?? null;
  const anomalies = current?.anomalies ?? null;
  const collisions = current?.collisions ?? null;

  const availableCount = [
    behaviour,
    anomalies,
    collisions,
  ].filter(Boolean).length;

  const totalEvents =
    (behaviour?.summary.movement_deviation_events ?? 0) +
    (behaviour?.summary.prolonged_stop_events ?? 0) +
    (anomalies?.summary.anomaly_records ?? 0) +
    (collisions?.summary.discovered_encounters ?? 0);

  const summaryRows = useMemo(
    () => [
      {
        label: "Behaviour analysis",
        available: Boolean(behaviour),
        completedAt: behaviour?.completed_at,
        href: "/workspace",
      },
      {
        label: "Anomaly detection",
        available: Boolean(anomalies),
        completedAt: anomalies?.completed_at,
        href: "/workspace/anomalies",
      },
      {
        label: "Collision assessment",
        available: Boolean(collisions),
        completedAt: collisions?.completed_at,
        href: "/workspace/collisions",
      },
    ],
    [behaviour, anomalies, collisions]
  );

  function exportJson() {
    if (!current) {
      return;
    }

    const data = {
      report_type: "NAVA Consolidated AIS Analysis",
      dataset_id: selectedDatasetId,
      filename: selectedDataset?.filename ?? null,
      generated_at: new Date().toISOString(),
      coverage: {
        behaviour_available: Boolean(behaviour),
        anomaly_available: Boolean(anomalies),
        collision_available: Boolean(collisions),
      },
      behaviour,
      anomalies,
      collisions,
    };

    downloadBlob(
      `${filename}_nava_analysis.json`,
      JSON.stringify(data, null, 2),
      "application/json;charset=utf-8"
    );
  }

  return (
    <main className="min-h-screen bg-[#071015] px-6 pb-24 pt-14 text-[#e9f2f0] print:min-h-0 print:bg-white print:p-0 print:text-black">
      <style>
        {`
          @media print {
            @page {
              size: A4;
              margin: 15mm;
            }

            body {
              background: white !important;
              color: black !important;
            }

            body * {
              visibility: hidden !important;
            }

            #nava-print-report,
            #nava-print-report * {
              visibility: visible !important;
            }

            #nava-print-report {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              background: white !important;
              color: black !important;
            }

            .nava-print-hide {
              display: none !important;
            }

            .nava-print-section {
              break-inside: avoid;
              page-break-inside: avoid;
            }
          }
        `}
      </style>

      <div className="mx-auto max-w-[1440px] print:max-w-none">
        <div className="nava-print-hide">
          <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
            <span className="h-px w-9 bg-[#a6e5db]" />
            NAVA / ANALYTICS WORKSPACE / REPORTS
          </div>

          <h1 className="text-[clamp(38px,5vw,68px)] font-medium leading-[1.08] tracking-[-0.065em]">
            Maritime analysis
            <br />
            <span className="text-[#a6e5db]">
              reports.
            </span>
          </h1>

          <p className="mt-6 max-w-[820px] text-sm leading-8 text-[#90a9af]">
            Download saved analytical results for the
            selected AIS dataset. Generate CSV files,
            export a consolidated JSON record, or print
            an A4 analysis report to PDF.
          </p>

          <section className="mt-10 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                  ACTIVE DATASET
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
                  <p className="mt-3 flex flex-wrap gap-5 text-xs text-[#91aab0]">
                    <span>
                      {formatNumber(
                        selectedDataset.validation?.valid_rows ?? 0
                      )}{" "}
                      validated records
                    </span>

                    <span className="flex items-center gap-2">
                      <Ship size={13} />
                      {formatNumber(
                        selectedDataset.validation?.unique_vessels ?? 0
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
                className="inline-flex items-center gap-2 border border-white/15 px-5 py-3 text-xs text-[#a6e5db] hover:border-[#a6e5db] disabled:opacity-40"
              >
                <RefreshCw size={15} />
                Refresh results
              </button>
            </div>
          </section>
        </div>

        {!selectedDatasetId ? (
          <section className="nava-print-hide mt-8 flex min-h-[300px] flex-col items-center justify-center border border-dashed border-white/15 bg-[#0b1920] px-6 text-center">
            <FileText
              size={40}
              className="text-[#7f9ea4]"
            />

            <h2 className="mt-6 text-xl">
              Select an AIS dataset
            </h2>

            <p className="mt-4 max-w-[430px] text-sm leading-7 text-[#90a9af]">
              Use the Active AIS Dataset selector in the
              workspace navigation to load saved analyses.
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
          <section className="nava-print-hide mt-8 flex min-h-[280px] items-center justify-center gap-3 border border-white/10 bg-[#0b1920] text-sm text-[#90a9af]">
            <LoaderCircle
              size={19}
              className="animate-spin text-[#a6e5db]"
            />
            Loading saved analysis results...
          </section>
        ) : (
          <>
            {current &&
              current.errors.length > 0 && (
                <div
                  role="alert"
                  className="nava-print-hide mt-7 border border-[#e5a59c]/30 p-5 text-xs leading-7 text-[#e5a59c]"
                >
                  <div className="mb-2 flex items-center gap-2">
                    <AlertCircle size={16} />
                    Some analysis results could not be loaded
                  </div>

                  {current.errors.map((error) => (
                    <p key={error}>{error}</p>
                  ))}
                </div>
              )}

            <section className="nava-print-hide mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Available analyses"
                value={`${availableCount} / 3`}
              />
              <Metric
                label="Detected event counts"
                value={totalEvents}
              />
              <Metric
                label="Anomalous records"
                value={
                  anomalies?.summary.anomaly_records ?? 0
                }
              />
              <Metric
                label="Collision encounter groups"
                value={
                  collisions?.summary.discovered_encounters ?? 0
                }
              />
            </section>

            <section className="nava-print-hide mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                DOWNLOAD CENTER
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Export saved results
              </h2>

              <p className="mt-4 text-xs leading-7 text-[#90a9af]">
                CSV exports contain returned event records.
                Anomaly and collision endpoints currently
                return up to 50 highlighted records, even
                when the complete analysis summary contains
                larger totals.
              </p>

              <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <button
                  type="button"
                  onClick={() =>
                    behaviour &&
                    exportBehaviourCsv(
                      behaviour,
                      filename
                    )
                  }
                  disabled={!behaviour}
                  className="flex min-h-[95px] items-center justify-between gap-4 border border-white/15 bg-[#071319] p-5 text-left transition-colors hover:border-[#a6e5db]/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex items-center gap-3">
                    <FileSpreadsheet
                      size={21}
                      className="text-[#a6e5db]"
                    />
                    <span className="text-sm">
                      Behaviour CSV
                    </span>
                  </div>
                  <Download size={17} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    anomalies &&
                    exportAnomaliesCsv(
                      anomalies,
                      filename
                    )
                  }
                  disabled={!anomalies}
                  className="flex min-h-[95px] items-center justify-between gap-4 border border-white/15 bg-[#071319] p-5 text-left transition-colors hover:border-[#a6e5db]/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex items-center gap-3">
                    <FileSpreadsheet
                      size={21}
                      className="text-[#a6e5db]"
                    />
                    <span className="text-sm">
                      Anomalies CSV
                    </span>
                  </div>
                  <Download size={17} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    collisions &&
                    exportCollisionsCsv(
                      collisions,
                      filename
                    )
                  }
                  disabled={!collisions}
                  className="flex min-h-[95px] items-center justify-between gap-4 border border-white/15 bg-[#071319] p-5 text-left transition-colors hover:border-[#a6e5db]/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex items-center gap-3">
                    <FileSpreadsheet
                      size={21}
                      className="text-[#a6e5db]"
                    />
                    <span className="text-sm">
                      Collisions CSV
                    </span>
                  </div>
                  <Download size={17} />
                </button>

                <button
                  type="button"
                  onClick={exportJson}
                  disabled={availableCount === 0}
                  className="flex min-h-[95px] items-center justify-between gap-4 border border-white/15 bg-[#071319] p-5 text-left transition-colors hover:border-[#a6e5db]/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex items-center gap-3">
                    <FileJson
                      size={21}
                      className="text-[#a6e5db]"
                    />
                    <span className="text-sm">
                      Consolidated JSON
                    </span>
                  </div>
                  <Download size={17} />
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={availableCount === 0}
                  className="flex min-h-[95px] items-center justify-between gap-4 border border-[#a6e5db]/40 bg-[#a6e5db]/10 p-5 text-left text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex items-center gap-3">
                    <Printer size={21} />
                    <span className="text-sm">
                      Print / Save PDF
                    </span>
                  </div>
                  <ArrowRight size={17} />
                </button>
              </div>
            </section>

            <section
              id="nava-print-report"
              className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-9 print:m-0 print:border-0 print:bg-white print:p-0"
            >
              <div className="border-b border-white/15 pb-7 print:border-gray-300">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#a6e5db] print:text-black">
                  NAVA MARITIME INTELLIGENCE
                </p>

                <h2 className="mt-4 text-3xl font-medium tracking-[-0.04em] print:text-2xl">
                  Consolidated AIS Analysis Report
                </h2>

                <p className="mt-4 text-sm text-[#91aab0] print:text-gray-700">
                  Historical vessel observations and
                  saved analytical results
                </p>

                <div className="mt-6 grid gap-3 text-xs text-[#b6c9c9] sm:grid-cols-2 print:grid-cols-2 print:text-gray-800">
                  <p className="break-all">
                    Dataset:{" "}
                    <strong className="text-[#e9f2f0] print:text-black">
                      {selectedDataset?.filename ??
                        selectedDatasetId}
                    </strong>
                  </p>

                  <p>
                    Report generated:{" "}
                    <strong className="text-[#e9f2f0] print:text-black">
                      {formatDate(
                        new Date().toISOString()
                      )}
                    </strong>
                  </p>

                  <p>
                    Validated observations:{" "}
                    <strong className="text-[#e9f2f0] print:text-black">
                      {formatNumber(
                        selectedDataset?.validation
                          ?.valid_rows ?? 0
                      )}
                    </strong>
                  </p>

                  <p>
                    Unique vessels:{" "}
                    <strong className="text-[#e9f2f0] print:text-black">
                      {formatNumber(
                        selectedDataset?.validation
                          ?.unique_vessels ?? 0
                      )}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="nava-print-section mt-8">
                <h3 className="text-lg font-medium">
                  1. Analysis Availability
                </h3>

                <div className="mt-5 space-y-3">
                  {summaryRows.map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 text-xs print:border-gray-200"
                    >
                      <span className="text-[#dbeae7] print:text-black">
                        {item.label}
                      </span>

                      <span className="flex items-center gap-2 text-[#9eb9b9] print:text-gray-700">
                        {item.available ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <AlertCircle size={14} />
                        )}
                        {item.available
                          ? `Completed: ${formatDate(
                              item.completedAt
                            )}`
                          : "Not available"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="nava-print-section mt-9">
                <h3 className="text-lg font-medium">
                  2. Vessel Behaviour Analysis
                </h3>

                {behaviour ? (
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                    <Metric
                      label="Movement deviations"
                      value={
                        behaviour.summary
                          .movement_deviation_events
                      }
                    />
                    <Metric
                      label="Prolonged stops"
                      value={
                        behaviour.summary
                          .prolonged_stop_events
                      }
                    />
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[#91aab0] print:text-gray-700">
                    No saved vessel behaviour analysis.
                  </p>
                )}
              </div>

              <div className="nava-print-section mt-9">
                <h3 className="text-lg font-medium">
                  3. Anomaly Detection
                </h3>

                {anomalies ? (
                  <>
                    <div className="mt-5 grid gap-4 sm:grid-cols-3 print:grid-cols-3">
                      <Metric
                        label="Scored observations"
                        value={
                          anomalies.summary.total_records
                        }
                      />
                      <Metric
                        label="Anomalous observations"
                        value={
                          anomalies.summary.anomaly_records
                        }
                      />
                      <Metric
                        label="Anomaly rate"
                        value={`${anomalies.summary.anomaly_percentage.toFixed(
                          2
                        )}%`}
                      />
                    </div>

                    <p className="mt-5 text-xs leading-7 text-[#91aab0] print:text-gray-700">
                      Model: {anomalies.model}.
                      Vessels with anomalous observations:{" "}
                      {formatNumber(
                        anomalies.summary
                          .vessels_with_anomalies
                      )}.
                    </p>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-[#91aab0] print:text-gray-700">
                    No saved anomaly detection analysis.
                  </p>
                )}
              </div>

              <div className="nava-print-section mt-9">
                <h3 className="text-lg font-medium">
                  4. Collision Risk Assessment
                </h3>

                {collisions ? (
                  <>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                      <Metric
                        label="Encounter groups"
                        value={
                          collisions.summary
                            .discovered_encounters
                        }
                      />
                      <Metric
                        label="Vessels involved"
                        value={
                          collisions.summary
                            .vessels_in_encounters
                        }
                      />
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-3 print:grid-cols-3">
                      <Metric
                        label="High risk"
                        value={
                          collisions.summary.high_risk
                        }
                      />
                      <Metric
                        label="Medium risk"
                        value={
                          collisions.summary.medium_risk
                        }
                      />
                      <Metric
                        label="Low risk"
                        value={
                          collisions.summary.low_risk
                        }
                      />
                    </div>

                    <p className="mt-5 text-xs leading-7 text-[#91aab0] print:text-gray-700">
                      Encounter screening radius:{" "}
                      {
                        collisions.configuration
                          .encounter_radius_nm
                      }{" "}
                      NM. Time tolerance:{" "}
                      {
                        collisions.configuration
                          .time_tolerance_seconds
                      }{" "}
                      seconds. Screening uses a bounded
                      nearest-neighbour search and may
                      miss encounters in dense traffic.
                    </p>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-[#91aab0] print:text-gray-700">
                    No saved collision-risk assessment.
                  </p>
                )}
              </div>

              <div className="nava-print-section mt-9 border-t border-white/10 pt-7 print:border-gray-300">
                <h3 className="text-lg font-medium">
                  5. Interpretation and Limitations
                </h3>

                <p className="mt-4 text-xs leading-7 text-[#91aab0] print:text-gray-700">
                  This report summarizes analyses of
                  historical uploaded AIS observations.
                  Anomalous records are statistical
                  outliers, not confirmed unsafe
                  behaviour. Trajectory forecasting and
                  CPA/TCPA estimates assume vessel motion
                  conditions that may change in practice.
                  Collision-risk encounters are screening
                  results, not confirmed collisions.
                </p>

                <p className="mt-4 text-xs leading-7 text-[#91aab0] print:text-gray-700">
                  Event categories may overlap, so their
                  counts should not be interpreted as a
                  count of distinct incidents. This report
                  is for analytical review and must not
                  be used as live navigational guidance.
                </p>
              </div>

              <p className="mt-9 border-t border-white/10 pt-5 text-[11px] text-[#819ba2] print:border-gray-300 print:text-gray-600">
                NAVA Maritime Intelligence | Dataset-specific
                historical analysis report
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
