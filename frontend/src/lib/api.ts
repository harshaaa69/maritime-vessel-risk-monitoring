
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export interface MonitoringSummary {
  total_positions: number;
  unique_vessels: number;
  average_speed: number;
  maximum_speed: number;
  start_time: string | null;
  end_time: string | null;
}

export interface VesselPosition {
  vessel_id: number;
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  heading: number | null;
  timestamp: string;
}

export interface VesselPositionList {
  vessels: VesselPosition[];
}

export interface TrajectoryPoint {
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  heading: number | null;
  timestamp: string;
}

export interface VesselTrajectory {
  vessel_id: number;
  total_positions: number;
  average_speed: number;
  maximum_speed: number;
  start_time: string | null;
  end_time: string | null;
  trajectory: TrajectoryPoint[];
}

export interface PredictedPosition {
  minutes_ahead: number;
  timestamp: string;
  latitude: number;
  longitude: number;
}

export interface PredictionReferenceObservation {
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  heading: number | null;
  timestamp: string;
}

export interface VesselPrediction {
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
  predictions: PredictedPosition[];
  source: string;
  prediction_type: string;
  historical_positions_available: number;
  reference_observation: PredictionReferenceObservation;
  disclaimer: string;
}

export interface AnomalyRecord {
  vessel_id: number;
  timestamp: string;
  latitude: number;
  longitude: number;
  speed: number;
  course_change: number;
  absolute_speed_change: number;
  anomaly_score: number;
}

export interface AnomalySummary {
  total_records: number;
  normal_records: number;
  anomaly_records: number;
  vessels_with_anomalies: number;
  anomaly_percentage: number;
  top_anomalies: AnomalyRecord[];
}

export interface CollisionEvent {
  proximity_event_id: number;
  vessel_id1: number;
  vessel_id2: number;
  event_time: string;
  assessment_status: string;
  assessment_reason: string;
  time_gap_vessel1_minutes: number | null;
  time_gap_vessel2_minutes: number | null;
  current_distance_nm: number | null;
  dcpa_nm: number | null;
  tcpa_minutes: number | null;
  motion_status: string | null;
  relative_speed_mps: number | null;
  risk_level: string | null;
  risk_score: number | null;
}

export interface CollisionSummary {
  total_events: number;
  source_events: number;
  evaluated_events: number;
  skipped_events: number;
  insufficient_data_events: number;
  high_risk: number;
  medium_risk: number;
  low_risk: number;
  results_file: string;
  events: CollisionEvent[];
}

export interface AlertSourceStatus {
  anomaly_results_available: boolean;
  collision_results_available: boolean;
}

export interface AlertSummary {
  total_alerts: number;
  anomaly_alerts: number;
  collision_alerts: number;
  high_severity: number;
  medium_severity: number;
  review_required: number;
  affected_vessels: number;
  source_status: AlertSourceStatus;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  endpoint: string,
  signal?: AbortSignal
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      "Unable to connect to the maritime monitoring backend.",
      0
    );
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;

    try {
      const errorData: unknown = await response.json();

      if (
        typeof errorData === "object" &&
        errorData !== null &&
        "detail" in errorData
      ) {
        const detail = errorData.detail;

        if (typeof detail === "string") {
          message = detail;
        }
      }
    } catch {
      message = `Request failed with status ${response.status}`;
    }

    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

function validateLimit(
  limit: number,
  maximum: number
): number {
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > maximum
  ) {
    throw new RangeError(
      `Limit must be an integer between 1 and ${maximum}.`
    );
  }

  return limit;
}

export function getMonitoringSummary(
  signal?: AbortSignal
): Promise<MonitoringSummary> {
  return request<MonitoringSummary>(
    "/monitoring/summary",
    signal
  );
}

export function getVesselPositions(
  limit = 100,
  signal?: AbortSignal
): Promise<VesselPositionList> {
  const validatedLimit = validateLimit(limit, 1000);

  return request<VesselPositionList>(
    `/monitoring/vessels?limit=${validatedLimit}`,
    signal
  );
}

export function getVesselTrajectory(
  vesselId: number,
  limit = 500,
  signal?: AbortSignal
): Promise<VesselTrajectory> {
  if (!Number.isSafeInteger(vesselId) || vesselId < 1) {
    throw new RangeError(
      "Vessel ID must be a positive integer."
    );
  }

  const validatedLimit = validateLimit(limit, 1000);

  return request<VesselTrajectory>(
    `/monitoring/vessels/${vesselId}/trajectory?limit=${validatedLimit}`,
    signal
  );
}

export function getVesselPrediction(
  vesselId: number,
  horizonMinutes = 15,
  stepMinutes = 5,
  signal?: AbortSignal
): Promise<VesselPrediction> {
  if (!Number.isSafeInteger(vesselId) || vesselId < 1) {
    throw new RangeError(
      "Vessel ID must be a positive integer."
    );
  }

  if (
    !Number.isInteger(horizonMinutes) ||
    horizonMinutes < 1 ||
    horizonMinutes > 60
  ) {
    throw new RangeError(
      "Prediction horizon must be between 1 and 60 minutes."
    );
  }

  if (
    !Number.isInteger(stepMinutes) ||
    stepMinutes < 1 ||
    stepMinutes > horizonMinutes
  ) {
    throw new RangeError(
      "Prediction interval must be between 1 minute and the prediction horizon."
    );
  }

  const params = new URLSearchParams({
    horizon_minutes: String(horizonMinutes),
    step_minutes: String(stepMinutes),
  });

  return request<VesselPrediction>(
    `/predictions/vessels/${vesselId}?${params.toString()}`,
    signal
  );
}

export function getAnomalySummary(
  signal?: AbortSignal
): Promise<AnomalySummary> {
  return request<AnomalySummary>(
    "/anomalies/summary",
    signal
  );
}

export function getCollisionSummary(
  signal?: AbortSignal
): Promise<CollisionSummary> {
  return request<CollisionSummary>(
    "/collisions/summary",
    signal
  );
}

export function getAlertSummary(
  signal?: AbortSignal
): Promise<AlertSummary> {
  return request<AlertSummary>(
    "/alerts/summary",
    signal
  );
}
