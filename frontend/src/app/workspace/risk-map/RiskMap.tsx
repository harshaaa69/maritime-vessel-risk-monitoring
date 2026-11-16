
"use client";

import { useEffect, useMemo, useRef } from "react";
import type * as Leaflet from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapAnomaly {
  vessel_id: number;
  timestamp: string;
  latitude: number;
  longitude: number;
  anomaly_score: number;
}

export interface MapEncounter {
  vessel_id1: number;
  vessel_id2: number;
  event_time: string;
  risk_level: "High" | "Medium" | "Low";
  current_distance_nm: number;
  dcpa_nm: number;
  tcpa_minutes: number;
  vessel_1: {
    lat: number;
    lon: number;
  };
  vessel_2: {
    lat: number;
    lon: number;
  };
}

interface RiskMapProps {
  anomalies: MapAnomaly[];
  encounters: MapEncounter[];
  showAnomalies: boolean;
  showCollisions: boolean;
  riskFilter: "All" | "High" | "Medium" | "Low";
}

const RISK_COLORS = {
  High: "#f1a398",
  Medium: "#e9c784",
  Low: "#a6e5db",
};

export default function RiskMap({
  anomalies,
  encounters,
  showAnomalies,
  showCollisions,
  riskFilter,
}: RiskMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const visibleAnomalies = useMemo(
    () => (showAnomalies ? anomalies : []),
    [anomalies, showAnomalies]
  );

  const visibleEncounters = useMemo(
    () =>
      showCollisions
        ? encounters.filter(
            (encounter) =>
              riskFilter === "All" ||
              encounter.risk_level === riskFilter
          )
        : [],
    [encounters, showCollisions, riskFilter]
  );

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    let disposed = false;
    let map: Leaflet.Map | null = null;

    const initialize = async () => {
      const L = await import("leaflet");

      if (disposed || !containerRef.current) {
        return;
      }

      map = L.map(container, {
        zoomControl: true,
        attributionControl: true,
        preferCanvas: true,
      });

      map.setView([0, 0], 2);

      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        {
          attribution:
            "Tiles © Esri, HERE, Garmin, FAO, NOAA, USGS",
          maxZoom: 16,
        }
      ).addTo(map);

      const bounds: Leaflet.LatLngExpression[] = [];

      for (const anomaly of visibleAnomalies) {
        if (
          !Number.isFinite(anomaly.latitude) ||
          !Number.isFinite(anomaly.longitude) ||
          Math.abs(anomaly.latitude) > 90 ||
          Math.abs(anomaly.longitude) > 180
        ) {
          continue;
        }

        const position: Leaflet.LatLngExpression = [
          anomaly.latitude,
          anomaly.longitude,
        ];

        L.circleMarker(position, {
          radius: 6,
          color: "#eec09b",
          fillColor: "#eec09b",
          fillOpacity: 0.85,
          weight: 1.5,
        })
          .bindPopup(
            `<div style="min-width:190px">
              <strong>Vessel anomaly</strong>
              <p>Vessel: ${anomaly.vessel_id}</p>
              <p>Score: ${anomaly.anomaly_score.toFixed(6)}</p>
              <p>Latitude: ${anomaly.latitude.toFixed(5)}</p>
              <p>Longitude: ${anomaly.longitude.toFixed(5)}</p>
            </div>`
          )
          .addTo(map);

        bounds.push(position);
      }

      for (const encounter of visibleEncounters) {
        const first = encounter.vessel_1;
        const second = encounter.vessel_2;

        if (
          !Number.isFinite(first.lat) ||
          !Number.isFinite(first.lon) ||
          !Number.isFinite(second.lat) ||
          !Number.isFinite(second.lon) ||
          Math.abs(first.lat) > 90 ||
          Math.abs(second.lat) > 90 ||
          Math.abs(first.lon) > 180 ||
          Math.abs(second.lon) > 180
        ) {
          continue;
        }

        const color = RISK_COLORS[encounter.risk_level];

        const firstPosition: Leaflet.LatLngExpression = [
          first.lat,
          first.lon,
        ];

        const secondPosition: Leaflet.LatLngExpression = [
          second.lat,
          second.lon,
        ];

        const popup = `
          <div style="min-width:210px">
            <strong>${encounter.risk_level} risk encounter</strong>
            <p>Vessels: ${encounter.vessel_id1} / ${encounter.vessel_id2}</p>
            <p>Separation: ${encounter.current_distance_nm.toFixed(4)} NM</p>
            <p>DCPA: ${encounter.dcpa_nm.toFixed(4)} NM</p>
            <p>TCPA: ${encounter.tcpa_minutes.toFixed(2)} min</p>
          </div>
        `;

        L.polyline(
          [firstPosition, secondPosition],
          {
            color,
            opacity: 0.85,
            weight: 2,
            dashArray: "5 5",
          }
        )
          .bindPopup(popup)
          .addTo(map);

        for (const position of [
          firstPosition,
          secondPosition,
        ]) {
          L.circleMarker(position, {
            radius: 7,
            color,
            fillColor: color,
            fillOpacity: 0.9,
            weight: 2,
          })
            .bindPopup(popup)
            .addTo(map);

          bounds.push(position);
        }
      }

      if (bounds.length > 0) {
        map.fitBounds(L.latLngBounds(bounds), {
          padding: [35, 35],
          maxZoom: 12,
        });
      }

      requestAnimationFrame(() => {
        if (!disposed && map) {
          map.invalidateSize();
        }
      });
    };

    void initialize();

    return () => {
      disposed = true;

      if (map) {
        map.remove();
        map = null;
      }
    };
  }, [visibleAnomalies, visibleEncounters]);

  return (
    <div className="relative">
      <div
        ref={containerRef}
        aria-label="Maritime anomaly and collision risk map"
        className="h-[480px] w-full bg-[#071319] lg:h-[650px]"
      />

      <div className="pointer-events-none absolute bottom-7 left-4 z-[400] border border-white/10 bg-[#071319]/95 px-4 py-3 text-[11px] text-[#d6e6e3]">
        <p className="mb-2 font-medium">Map legend</p>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#eec09b]" />
            Anomaly observation
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#f1a398]" />
            High collision risk
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#e9c784]" />
            Medium collision risk
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#a6e5db]" />
            Low collision risk
          </div>
        </div>
      </div>
    </div>
  );
}
