
"use client";

import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

export interface VesselPosition {
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  heading: number | null;
  timestamp: string;
}

export interface PredictedPosition {
  minutes_ahead: number;
  timestamp: string;
  latitude: number;
  longitude: number;
}

interface TrajectoryMapProps {
  historicalPositions: VesselPosition[];
  predictedPositions: PredictedPosition[];
  vesselId: number;
}

const BASE_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";

const REFERENCE_TILES =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}";

function MapBounds({
  historicalPositions,
  predictedPositions,
}: {
  historicalPositions: VesselPosition[];
  predictedPositions: PredictedPosition[];
}) {
  const map = useMap();

  useEffect(() => {
    const points: [number, number][] = [
      ...historicalPositions.map(
        (point): [number, number] => [
          point.latitude,
          point.longitude,
        ]
      ),
      ...predictedPositions.map(
        (point): [number, number] => [
          point.latitude,
          point.longitude,
        ]
      ),
    ];

    if (points.length === 0) {
      return;
    }

    if (points.length === 1) {
      map.setView(points[0], 12);
      return;
    }

    map.fitBounds(points, {
      padding: [45, 45],
      maxZoom: 12,
      animate: false,
    });
  }, [map, historicalPositions, predictedPositions]);

  return null;
}

export default function TrajectoryMap({
  historicalPositions,
  predictedPositions,
  vesselId,
}: TrajectoryMapProps) {
  if (historicalPositions.length === 0) {
    return (
      <div className="flex h-[480px] items-center justify-center bg-[#071319] text-sm text-[#8fa8ad]">
        No historical positions are available for this vessel.
      </div>
    );
  }

  const historicalPath: [number, number][] =
    historicalPositions.map((point) => [
      point.latitude,
      point.longitude,
    ]);

  const latest = historicalPositions[
    historicalPositions.length - 1
  ];

  const forecastPath: [number, number][] = [
    [latest.latitude, latest.longitude],
    ...predictedPositions.map(
      (point): [number, number] => [
        point.latitude,
        point.longitude,
      ]
    ),
  ];

  return (
    <div className="relative h-[480px] w-full overflow-hidden border border-white/10 bg-[#071319] lg:h-[570px]">
      <MapContainer
        center={[latest.latitude, latest.longitude]}
        zoom={10}
        zoomControl
        scrollWheelZoom
        className="h-full w-full"
        style={{ background: "#071319" }}
      >
        <TileLayer
          url={BASE_TILES}
          attribution="Tiles © Esri"
          maxZoom={16}
        />

        <TileLayer
          url={REFERENCE_TILES}
          maxZoom={16}
        />

        <MapBounds
          historicalPositions={historicalPositions}
          predictedPositions={predictedPositions}
        />

        {historicalPath.length > 1 && (
          <Polyline
            positions={historicalPath}
            pathOptions={{
              color: "#71b7c6",
              weight: 3,
              opacity: 0.9,
            }}
          />
        )}

        {forecastPath.length > 1 && (
          <Polyline
            positions={forecastPath}
            pathOptions={{
              color: "#a6e5db",
              weight: 3,
              opacity: 1,
              dashArray: "7 9",
            }}
          />
        )}

        <CircleMarker
          center={[
            historicalPositions[0].latitude,
            historicalPositions[0].longitude,
          ]}
          radius={5}
          pathOptions={{
            color: "#71b7c6",
            fillColor: "#71b7c6",
            fillOpacity: 1,
            weight: 2,
          }}
        >
          <Tooltip>
            First displayed observation
          </Tooltip>
        </CircleMarker>

        <CircleMarker
          center={[latest.latitude, latest.longitude]}
          radius={8}
          pathOptions={{
            color: "#e7fff8",
            fillColor: "#a6e5db",
            fillOpacity: 1,
            weight: 2,
          }}
        >
          <Tooltip>
            Vessel {vesselId}
            <br />
            Latest recorded observation
            <br />
            Speed: {latest.speed.toFixed(2)} knots
            <br />
            Course: {latest.course.toFixed(2)}°
          </Tooltip>
        </CircleMarker>

        {predictedPositions.map((point) => (
          <CircleMarker
            key={`${point.minutes_ahead}-${point.timestamp}`}
            center={[point.latitude, point.longitude]}
            radius={5}
            pathOptions={{
              color: "#a6e5db",
              fillColor: "#071319",
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Tooltip>
              +{point.minutes_ahead} minutes
              <br />
              Predicted position
              <br />
              {point.latitude.toFixed(6)},{" "}
              {point.longitude.toFixed(6)}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>

      <div className="pointer-events-none absolute bottom-5 left-5 z-[500] border border-white/10 bg-[#071319]/95 p-4">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#b8d0ce]">
          Route legend
        </p>

        <div className="space-y-3 text-xs text-[#c4d8d6]">
          <div className="flex items-center gap-3">
            <span className="h-[3px] w-7 bg-[#71b7c6]" />
            Historical track
          </div>

          <div className="flex items-center gap-3">
            <span className="w-7 border-t-2 border-dashed border-[#a6e5db]" />
            Predicted route
          </div>

          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full border border-white bg-[#a6e5db]" />
            Last recorded position
          </div>
        </div>
      </div>
    </div>
  );
}
