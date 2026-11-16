
"use client";

import Link from "next/link";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";
import {
  type ChangeEvent,
  type DragEvent,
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
  ChevronRight,
  Clock3,
  Database,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  LoaderCircle,
  Navigation,
  Play,
  RefreshCw,
  Route,
  ShieldCheck,
  Ship,
  UploadCloud,
  X,
} from "lucide-react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

interface ValidationError {
  row: number;
  reason: string;
}

interface DatasetValidation {
  total_rows: number;
  valid_rows: number;
  invalid_rows: number;
  unique_vessels: number;
  start_time: string | null;
  end_time: string | null;
  invalid_examples: ValidationError[];
  column_mapping: Record<string, string>;
}

interface WorkspaceDataset {
  dataset_id: string;
  filename: string;
  uploaded_at: string;
  size_bytes: number;
  status: string;
  analysis_status: string;
  validation: DatasetValidation;
  analysis_completed_at?: string;
  analysis_type?: string;
}

interface WorkspaceDatasetList {
  total_datasets: number;
  datasets: WorkspaceDataset[];
}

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

interface WorkspaceAnalysis {
  dataset_id: string;
  filename: string;
  analysis_type: string;
  status: string;
  completed_at: string;
  data_source: string;
  summary: {
    input_records: number;
    valid_records: number;
    unique_vessels: number;
    prolonged_stop_events: number;
    movement_deviation_events: number;
  };
  thresholds: {
    stopping_speed_knots: number;
    minimum_stop_minutes: number;
    maximum_observation_gap_minutes: number;
  };
  stop_events: StopEvent[];
  deviation_events: DeviationEvent[];
  interpretation: {
    stopping: string;
    movement_deviation: string;
  };
}

function formatDate(value: string | null): string {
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

function formatSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

async function getErrorMessage(response: Response): Promise<string> {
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
    return `Request failed with HTTP ${response.status}.`;
  }

  return `Request failed with HTTP ${response.status}.`;
}

