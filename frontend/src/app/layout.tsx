
import type { Metadata, Viewport } from "next";
import { DM_Sans, Manrope } from "next/font/google";
import "./globals.css";
import "./nava-responsive.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "NAVA | Maritime Intelligence",
    template: "%s | NAVA",
  },
  description:
    "NAVA is a maritime intelligence platform for vessel movement monitoring, route anomaly detection, and collision risk assessment using historical AIS data.",
  applicationName: "NAVA Maritime Intelligence",
  keywords: [
    "Maritime Intelligence",
    "Vessel Monitoring",
    "AIS Data",
    "Anomaly Detection",
    "Collision Risk",
    "DCPA",
    "TCPA",
    "Maritime Safety",
  ],
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#071015",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={`${dmSans.variable} ${manrope.variable}`}>
        {children}
      </body>
    </html>
  );
}
