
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

function validateLimit(limit: number, maximum: number): number {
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
