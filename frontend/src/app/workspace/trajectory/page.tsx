
"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useWorkspaceDataset } from "@/components/workspace/WorkspaceDatasetProvider";
import { useCallback, useEffect, useRef, useState } from "react";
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
  Navigation,
  RefreshCw,
  Route,
  Search,
  Ship,
} from "lucide-react";
import type {
  PredictedPosition,
  VesselPosition,
} from "./TrajectoryMap";

const TrajectoryMap = dynamic(
  () => import("./TrajectoryMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center gap-3 border border-white/10 bg-[#071319] text-sm text-[#90acb0] lg:h-[570px]">
        <LoaderCircle
          size={19}
          className="animate-spin text-[#a6e5db]"
        />
        Loading maritime map...
      </div>
    ),
  }
);

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

interface WorkspaceDataset {
  dataset_id: string;
  filename: string;
  uploaded_at: string;
  status: string;
  validation: {
    valid_rows: number;
    unique_vessels: number;
  };
}

interface DatasetListResponse {
  datasets: WorkspaceDataset[];
  total_datasets: number;
}

interface WorkspaceVessel extends VesselPosition {
  vessel_id: number;
}

interface VesselListResponse {
  dataset_id: string;
  total_vessels: number;
  returned_vessels: number;
  vessels: WorkspaceVessel[];
}

interface TrajectoryResponse {
  dataset_id: string;
  vessel_id: number;
  total_positions: number;
  returned_positions: number;
  start_time: string;
  end_time: string;
  trajectory: VesselPosition[];
}

interface PredictionResponse {
  dataset_id: string;
  vessel_id: number;
  method: string;
  reference_timestamp: string;
  reference_position: {
    latitude: number;
    longitude: number;
  };
  speed_knots: number;
  course_degrees: number;
  horizon_minutes: number;
  step_minutes: number;
  historical_positions_available: number;
  reference_observation: VesselPosition;
  predictions: PredictedPosition[];
  disclaimer: string;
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
    return `Request failed: HTTP ${response.status}`;
  }

  return `Request failed: HTTP ${response.status}`;
}

async function requestJson<T>(
  path: string,
  signal?: AbortSignal
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    cache: "no-store",
    signal,
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }

  return (await response.json()) as T;
}

