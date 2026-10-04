"use client";

import {
  MapContainer,
  TileLayer,
  ZoomControl
} from "react-leaflet";


export default function MaritimeMap() {
  return (
    <MapContainer
      center={[12.5, 75.5]}
      zoom={5}
      scrollWheelZoom
      zoomControl={false}
      style={{
        height: "100%",
        minHeight: "460px",
        width: "100%"
      }}
    >
      <ZoomControl position="bottomright" />

      <TileLayer
        attribution="&copy; OpenStreetMap contributors"
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
    </MapContainer>
  );
}