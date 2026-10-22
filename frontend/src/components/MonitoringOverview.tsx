
"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Database,
  Gauge,
  RefreshCw,
  Ship,
  WifiOff,
} from "lucide-react";
import {
  getMonitoringSummary,
  type MonitoringSummary,
} from "@/lib/api";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatDate(value: string | null): string {
  if (!value) {
    return "Unavailable";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function MetricCard({
  number,
  label,
  value,
  unit,
  index,
}: {
  number: string;
  label: string;
  value: string;
  unit?: string;
  index: number;
}) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.65,
        delay: reducedMotion ? 0 : index * 0.09,
      }}
      className="group relative flex min-h-[225px] flex-col justify-between border-t border-white/20 px-1 py-7 transition-colors duration-300 hover:border-[#a6e5db]/70"
    >
      <div className="flex items-start justify-between">
        <span className="text-[10px] tracking-[0.18em] text-[#90a7ad]">
          / {number}
        </span>

        <ArrowUpRight
          size={17}
          strokeWidth={1.3}
          className="text-[#75969d] transition-colors group-hover:text-[#a6e5db]"
        />
      </div>

      <div>
        <div className="flex flex-wrap items-baseline gap-2">
          <span
            className="text-[clamp(42px,4.8vw,75px)] leading-none font-medium tracking-[-0.075em] text-white"
            style={{
              fontFamily: "var(--font-manrope), sans-serif",
            }}
          >
            {value}
          </span>

          {unit && (
            <span className="text-[12px] text-[#a6e5db]">
              {unit}
            </span>
          )}
        </div>

        <p className="mt-5 text-[12px] font-medium tracking-[0.09em] text-[#a5b8bd] uppercase">
          {label}
        </p>
      </div>
    </motion.div>
  );
}