async function fetchWorkspaceDatasets(
  signal?: AbortSignal
): Promise<WorkspaceDataset[]> {
  const response = await fetch(
    `${API_BASE_URL}/workspace/datasets`,
    {
      cache: "no-store",
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  const result = (await response.json()) as WorkspaceDatasetList;

  return result.datasets;
}

async function fetchWorkspaceAnalysis(
  datasetId: string,
  signal?: AbortSignal
): Promise<WorkspaceAnalysis | null> {
  const response = await fetch(
    `${API_BASE_URL}/workspace/datasets/${datasetId}/analysis`,
    {
      cache: "no-store",
      signal,
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return (await response.json()) as WorkspaceAnalysis;
}

export default function WorkspacePage() {
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    selectedDatasetId: sharedDatasetId,
    setSelectedDatasetId: setSharedDatasetId,
    refreshDatasets: refreshSharedDatasets,
  } = useWorkspaceDataset();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [datasets, setDatasets] = useState<WorkspaceDataset[]>([]);
  const [activeDataset, setActiveDataset] =
    useState<WorkspaceDataset | null>(null);
  const [analysis, setAnalysis] = useState<WorkspaceAnalysis | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisRunning, setAnalysisRunning] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showAllDeviations, setShowAllDeviations] = useState(false);

  const selectedDatasetId = activeDataset?.dataset_id ?? null;

  useEffect(() => {
    const controller = new AbortController();

    fetchWorkspaceDatasets(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setDatasets(result);
          setListError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setListError(
            caught instanceof Error
              ? caught.message
              : "Unable to load workspace datasets."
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

  useEffect(() => {
    if (selectedDatasetId === null) {
      return;
    }

    const controller = new AbortController();

    fetchWorkspaceAnalysis(selectedDatasetId, controller.signal)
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
              : "Unable to retrieve saved analysis."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setAnalysisLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedDatasetId]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled || uploading || analysisRunning) {
        return;
      }

      const chosen =
        datasets.find(
          (dataset) => dataset.dataset_id === sharedDatasetId
        ) ?? null;

      if (activeDataset?.dataset_id === chosen?.dataset_id) {
        return;
      }

      setAnalysis(null);
      setAnalysisLoading(Boolean(chosen));
      setAnalysisError(null);
      setShowAllDeviations(false);
      setActiveDataset(chosen);
    });

    return () => {
      cancelled = true;
    };
  }, [
    sharedDatasetId,
    datasets,
    activeDataset?.dataset_id,
    uploading,
    analysisRunning,
  ]);

  const selectDataset = (dataset: WorkspaceDataset) => {
    if (analysisRunning || uploading) {
      return;
    }

    if (activeDataset?.dataset_id !== dataset.dataset_id) {
      setAnalysis(null);
      setAnalysisLoading(true);
      setAnalysisError(null);
      setShowAllDeviations(false);
    }

    setActiveDataset(dataset);
    setSharedDatasetId(dataset.dataset_id);
    setError(null);
    setSuccess(null);
  };

  const refreshDatasets = async () => {
    setLoading(true);
    setListError(null);

    try {
      const result = await fetchWorkspaceDatasets();

      setDatasets(result);

      setActiveDataset((previous) => {
        if (!previous) {
          return null;
        }

        return (
          result.find(
            (item) => item.dataset_id === previous.dataset_id
          ) ?? previous
        );
      });
    } catch (caught) {
      setListError(
        caught instanceof Error
          ? caught.message
          : "Unable to load workspace datasets."
      );
    } finally {
      setLoading(false);
    }
  };

  const chooseFile = (file: File | null) => {
    setError(null);
    setSuccess(null);

    if (!file) {
      return;
    }

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setError("Only CSV files are supported.");
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setError("The selected file is empty.");
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setSelectedFile(null);
      setError("The CSV file must not exceed 20 MB.");
      return;
    }

    setSelectedFile(file);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    chooseFile(event.target.files?.[0] ?? null);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);

    if (!uploading) {
      chooseFile(event.dataTransfer.files[0] ?? null);
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    setError(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const uploadDataset = async () => {
    if (!selectedFile || uploading || analysisRunning) {
      return;
    }

    setUploading(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/workspace/datasets`,
        {
          method: "POST",
          headers: {
            "Content-Type": "text/csv",
            "X-Filename": selectedFile.name,
          },
          body: selectedFile,
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const result = (await response.json()) as WorkspaceDataset;

      setAnalysis(null);
      setAnalysisLoading(true);
      setAnalysisError(null);
      setShowAllDeviations(false);
      setActiveDataset(result);

      setSuccess("Dataset uploaded and validated successfully.");
      setSelectedFile(null);

      if (inputRef.current) {
        inputRef.current.value = "";
      }

      await refreshDatasets();
      await refreshSharedDatasets();
      setSharedDatasetId(result.dataset_id);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Dataset upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const runAnalysis = async () => {
    if (
      !activeDataset ||
      analysisRunning ||
      uploading ||
      analysisLoading
    ) {
      return;
    }

    const datasetId = activeDataset.dataset_id;

    setAnalysisRunning(true);
    setAnalysisError(null);
    setSuccess(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/workspace/datasets/${datasetId}/analyze`,
        {
          method: "POST",
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error(await getErrorMessage(response));
      }

      const result = (await response.json()) as WorkspaceAnalysis;

      setAnalysis(result);
      setShowAllDeviations(false);
      setSuccess("Vessel behaviour analysis completed successfully.");

      setDatasets((previous) =>
        previous.map((item) =>
          item.dataset_id === datasetId
            ? {
                ...item,
                analysis_status: "completed",
                analysis_completed_at: result.completed_at,
                analysis_type: result.analysis_type,
              }
            : item
        )
      );

      setActiveDataset((previous) =>
        previous?.dataset_id === datasetId
          ? {
              ...previous,
              analysis_status: "completed",
              analysis_completed_at: result.completed_at,
              analysis_type: result.analysis_type,
            }
          : previous
      );
    } catch (caught) {
      setAnalysisError(
        caught instanceof Error
          ? caught.message
          : "Unable to complete vessel behaviour analysis."
      );
    } finally {
      setAnalysisRunning(false);
    }
  };

  const activeAnalysis =
    analysis?.dataset_id === activeDataset?.dataset_id
      ? analysis
      : null;

  const visibleDeviations = activeAnalysis
    ? showAllDeviations
      ? activeAnalysis.deviation_events
      : activeAnalysis.deviation_events.slice(0, 10)
    : [];

  return (
    <main className="min-h-screen bg-[#071015] text-[#e9f2f0]">
      <header className="border-b border-white/10 bg-[#08151b]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-5 px-6 py-6 lg:px-12">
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

          <div className="flex items-center gap-6">
            <span className="hidden items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[#9cc4bc] sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a6e5db]" />
              Analytics Workspace
            </span>

            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs text-[#b1c4c8] transition-colors hover:text-[#a6e5db]"
            >
              <ArrowLeft size={15} />
              Back to platform
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1440px] px-6 pb-24 pt-16 lg:px-12 lg:pt-20">
        <div className="mb-12 max-w-[880px]">
          <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
            <span className="h-px w-9 bg-[#a6e5db]" />
            NAVA / DATA INTELLIGENCE
          </div>

          <h1 className="text-[clamp(40px,5.5vw,76px)] font-medium leading-[1.09] tracking-[-0.065em]">
            Your data.
            <br />
            <span className="text-[#a6e5db]">
              A clearer picture.
            </span>
          </h1>

          <p className="mt-7 max-w-[700px] text-[15px] leading-8 text-[#91aab1]">
            Upload historical AIS vessel observations, validate data quality,
            and analyse recorded movement behaviour. Your uploaded files
            remain separate from the platform&apos;s demonstration dataset.
          </p>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="border border-white/10 bg-[#0c1b22] p-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#92a8ae]">
                Uploaded datasets
              </span>
              <Database size={18} className="text-[#a6e5db]" />
            </div>

            <p className="mt-5 text-4xl font-medium tracking-[-0.06em]">
              {loading ? "..." : formatNumber(datasets.length)}
            </p>

            <p className="mt-2 text-xs text-[#8199a0]">
              Stored in this local workspace
            </p>
          </div>

          <div className="border border-white/10 bg-[#0c1b22] p-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#92a8ae]">
                Upload limit
              </span>
              <HardDrive size={18} className="text-[#a6e5db]" />
            </div>

            <p className="mt-5 text-4xl font-medium tracking-[-0.06em]">
              20 <span className="text-xl text-[#9fb7bc]">MB</span>
            </p>

            <p className="mt-2 text-xs text-[#8199a0]">
              Per CSV file
            </p>
          </div>

          <div className="border border-white/10 bg-[#0c1b22] p-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-[0.14em] text-[#92a8ae]">
                Current capability
              </span>
              <ShieldCheck size={18} className="text-[#a6e5db]" />
            </div>

            <p className="mt-5 text-[25px] font-medium tracking-[-0.04em]">
              Behaviour Analysis
            </p>

            <p className="mt-2 text-xs text-[#8199a0]">
              Upload, validate and analyse AIS movement
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-7 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="border border-white/10 bg-[#0b1920] p-6 sm:p-9">
            <div className="mb-7 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#a6e5db]">
                  01 / DATA INGESTION
                </p>

                <h2 className="mt-3 text-2xl font-medium tracking-[-0.04em]">
                  Upload AIS data
                </h2>
              </div>

              <UploadCloud
                size={26}
                strokeWidth={1.3}
                className="text-[#a6e5db]"
              />
            </div>

            <div
              onDragOver={(event) => {
                event.preventDefault();

                if (!uploading && !analysisRunning) {
                  setDragging(true);
                }
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                setDragging(false);
              }}
              onDrop={handleDrop}
              className={`flex min-h-[280px] flex-col items-center justify-center border border-dashed px-5 py-12 text-center transition-colors ${
                dragging
                  ? "border-[#a6e5db] bg-[#a6e5db]/10"
                  : "border-[#55747b]/60 bg-[#071319]"
              }`}
            >
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-[#a6e5db]/25 bg-[#a6e5db]/5">
                <FileSpreadsheet
                  size={28}
                  strokeWidth={1.2}
                  className="text-[#a6e5db]"
                />
              </div>

              <h3 className="text-lg font-medium">
                {selectedFile
                  ? selectedFile.name
                  : "Drop your dataset here"}
              </h3>

              <p className="mt-3 max-w-[310px] text-sm leading-7 text-[#90a5ac]">
                {selectedFile
                  ? formatSize(selectedFile.size)
                  : "Upload a CSV containing historical vessel positions, speed, course and timestamps."}
              </p>

              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Select AIS CSV file"
              />

              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={uploading || analysisRunning}
                className="mt-7 border border-[#a6e5db]/60 px-6 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-[#a6e5db] transition-colors hover:bg-[#a6e5db] hover:text-[#071015] disabled:opacity-50"
              >
                {selectedFile ? "Change file" : "Browse files"}
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#849ea5]">
                CSV only · Maximum file size: 20 MB
              </p>

              {selectedFile && (
                <button
                  type="button"
                  onClick={clearFile}
                  disabled={uploading || analysisRunning}
                  className="inline-flex items-center gap-2 text-xs text-[#c6d3d3] hover:text-white disabled:opacity-50"
                >
                  <X size={14} />
                  Remove file
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="mt-6 flex items-start gap-3 border border-[#e5a59c]/30 bg-[#e5a59c]/5 p-4 text-sm text-[#e5a59c]"
              >
                <AlertCircle size={18} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="mt-6 flex items-start gap-3 border border-[#a6e5db]/30 bg-[#a6e5db]/5 p-4 text-sm text-[#a6e5db]"
              >
                <CheckCircle2 size={18} className="shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => void uploadDataset()}
              disabled={!selectedFile || uploading || analysisRunning}
              className="mt-7 flex w-full items-center justify-center gap-3 bg-[#a6e5db] px-6 py-4 text-sm font-semibold text-[#071015] transition-colors hover:bg-[#c1f1e9] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {uploading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Uploading and validating...
                </>
              ) : (
                <>
                  Upload and validate dataset
                  <ArrowRight size={18} />
                </>
              )}
            </button>

            <div className="mt-8 border-t border-white/10 pt-7">
              <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b9cecd]">
                Required AIS information
              </p>

              <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
                {[
                  "Vessel ID / MMSI",
                  "Timestamp",
                  "Latitude",
                  "Longitude",
                  "Speed / SOG",
                  "Course / COG",
                ].map((field) => (
                  <div
                    key={field}
                    className="flex items-center gap-2 text-xs text-[#92aab0]"
                  >
                    <CheckCircle2
                      size={13}
                      className="shrink-0 text-[#a6e5db]"
                    />
                    {field}
                  </div>
                ))}
              </div>

              <p className="mt-5 text-xs leading-6 text-[#819ba2]">
                Heading is optional. The backend supports common AIS column
                aliases and reports invalid rows during validation.
              </p>
            </div>
          </section>

          <section className="flex min-h-[550px] flex-col border border-white/10 bg-[#0b1920] p-6 sm:p-9">
            <div className="mb-7 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#a6e5db]">
                  02 / DATASET LIBRARY
                </p>

                <h2 className="mt-3 text-2xl font-medium tracking-[-0.04em]">
                  Uploaded datasets
                </h2>
              </div>

              <button
                type="button"
                onClick={() => void refreshDatasets()}
                disabled={loading || analysisRunning || uploading}
                aria-label="Refresh dataset list"
                className="border border-white/15 p-3 text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
            </div>

            {listError && (
              <div
                role="alert"
                className="mb-5 flex gap-3 border border-[#e5a59c]/30 p-4 text-sm text-[#e5a59c]"
              >
                <AlertCircle size={17} className="shrink-0" />
                {listError}
              </div>
            )}

            {loading ? (
              <div className="flex flex-1 items-center justify-center gap-3 text-sm text-[#8da4aa]">
                <LoaderCircle size={19} className="animate-spin" />
                Loading datasets...
              </div>
            ) : datasets.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <FolderOpen
                  size={42}
                  strokeWidth={1.1}
                  className="text-[#6f9298]"
                />

                <p className="mt-6 text-lg">
                  No datasets uploaded yet.
                </p>

                <p className="mt-3 max-w-[270px] text-sm leading-7 text-[#8da4aa]">
                  Upload an AIS CSV to create your first workspace dataset.
                </p>
              </div>
            ) : (
              <div className="max-h-[630px] space-y-3 overflow-y-auto pr-1">
                {datasets.map((dataset) => (
                  <button
                    key={dataset.dataset_id}
                    type="button"
                    onClick={() => selectDataset(dataset)}
                    disabled={analysisRunning || uploading}
                    className={`flex w-full items-start gap-4 border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                      activeDataset?.dataset_id === dataset.dataset_id
                        ? "border-[#a6e5db]/60 bg-[#a6e5db]/5"
                        : "border-white/10 bg-[#071319] hover:border-[#6b9795]"
                    }`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#a6e5db]/25 text-[#a6e5db]">
                      <FileSpreadsheet size={20} strokeWidth={1.4} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[#e5f0ee]">
                        {dataset.filename}
                      </p>

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#839ba1]">
                        <span>
                          {formatNumber(dataset.validation.valid_rows)} valid rows
                        </span>
                        <span>{formatSize(dataset.size_bytes)}</span>
                      </div>

                      <p className="mt-2 text-[11px] text-[#759196]">
                        {formatDate(dataset.uploaded_at)}
                      </p>

                      <p className="mt-2 text-[10px] uppercase tracking-[0.12em] text-[#a6e5db]">
                        {dataset.analysis_status === "completed"
                          ? "Analysis completed"
                          : "Validated"}
                      </p>
                    </div>

                    <ChevronRight
                      size={18}
                      className="mt-2 shrink-0 text-[#8ca8ae]"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-9">
          <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#a6e5db]">
                03 / DATASET INSPECTION
              </p>

              <h2 className="mt-3 text-2xl font-medium tracking-[-0.04em]">
                Validation report
              </h2>
            </div>

            {activeDataset && (
              <span className="inline-flex items-center gap-2 border border-[#a6e5db]/30 px-3 py-2 text-xs text-[#a6e5db]">
                <CheckCircle2 size={15} />
                Validated
              </span>
            )}
          </div>

          {!activeDataset ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center text-center">
              <Activity
                size={35}
                strokeWidth={1.2}
                className="text-[#74969c]"
              />

              <p className="mt-5 text-sm text-[#9eb5b9]">
                Select an uploaded dataset to inspect its validation results.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
                <div>
                  <h3 className="break-all text-lg font-medium">
                    {activeDataset.filename}
                  </h3>

                  <p className="mt-2 break-all text-xs text-[#8099a0]">
                    Dataset ID: {activeDataset.dataset_id}
                  </p>
                </div>

                <span className="inline-flex items-center gap-2 text-xs text-[#93a9af]">
                  <Clock3 size={14} />
                  {formatDate(activeDataset.uploaded_at)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  {
                    label: "Total records",
                    value: activeDataset.validation.total_rows,
                  },
                  {
                    label: "Valid records",
                    value: activeDataset.validation.valid_rows,
                  },
                  {
                    label: "Invalid records",
                    value: activeDataset.validation.invalid_rows,
                  },
                  {
                    label: "Unique vessels",
                    value: activeDataset.validation.unique_vessels,
                  },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="border border-white/10 bg-[#071319] p-5"
                  >
                    <p className="text-[11px] uppercase tracking-[0.12em] text-[#8ba5ab]">
                      {metric.label}
                    </p>

                    <p className="mt-4 text-3xl font-medium tracking-[-0.05em]">
                      {formatNumber(metric.value)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-7 grid gap-6 lg:grid-cols-2">
                <div className="border border-white/10 bg-[#071319] p-6">
                  <h3 className="mb-5 text-sm font-medium">
                    Observation period
                  </h3>

                  <div className="space-y-4">
                    <div>
                      <p className="text-xs text-[#829da4]">
                        First observation
                      </p>
                      <p className="mt-2 text-sm">
                        {formatDate(activeDataset.validation.start_time)}
                      </p>
                    </div>

                    <div className="border-t border-white/10 pt-4">
                      <p className="text-xs text-[#829da4]">
                        Last observation
                      </p>
                      <p className="mt-2 text-sm">
                        {formatDate(activeDataset.validation.end_time)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border border-white/10 bg-[#071319] p-6">
                  <h3 className="mb-5 text-sm font-medium">
                    Column mapping
                  </h3>

                  <div className="space-y-3">
                    {Object.entries(
                      activeDataset.validation.column_mapping
                    ).map(([normalized, original]) => (
                      <div
                        key={normalized}
                        className="flex items-center justify-between gap-4 text-xs"
                      >
                        <span className="text-[#91a9af]">
                          {original}
                        </span>

                        <span className="font-mono text-[#a6e5db]">
                          {normalized}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {activeDataset.validation.invalid_examples.length > 0 && (
                <div className="mt-7 border border-[#e5a59c]/25 bg-[#e5a59c]/5 p-6">
                  <h3 className="mb-4 flex items-center gap-2 text-sm text-[#e5a59c]">
                    <AlertCircle size={16} />
                    Invalid record examples
                  </h3>

                  <div className="space-y-3">
                    {activeDataset.validation.invalid_examples.map(
                      (example, index) => (
                        <p
                          key={`${example.row}-${index}`}
                          className="text-xs leading-6 text-[#d1aaa4]"
                        >
                          Row {example.row}: {example.reason}
                        </p>
                      )
                    )}
                  </div>
                </div>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6">
                <p className="text-xs text-[#90a9ae]">
                  Analysis status:{" "}
                  <span className="text-[#e9f2f0]">
                    {activeDataset.analysis_status.replaceAll("_", " ")}
                  </span>
                </p>

                <span className="text-xs text-[#8ea6ab]">
                  Historical AIS data stored separately for this dataset.
                </span>
              </div>
            </>
          )}
        </section>

        <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-9">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#a6e5db]">
                04 / VESSEL INTELLIGENCE
              </p>

              <h2 className="mt-3 text-2xl font-medium tracking-[-0.04em]">
                Behaviour analysis
              </h2>

              <p className="mt-3 max-w-[650px] text-sm leading-7 text-[#90a9af]">
                Analyse historical vessel observations to identify
                qualifying prolonged stops and significant changes
                relative to recent vessel movement.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void runAnalysis()}
              disabled={
                !activeDataset ||
                analysisLoading ||
                analysisRunning ||
                uploading
              }
              className="inline-flex min-w-[185px] items-center justify-center gap-3 bg-[#a6e5db] px-6 py-4 text-sm font-semibold text-[#071015] transition-colors hover:bg-[#c1f1e9] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {analysisRunning ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Analysing...
                </>
              ) : (
                <>
                  <Play size={17} />
                  {activeAnalysis ? "Run analysis again" : "Run analysis"}
                </>
              )}
            </button>
          </div>

          {!activeDataset ? (
            <div className="mt-8 flex min-h-[190px] flex-col items-center justify-center border border-dashed border-white/10 bg-[#071319] px-5 text-center">
              <Database
                size={29}
                strokeWidth={1.2}
                className="text-[#71949a]"
              />

              <p className="mt-4 text-sm text-[#9db4b9]">
                Select a validated dataset to begin analysis.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-7 border-t border-white/10 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center border border-[#a6e5db]/25 text-[#a6e5db]">
                      <Activity size={18} />
                    </span>

                    <div>
                      <p className="break-all text-sm font-medium">
                        {activeDataset.filename}
                      </p>

                      <p className="mt-1 text-xs text-[#839da3]">
                        Vessel behaviour detection
                      </p>
                    </div>
                  </div>

                  <span className="text-xs text-[#91acb1]">
                    {analysisRunning
                      ? "Processing dataset"
                      : analysisLoading
                        ? "Checking saved results"
                        : activeAnalysis
                          ? "Analysis completed"
                          : "Not analysed"}
                  </span>
                </div>
              </div>

              {analysisError && (
                <div
                  role="alert"
                  className="mt-6 flex items-start gap-3 border border-[#e5a59c]/30 bg-[#e5a59c]/5 p-4 text-sm text-[#e5a59c]"
                >
                  <AlertCircle size={18} className="shrink-0" />
                  <span>{analysisError}</span>
                </div>
              )}

              {(analysisLoading || analysisRunning) && (
                <div className="mt-7 flex min-h-[130px] items-center justify-center gap-3 border border-white/10 bg-[#071319] text-sm text-[#9bb5b9]">
                  <LoaderCircle
                    size={19}
                    className="animate-spin text-[#a6e5db]"
                  />

                  {analysisRunning
                    ? "Running vessel behaviour analysis..."
                    : "Loading saved analysis results..."}
                </div>
              )}

              {!analysisLoading &&
                !analysisRunning &&
                !activeAnalysis &&
                !analysisError && (
                  <div className="mt-7 border border-white/10 bg-[#071319] p-7">
                    <p className="text-sm text-[#d9e8e5]">
                      This dataset has not been analysed yet.
                    </p>

                    <p className="mt-3 text-xs leading-7 text-[#8ba5aa]">
                      Select Run analysis to calculate movement
                      deviations and qualifying prolonged stops.
                      Results will be saved under this dataset ID.
                    </p>
                  </div>
                )}

              {activeAnalysis &&
                !analysisLoading &&
                !analysisRunning && (
                  <>
                    <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
                      {[
                        {
                          label: "Analysed records",
                          value: activeAnalysis.summary.valid_records,
                        },
                        {
                          label: "Vessels",
                          value: activeAnalysis.summary.unique_vessels,
                        },
                        {
                          label: "Movement deviations",
                          value:
                            activeAnalysis.summary.movement_deviation_events,
                        },
                        {
                          label: "Qualifying stops",
                          value:
                            activeAnalysis.summary.prolonged_stop_events,
                        },
                      ].map((metric) => (
                        <div
                          key={metric.label}
                          className="border border-[#a6e5db]/15 bg-[#071319] p-5"
                        >
                          <p className="text-[11px] uppercase tracking-[0.12em] text-[#8fa9ae]">
                            {metric.label}
                          </p>

                          <p className="mt-4 text-3xl font-medium tracking-[-0.05em] text-[#a6e5db]">
                            {formatNumber(metric.value)}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border border-white/10 bg-[#071319] p-5">
                      <div className="flex items-center gap-3">
                        <CheckCircle2
                          size={20}
                          className="text-[#a6e5db]"
                        />

                        <div>
                          <p className="text-sm font-medium">
                            Analysis completed
                          </p>

                          <p className="mt-1 text-xs text-[#829da3]">
                            Results saved for this uploaded dataset
                          </p>
                        </div>
                      </div>

                      <span className="text-xs text-[#91a9af]">
                        {formatDate(activeAnalysis.completed_at)}
                      </span>
                    </div>

                    <div className="mt-7 grid gap-5 lg:grid-cols-2">
                      <div className="border border-white/10 bg-[#071319] p-6">
                        <div className="flex items-center gap-3">
                          <Navigation
                            size={17}
                            className="text-[#a6e5db]"
                          />
                          <h3 className="text-sm font-semibold">
                            Movement deviation detection
                          </h3>
                        </div>

                        <p className="mt-4 text-xs leading-7 text-[#8ea8ad]">
                          {activeAnalysis.interpretation.movement_deviation}
                        </p>
                      </div>

                      <div className="border border-white/10 bg-[#071319] p-6">
                        <div className="flex items-center gap-3">
                          <Clock3
                            size={17}
                            className="text-[#a6e5db]"
                          />
                          <h3 className="text-sm font-semibold">
                            Prolonged stopping detection
                          </h3>
                        </div>

                        <p className="mt-4 text-xs leading-7 text-[#8ea8ad]">
                          {activeAnalysis.interpretation.stopping}
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 border border-white/10 bg-[#071319] p-6">
                      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-[10px] uppercase tracking-[0.16em] text-[#a6e5db]">
                            DETECTED EVENTS
                          </p>

                          <h3 className="mt-2 text-lg font-medium">
                            Movement deviations
                          </h3>
                        </div>

                        <span className="text-xs text-[#91a9af]">
                          {formatNumber(
                            activeAnalysis.deviation_events.length
                          )}{" "}
                          events
                        </span>
                      </div>

                      {activeAnalysis.deviation_events.length === 0 ? (
                        <p className="border-t border-white/10 py-6 text-sm text-[#91a9af]">
                          No movement deviations met the current
                          detection thresholds.
                        </p>
                      ) : (
                        <>
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[650px] text-left text-xs">
                              <thead>
                                <tr className="border-b border-white/15 text-[#8faab0]">
                                  <th className="px-3 py-4 font-medium">
                                    Vessel ID
                                  </th>
                                  <th className="px-3 py-4 font-medium">
                                    Observation time
                                  </th>
                                  <th className="px-3 py-4 font-medium">
                                    Bearing change
                                  </th>
                                  <th className="px-3 py-4 font-medium">
                                    Cross-track distance
                                  </th>
                                </tr>
                              </thead>

                              <tbody>
                                {visibleDeviations.map((event, index) => (
                                  <tr
                                    key={`${event.vessel_id}-${event.timestamp}-${index}`}
                                    className="border-b border-white/8 text-[#d3e3e1]"
                                  >
                                    <td className="px-3 py-4 font-medium text-[#a6e5db]">
                                      {event.vessel_id}
                                    </td>
                                    <td className="px-3 py-4">
                                      {formatDate(event.timestamp)}
                                    </td>
                                    <td className="px-3 py-4">
                                      {event.bearing_change_degrees.toFixed(2)}°
                                    </td>
                                    <td className="px-3 py-4">
                                      {event.cross_track_distance_km.toFixed(3)} km
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {activeAnalysis.deviation_events.length > 10 && (
                            <button
                              type="button"
                              onClick={() =>
                                setShowAllDeviations((previous) => !previous)
                              }
                              className="mt-5 flex items-center gap-2 text-xs font-semibold text-[#a6e5db] hover:text-white"
                            >
                              <ChevronDown
                                size={15}
                                className={
                                  showAllDeviations ? "rotate-180" : ""
                                }
                              />
                              {showAllDeviations
                                ? "Show fewer events"
                                : `View all ${activeAnalysis.deviation_events.length} events`}
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <div className="mt-7 border border-white/10 bg-[#071319] p-6">
                      <div className="mb-5 flex items-center gap-3">
                        <Route
                          size={17}
                          className="text-[#a6e5db]"
                        />
                        <h3 className="text-sm font-semibold">
                          Prolonged stopping events
                        </h3>
                      </div>

                      {activeAnalysis.stop_events.length === 0 ? (
                        <p className="text-xs leading-7 text-[#8fa8ad]">
                          No qualifying prolonged stops were detected.
                          This does not establish that vessels never
                          stopped or moved at low speeds.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {activeAnalysis.stop_events.map((event, index) => (
                            <div
                              key={`${event.vessel_id}-${event.start_time}-${index}`}
                              className="grid gap-3 border border-white/10 p-4 text-xs sm:grid-cols-3"
                            >
                              <div>
                                <p className="text-[#849da3]">
                                  Vessel
                                </p>
                                <p className="mt-2 text-[#a6e5db]">
                                  {event.vessel_id}
                                </p>
                              </div>

                              <div>
                                <p className="text-[#849da3]">
                                  Start time
                                </p>
                                <p className="mt-2">
                                  {formatDate(event.start_time)}
                                </p>
                              </div>

                              <div>
                                <p className="text-[#849da3]">
                                  Observed duration
                                </p>
                                <p className="mt-2">
                                  {event.observed_duration_minutes.toFixed(2)} min
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <p className="mt-6 text-xs leading-7 text-[#829ba2]">
                      This analysis is based on uploaded historical AIS
                      observations. Movement deviations are relative
                      to recent recorded movement, not planned routes.
                      Detection counts depend on the dataset and
                      configured thresholds.
                    </p>
                  </>
                )}
            </>
          )}
        </section>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-7">
          <p className="max-w-[850px] text-xs leading-7 text-[#829ba2]">
            NAVA Analytics Workspace currently supports CSV ingestion,
            validation and vessel behaviour analysis. Uploaded datasets
            are stored locally and processed separately from the
            demonstration dataset. Do not upload sensitive or
            confidential vessel data.
          </p>

          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#a6e5db]"
          >
            Return to platform
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </main>
  );
}