export default function WorkspaceTrajectoryPage() {
  const {
    selectedDatasetId: sharedDatasetId,
    setSelectedDatasetId: setSharedDatasetId,
  } = useWorkspaceDataset();

  const vesselRequestRef = useRef<AbortController | null>(null);
  const trajectoryRequestRef = useRef<AbortController | null>(null);

  const [datasets, setDatasets] = useState<WorkspaceDataset[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState("");
  const [vessels, setVessels] = useState<WorkspaceVessel[]>([]);
  const [selectedVesselId, setSelectedVesselId] = useState<number | null>(
    null
  );
  const [trajectory, setTrajectory] =
    useState<TrajectoryResponse | null>(null);
  const [prediction, setPrediction] =
    useState<PredictionResponse | null>(null);

  const [datasetLoading, setDatasetLoading] = useState(true);
  const [vesselLoading, setVesselLoading] = useState(false);
  const [trajectoryLoading, setTrajectoryLoading] = useState(false);

  const [datasetError, setDatasetError] = useState<string | null>(null);
  const [vesselError, setVesselError] = useState<string | null>(null);
  const [trajectoryError, setTrajectoryError] = useState<string | null>(
    null
  );

  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    requestJson<DatasetListResponse>(
      "/workspace/datasets",
      controller.signal
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setDatasets(result.datasets);
          setDatasetError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted) {
          setDatasetError(
            caught instanceof Error
              ? caught.message
              : "Unable to load uploaded datasets."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDatasetLoading(false);
        }
      });

    return () => {
      controller.abort();
      vesselRequestRef.current?.abort();
      trajectoryRequestRef.current?.abort();
    };
  }, []);

  const refreshDatasets = async () => {
    setDatasetLoading(true);
    setDatasetError(null);

    try {
      const result = await requestJson<DatasetListResponse>(
        "/workspace/datasets"
      );

      setDatasets(result.datasets);
    } catch (caught) {
      setDatasetError(
        caught instanceof Error
          ? caught.message
          : "Unable to refresh uploaded datasets."
      );
    } finally {
      setDatasetLoading(false);
    }
  };

  const loadVesselTrajectory = useCallback(async (
    datasetId: string,
    vesselId: number
  ) => {
    trajectoryRequestRef.current?.abort();

    const controller = new AbortController();
    trajectoryRequestRef.current = controller;

    setSelectedVesselId(vesselId);
    setTrajectory(null);
    setPrediction(null);
    setTrajectoryError(null);
    setTrajectoryLoading(true);

    const base = `/workspace/datasets/${datasetId}/vessels/${vesselId}`;

    try {
      const [history, forecast] = await Promise.all([
        requestJson<TrajectoryResponse>(
          `${base}/trajectory?limit=500`,
          controller.signal
        ),
        requestJson<PredictionResponse>(
          `${base}/prediction?horizon_minutes=15&step_minutes=5`,
          controller.signal
        ),
      ]);

      if (controller.signal.aborted) {
        return;
      }

      setTrajectory(history);
      setPrediction(forecast);
    } catch (caught) {
      if (controller.signal.aborted) {
        return;
      }

      setTrajectoryError(
        caught instanceof Error
          ? caught.message
          : "Unable to retrieve vessel trajectory."
      );
    } finally {
      if (!controller.signal.aborted) {
        setTrajectoryLoading(false);
      }
    }
  }, []);

  const selectDataset = useCallback(async (datasetId: string) => {
    vesselRequestRef.current?.abort();
    trajectoryRequestRef.current?.abort();

    setSelectedDatasetId(datasetId);
    setVessels([]);
    setSelectedVesselId(null);
    setTrajectory(null);
    setPrediction(null);
    setSearch("");
    setVesselError(null);
    setTrajectoryError(null);
    setVesselLoading(Boolean(datasetId));
    setTrajectoryLoading(false);

    if (!datasetId) {
      return;
    }

    const controller = new AbortController();
    vesselRequestRef.current = controller;

    try {
      const result = await requestJson<VesselListResponse>(
        `/workspace/datasets/${datasetId}/vessels?limit=1000`,
        controller.signal
      );

      if (controller.signal.aborted) {
        return;
      }

      setVessels(result.vessels);

      if (result.vessels.length > 0) {
        void loadVesselTrajectory(
          datasetId,
          result.vessels[0].vessel_id
        );
      }
    } catch (caught) {
      if (controller.signal.aborted) {
        return;
      }

      setVesselError(
        caught instanceof Error
          ? caught.message
          : "Unable to load vessels."
      );
    } finally {
      if (!controller.signal.aborted) {
        setVesselLoading(false);
      }
    }
  }, [loadVesselTrajectory]);

  useEffect(() => {
    if (selectedDatasetId === sharedDatasetId) {
      return;
    }

    let cancelled = false;

    queueMicrotask(() => {
      if (!cancelled) {
        void selectDataset(sharedDatasetId);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sharedDatasetId, selectedDatasetId, selectDataset]);

  const selectedDataset = datasets.find(
    (dataset) => dataset.dataset_id === selectedDatasetId
  );

  const filteredVessels = vessels.filter((vessel) =>
    String(vessel.vessel_id).includes(search.trim())
  );

  const activeTrajectory =
    trajectory?.dataset_id === selectedDatasetId &&
    trajectory?.vessel_id === selectedVesselId
      ? trajectory
      : null;

  const activePrediction =
    prediction?.dataset_id === selectedDatasetId &&
    prediction?.vessel_id === selectedVesselId
      ? prediction
      : null;

  const latest = activePrediction?.reference_observation ?? null;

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
        <div className="mb-10">
          <div className="mb-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-[#a6e5db]">
            <span className="h-px w-9 bg-[#a6e5db]" />
            NAVA / ANALYTICS WORKSPACE / TRAJECTORY
          </div>

          <h1 className="text-[clamp(38px,5vw,67px)] font-medium leading-[1.08] tracking-[-0.065em]">
            Vessel trajectory
            <br />
            <span className="text-[#a6e5db]">
              intelligence.
            </span>
          </h1>

          <p className="mt-6 max-w-[750px] text-sm leading-8 text-[#90a9af]">
            Explore historical AIS positions and calculate future vessel
            positions at 5, 10 and 15-minute intervals. Predictions use
            the latest recorded observation in your selected dataset.
          </p>
        </div>

        <section className="mb-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                01 / DATA SOURCE
              </p>
              <h2 className="mt-2 text-xl font-medium">
                Select an uploaded dataset
              </h2>
            </div>

            <button
              type="button"
              onClick={() => void refreshDatasets()}
              disabled={datasetLoading}
              className="inline-flex items-center gap-2 border border-white/15 px-4 py-3 text-xs text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={datasetLoading ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          <select
            value={selectedDatasetId}
            onChange={(event) => {
              setSharedDatasetId(event.target.value);
              void selectDataset(event.target.value);
            }}
            disabled={datasetLoading}
            aria-label="Select uploaded AIS dataset"
            className="w-full border border-[#55747b]/60 bg-[#071319] px-4 py-4 text-sm text-[#e9f2f0] outline-none focus:border-[#a6e5db] disabled:opacity-50"
          >
            <option value="">Choose a dataset</option>
            {datasets.map((dataset) => (
              <option
                key={dataset.dataset_id}
                value={dataset.dataset_id}
              >
                {dataset.filename} ({dataset.validation.unique_vessels} vessels)
              </option>
            ))}
          </select>

          {datasetError && (
            <p
              role="alert"
              className="mt-4 flex items-center gap-2 text-sm text-[#e5a59c]"
            >
              <AlertCircle size={16} />
              {datasetError}
            </p>
          )}

          {!datasetLoading &&
            datasets.length === 0 &&
            !datasetError && (
              <p className="mt-4 text-sm text-[#91aab0]">
                No uploaded datasets were found.{" "}
                <Link
                  href="/workspace"
                  className="text-[#a6e5db] underline underline-offset-4"
                >
                  Upload a CSV first
                </Link>
                .
              </p>
            )}

          {selectedDataset && (
            <div className="mt-5 flex flex-wrap gap-6 text-xs text-[#91aab0]">
              <span className="flex items-center gap-2">
                <Database size={14} className="text-[#a6e5db]" />
                {formatNumber(selectedDataset.validation.valid_rows)} valid rows
              </span>
              <span className="flex items-center gap-2">
                <Ship size={14} className="text-[#a6e5db]" />
                {formatNumber(selectedDataset.validation.unique_vessels)} vessels
              </span>
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-7 xl:grid-cols-[310px_minmax(0,1fr)]">
          <section className="flex min-h-[580px] flex-col border border-white/10 bg-[#0b1920] p-5 sm:p-6">
            <div className="mb-6">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                02 / VESSEL DIRECTORY
              </p>
              <h2 className="mt-3 text-xl font-medium">
                Select a vessel
              </h2>
            </div>

            <div className="relative mb-5">
              <Search
                size={16}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#86a1a7]"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                disabled={!selectedDatasetId || vesselLoading}
                placeholder="Search vessel ID..."
                aria-label="Search vessel IDs"
                className="w-full border border-white/15 bg-[#071319] py-3 pl-11 pr-4 text-sm outline-none placeholder:text-[#718d94] focus:border-[#a6e5db] disabled:opacity-50"
              />
            </div>

            <p className="mb-4 text-xs text-[#829ba2]">
              {vesselLoading
                ? "Loading vessels..."
                : `${formatNumber(filteredVessels.length)} vessels displayed`}
            </p>

            {vesselError && (
              <p
                role="alert"
                className="mb-5 text-xs leading-6 text-[#e5a59c]"
              >
                {vesselError}
              </p>
            )}

            {vesselLoading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-xs text-[#91abb1]">
                <LoaderCircle
                  size={17}
                  className="animate-spin text-[#a6e5db]"
                />
                Loading...
              </div>
            ) : filteredVessels.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-3 text-center text-sm leading-7 text-[#8ca4aa]">
                {selectedDatasetId
                  ? "No matching vessel IDs."
                  : "Select a dataset to load its vessels."}
              </div>
            ) : (
              <div className="max-h-[540px] flex-1 space-y-2 overflow-y-auto pr-1">
                {filteredVessels.map((vessel) => (
                  <button
                    key={vessel.vessel_id}
                    type="button"
                    onClick={() =>
                      void loadVesselTrajectory(
                        selectedDatasetId,
                        vessel.vessel_id
                      )
                    }
                    className={`flex w-full items-center justify-between gap-3 border px-4 py-4 text-left transition-colors ${
                      selectedVesselId === vessel.vessel_id
                        ? "border-[#a6e5db]/60 bg-[#a6e5db]/5"
                        : "border-white/10 bg-[#071319] hover:border-[#6b9795]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#e9f2f0]">
                        Vessel {vessel.vessel_id}
                      </p>
                      <p className="mt-2 text-xs text-[#819ba2]">
                        {vessel.speed.toFixed(2)} knots
                      </p>
                    </div>

                    <Navigation
                      size={17}
                      className="shrink-0 text-[#a6e5db]"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="min-w-0 border border-white/10 bg-[#0b1920] p-5 sm:p-7">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                  03 / MARITIME VISUALIZATION
                </p>

                <h2 className="mt-3 text-xl font-medium">
                  {selectedVesselId
                    ? `Vessel ${selectedVesselId} route`
                    : "Historical and predicted route"}
                </h2>
              </div>

              {activePrediction && (
                <span className="inline-flex items-center gap-2 border border-[#a6e5db]/25 px-3 py-2 text-xs text-[#a6e5db]">
                  <CheckCircle2 size={15} />
                  Forecast generated
                </span>
              )}
            </div>

            {trajectoryError && (
              <div
                role="alert"
                className="mb-5 flex items-center gap-3 border border-[#e5a59c]/30 p-4 text-sm text-[#e5a59c]"
              >
                <AlertCircle size={17} />
                {trajectoryError}
              </div>
            )}

            {trajectoryLoading ? (
              <div className="flex h-[480px] items-center justify-center gap-3 border border-white/10 bg-[#071319] text-sm text-[#90acb0] lg:h-[570px]">
                <LoaderCircle
                  size={19}
                  className="animate-spin text-[#a6e5db]"
                />
                Loading vessel trajectory and predictions...
              </div>
            ) : activeTrajectory && activePrediction ? (
              <TrajectoryMap
                key={`${selectedDatasetId}-${selectedVesselId}`}
                historicalPositions={activeTrajectory.trajectory}
                predictedPositions={activePrediction.predictions}
                vesselId={activeTrajectory.vessel_id}
              />
            ) : (
              <div className="flex h-[480px] flex-col items-center justify-center border border-dashed border-white/10 bg-[#071319] px-5 text-center lg:h-[570px]">
                <Route
                  size={39}
                  strokeWidth={1.2}
                  className="text-[#789aa0]"
                />
                <p className="mt-5 max-w-[340px] text-sm leading-7 text-[#92aab0]">
                  Select an uploaded dataset and vessel to display
                  historical observations and predicted movement.
                </p>
              </div>
            )}

            {activeTrajectory && activePrediction && (
              <div className="mt-5 flex flex-wrap gap-x-7 gap-y-3 text-xs text-[#8fa8ae]">
                <span>
                  Historical positions:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    {formatNumber(activeTrajectory.total_positions)}
                  </strong>
                </span>

                <span>
                  Displayed:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    {formatNumber(activeTrajectory.returned_positions)}
                  </strong>
                </span>

                <span>
                  Prediction:{" "}
                  <strong className="font-medium text-[#e9f2f0]">
                    15 minutes
                  </strong>
                </span>
              </div>
            )}
          </section>
        </div>

        {activePrediction && activeTrajectory && !trajectoryLoading && (
          <>
            <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="border border-white/10 bg-[#0c1b22] p-5">
                <p className="flex items-center gap-2 text-[11px] text-[#8fa9ae]">
                  <Ship size={15} className="text-[#a6e5db]" />
                  Vessel ID
                </p>
                <p className="mt-4 text-2xl font-medium">
                  {activePrediction.vessel_id}
                </p>
              </div>

              <div className="border border-white/10 bg-[#0c1b22] p-5">
                <p className="flex items-center gap-2 text-[11px] text-[#8fa9ae]">
                  <Activity size={15} className="text-[#a6e5db]" />
                  Latest speed
                </p>
                <p className="mt-4 text-2xl font-medium">
                  {activePrediction.speed_knots.toFixed(2)}
                  <span className="ml-2 text-sm text-[#8ca6ab]">
                    kn
                  </span>
                </p>
              </div>

              <div className="border border-white/10 bg-[#0c1b22] p-5">
                <p className="flex items-center gap-2 text-[11px] text-[#8fa9ae]">
                  <Compass size={15} className="text-[#a6e5db]" />
                  Latest course
                </p>
                <p className="mt-4 text-2xl font-medium">
                  {activePrediction.course_degrees.toFixed(2)}°
                </p>
              </div>

              <div className="border border-white/10 bg-[#0c1b22] p-5">
                <p className="flex items-center gap-2 text-[11px] text-[#8fa9ae]">
                  <Clock3 size={15} className="text-[#a6e5db]" />
                  Forecast intervals
                </p>
                <p className="mt-4 text-2xl font-medium">
                  {activePrediction.predictions.length}
                </p>
              </div>
            </div>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                04 / FORECAST RESULTS
              </p>

              <h2 className="mt-3 text-2xl font-medium">
                Predicted vessel positions
              </h2>

              <p className="mt-3 text-sm leading-7 text-[#90a9af]">
                The forecast starts from the latest recorded AIS
                observation and assumes constant speed and course.
              </p>

              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-[#8da8ae]">
                      <th className="px-3 py-4 font-medium">
                        Forecast
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Timestamp
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Latitude
                      </th>
                      <th className="px-3 py-4 font-medium">
                        Longitude
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {activePrediction.predictions.map((point) => (
                      <tr
                        key={point.minutes_ahead}
                        className="border-b border-white/10 text-[#d4e5e1]"
                      >
                        <td className="px-3 py-5 font-medium text-[#a6e5db]">
                          +{point.minutes_ahead} min
                        </td>
                        <td className="px-3 py-5">
                          {formatDate(point.timestamp)}
                        </td>
                        <td className="px-3 py-5">
                          {point.latitude.toFixed(8)}
                        </td>
                        <td className="px-3 py-5">
                          {point.longitude.toFixed(8)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-7 border-t border-white/10 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#819ba2]">
                      Reference observation
                    </p>
                    <p className="mt-2 text-sm">
                      {formatDate(activePrediction.reference_timestamp)}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs text-[#819ba2]">
                      Prediction method
                    </p>
                    <p className="mt-2 text-sm text-[#a6e5db]">
                      Constant-velocity geodesic
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-7 border border-white/10 bg-[#0b1920] p-6 sm:p-8">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#a6e5db]">
                05 / LATEST AIS OBSERVATION
              </p>

              <h2 className="mt-3 text-xl font-medium">
                Reference position
              </h2>

              <div className="mt-6 grid gap-5 text-sm sm:grid-cols-3">
                <div>
                  <p className="text-xs text-[#829ca3]">
                    Latitude
                  </p>
                  <p className="mt-2">
                    {latest?.latitude.toFixed(8)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#829ca3]">
                    Longitude
                  </p>
                  <p className="mt-2">
                    {latest?.longitude.toFixed(8)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#829ca3]">
                    Heading
                  </p>
                  <p className="mt-2">
                    {latest?.heading == null
                      ? "Unavailable"
                      : `${latest.heading.toFixed(2)}°`}
                  </p>
                </div>
              </div>
            </section>

            <div className="mt-7 flex items-start gap-3 border border-white/10 bg-[#0b1920] p-5 text-xs leading-7 text-[#8fa8ae]">
              <AlertCircle
                size={18}
                className="mt-1 shrink-0 text-[#a6e5db]"
              />
              <p>{activePrediction.disclaimer}</p>
            </div>
          </>
        )}

        <div className="mt-12 flex flex-wrap items-center justify-between gap-5 border-t border-white/10 pt-7">
          <p className="max-w-[800px] text-xs leading-7 text-[#819ba2]">
            Historical vessel data is loaded from the selected workspace
            dataset. Forecasts are baseline estimates, not verified
            navigational routes or live collision-avoidance guidance.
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