export default function MonitoringOverview() {
  const [summary, setSummary] = useState<MonitoringSummary | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();

    async function loadSummary() {
      try {
        const result = await getMonitoringSummary(
          controller.signal
        );

        if (!controller.signal.aborted) {
          setSummary(result);
          setError(null);
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setSummary(null);
          setError(
            caught instanceof Error
              ? caught.message
              : "Unable to load monitoring statistics."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadSummary();

    return () => controller.abort();
  }, [refreshKey]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setRefreshKey((current) => current + 1);
  };

  const metrics = summary
    ? [
        {
          number: "01",
          label: "AIS position records",
          value: formatNumber(summary.total_positions),
          icon: Database,
        },
        {
          number: "02",
          label: "Unique vessels",
          value: formatNumber(summary.unique_vessels),
          icon: Ship,
        },
        {
          number: "03",
          label: "Average recorded speed",
          value: summary.average_speed.toFixed(2),
          unit: "knots",
          icon: Activity,
        },
        {
          number: "04",
          label: "Maximum recorded speed",
          value: summary.maximum_speed.toFixed(2),
          unit: "knots",
          icon: Gauge,
        },
      ]
    : [];

  return (
    <section
      id="monitoring"
      aria-labelledby="monitoring-heading"
      className="relative overflow-hidden border-t border-white/10 bg-[#0c1920] py-28 sm:py-36 lg:py-44"
    >
      <div className="pointer-events-none absolute top-[-200px] right-[-200px] h-[600px] w-[600px] rounded-full bg-[#a6e5db]/[0.025] blur-[120px]" />

      <div className="container relative z-10">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 35 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.8 }}
          className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <span className="section-label">
              Vessel intelligence / Dataset overview
            </span>

            <h2
              id="monitoring-heading"
              className="mt-9 text-[clamp(45px,6.5vw,104px)] leading-[1.02] font-medium tracking-[-0.07em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              Every position
              <br />
              <span className="text-[#a6e5db]">
                tells a story.
              </span>
            </h2>
          </div>

          <div className="max-w-[380px]">
            <p className="text-[15px] leading-8 text-[#a4b7bd]">
              Explore the scale and coverage of the historical
              vessel observations analyzed by our maritime
              intelligence system.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <span
                className={`flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] uppercase ${
                  error
                    ? "text-[#e9a49f]"
                    : summary
                      ? "text-[#a6e5db]"
                      : "text-[#93a8ad]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    error
                      ? "bg-[#e9a49f]"
                      : summary
                        ? "bg-[#a6e5db]"
                        : "bg-[#93a8ad]"
                  }`}
                />
                {error
                  ? "Backend unavailable"
                  : summary
                    ? "Backend connected"
                    : "Checking backend"}
              </span>

              <button
                type="button"
                onClick={reload}
                disabled={loading}
                className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-[#d9e8e5] uppercase transition-colors hover:text-[#a6e5db] disabled:opacity-50"
              >
                <RefreshCw
                  size={14}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh data
              </button>
            </div>
          </div>
        </motion.div>

        {loading && (
          <div
            role="status"
            className="mt-20 grid gap-8 border-t border-white/15 pt-10 sm:grid-cols-2 lg:grid-cols-4"
          >
            {Array.from({ length: 4 }, (_, index) => (
              <div
                key={index}
                className="h-[180px] animate-pulse border-t border-white/10 pt-8"
              >
                <div className="h-12 w-36 bg-white/[0.07]" />
                <div className="mt-8 h-3 w-44 bg-white/[0.06]" />
              </div>
            ))}
            <span className="sr-only">
              Loading vessel monitoring statistics
            </span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-20 flex flex-col items-start gap-6 border border-[#e9a49f]/25 bg-[#e9a49f]/[0.035] px-8 py-10 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-5">
              <WifiOff
                size={27}
                strokeWidth={1.4}
                className="shrink-0 text-[#e9a49f]"
              />

              <div>
                <h3 className="text-xl font-medium tracking-[-0.03em]">
                  Monitoring data unavailable
                </h3>

                <p className="mt-3 max-w-[590px] text-[13px] leading-7 text-[#aab9be]">
                  {error} Confirm the FastAPI backend is running
                  at the configured API address.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={reload}
              className="button-secondary shrink-0"
            >
              Try again
              <ArrowRight size={16} />
            </button>
          </div>
        )}

        {!loading && summary && (
          <>
            <div className="mt-20 grid gap-x-10 gap-y-4 border-t border-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {metrics.map((metric, index) => (
                <MetricCard
                  key={metric.number}
                  number={metric.number}
                  label={metric.label}
                  value={metric.value}
                  unit={metric.unit}
                  index={index}
                />
              ))}
            </div>

            <div className="mt-14 grid gap-8 border-t border-white/15 pt-9 lg:grid-cols-[1fr_auto] lg:items-end">
              <div>
                <div className="flex items-center gap-3 text-[#a6e5db]">
                  <CalendarDays size={18} strokeWidth={1.4} />
                  <span className="text-[11px] font-semibold tracking-[0.17em] uppercase">
                    Observation period
                  </span>
                </div>

                <p className="mt-5 text-[clamp(22px,2.6vw,36px)] font-medium tracking-[-0.045em]">
                  {formatDate(summary.start_time)}
                  <span className="mx-3 text-[#68818a]">/</span>
                  {formatDate(summary.end_time)}
                </p>

                <p className="mt-4 text-[12px] leading-7 text-[#839da4]">
                  Historical dataset coverage. These values do
                  not represent real-time vessel positions.
                </p>
              </div>

              <span className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.12em] text-[#a6e5db] uppercase">
                Data retrieved from FastAPI
                <ArrowUpRight size={18} strokeWidth={1.4} />
              </span>
            </div>
          </>
        )}

        <div className="mt-20 flex items-center justify-between gap-6 border-t border-white/10 pt-7">
          <span className="text-[10px] tracking-[0.17em] text-[#7d969d] uppercase">
            NAVA / Monitoring intelligence
          </span>

          <span className="text-[10px] tracking-[0.12em] text-[#7d969d] uppercase">
            Historical AIS records
          </span>
        </div>
      </div>
    </section>
  );
}
