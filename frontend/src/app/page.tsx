"use client";

import {
  Activity,
  AlertTriangle,
  Anchor,
  Database,
  Map,
  Radar,
  Route,
  ShieldCheck
} from "lucide-react";
import { useEffect, useState } from "react";

import MaritimeMapLoader from "@/components/MaritimeMapLoader";
import { getBackendHealth } from "@/lib/api";


type BackendStatus =
  | "checking"
  | "connected"
  | "offline";


export default function Home() {
  const [
    backendStatus,
    setBackendStatus
  ] = useState<BackendStatus>(
    "checking"
  );

  useEffect(() => {
    async function checkBackend() {
      try {
        await getBackendHealth();

        setBackendStatus(
          "connected"
        );
      } catch {
        setBackendStatus(
          "offline"
        );
      }
    }

    checkBackend();
  }, []);

  return (
    <main className="min-h-screen bg-[#07101f] text-slate-100">
      <div className="mx-auto max-w-[1600px] px-6 py-6">
        <header className="flex flex-col gap-5 border-b border-slate-800 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
                <Anchor size={22} />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-400">
                  Maritime Intelligence Platform
                </p>

                <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                  Vessel Route & Collision Risk Monitoring
                </h1>
              </div>
            </div>

            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
              AIS-based vessel trajectory analysis,
              route anomaly detection, proximity monitoring,
              and collision-risk assessment.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3">
            <div
              className={`h-2.5 w-2.5 rounded-full ${
                backendStatus === "connected"
                  ? "bg-emerald-400"
                  : backendStatus === "checking"
                  ? "bg-amber-400"
                  : "bg-red-400"
              }`}
            />

            <div>
              <p className="text-xs text-slate-500">
                Backend Connection
              </p>

              <p className="text-sm font-medium">
                {backendStatus === "connected" &&
                  "Connected"}

                {backendStatus === "checking" &&
                  "Checking..."}

                {backendStatus === "offline" &&
                  "Offline"}
              </p>
            </div>
          </div>
        </header>

        <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard
            icon={<Radar size={20} />}
            title="Tracked Vessels"
            value="213"
            subtitle="AIS vessels identified"
          />

          <StatCard
            icon={<Database size={20} />}
            title="AIS Records"
            value="4,658"
            subtitle="Position messages processed"
          />

          <StatCard
            icon={<Route size={20} />}
            title="Trajectory Analysis"
            value="Active"
            subtitle="Movement patterns monitored"
          />

          <StatCard
            icon={<ShieldCheck size={20} />}
            title="Collision Risk"
            value="Active"
            subtitle="CPA-based risk assessment"
          />
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2.3fr)_minmax(320px,0.7fr)]">
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-2xl shadow-black/20">
            <div className="flex flex-col gap-4 border-b border-slate-800 px-6 py-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Map
                    size={18}
                    className="text-cyan-400"
                  />

                  <h2 className="text-lg font-semibold">
                    Maritime Operations Map
                  </h2>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Vessel routes, anomalies and collision-risk
                  events will be visualized here.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <StatusPill
                  label="Normal Vessel"
                  dotClass="bg-cyan-400"
                />

                <StatusPill
                  label="Anomaly"
                  dotClass="bg-amber-400"
                />

                <StatusPill
                  label="High Risk"
                  dotClass="bg-red-400"
                />
              </div>
            </div>

            <div className="min-h-[460px]">
              <MaritimeMapLoader />
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-center gap-2">
                <Activity
                  size={18}
                  className="text-cyan-400"
                />

                <h2 className="text-base font-semibold">
                  System Status
                </h2>
              </div>

              <div className="mt-5 space-y-4">
                <ModuleRow
                  name="AIS Processing"
                  status="Ready"
                />

                <ModuleRow
                  name="Trajectory Engine"
                  status="Ready"
                />

                <ModuleRow
                  name="Feature Engineering"
                  status="Ready"
                />

                <ModuleRow
                  name="Anomaly Detection"
                  status="Ready"
                />

                <ModuleRow
                  name="Collision Engine"
                  status="Ready"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  size={18}
                  className="text-amber-400"
                />

                <h2 className="text-base font-semibold">
                  Operational Alerts
                </h2>
              </div>

              <div className="mt-5 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-300">
                  No alerts loaded yet
                </p>

                <p className="mt-2 text-xs leading-5 text-slate-600">
                  Anomaly and collision-risk events
                  will appear here once the backend
                  data endpoints are connected.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}


function StatCard({
  icon,
  title,
  value,
  subtitle
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
          {icon}
        </div>

        <span className="text-[11px] uppercase tracking-wider text-slate-600">
          Live System
        </span>
      </div>

      <p className="mt-5 text-sm text-slate-400">
        {title}
      </p>

      <p className="mt-2 text-3xl font-semibold tracking-tight">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-500">
        {subtitle}
      </p>
    </div>
  );
}


function ModuleRow({
  name,
  status
}: {
  name: string;
  status: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-slate-800 pb-3 last:border-0 last:pb-0">
      <span className="text-sm text-slate-300">
        {name}
      </span>

      <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400">
        {status}
      </span>
    </div>
  );
}


function StatusPill({
  label,
  dotClass
}: {
  label: string;
  dotClass: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-slate-400">
      <span
        className={`h-2 w-2 rounded-full ${dotClass}`}
      />

      {label}
    </div>
  );
}