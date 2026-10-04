import type { Metadata } from "next";

import "leaflet/dist/leaflet.css";
import "./globals.css";


export const metadata: Metadata = {
  title: "Maritime Vessel Risk Monitoring",
  description:
    "Vessel route anomaly and collision risk monitoring system"
};


export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
    >
      <body>
        {children}
      </body>
    </html>
  );
}