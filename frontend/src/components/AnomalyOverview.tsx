
"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Clock3,
  Compass,
  Crosshair,
  RefreshCw,
  RotateCcw,
  Ship,
} from "lucide-react";
import {
  getAnomalySummary,
  type AnomalySummary,
} from "@/lib/api";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  }).format(date) + " UTC";
}

function formatValue(value: number, digits = 2) {
  return Number.isFinite(value) ? value.toFixed(digits) : "N/A";
}

export default function AnomalyOverview() {
  const [summary, setSummary] = useState<AnomalySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnomalies() {
      try {
        const result = await getAnomalySummary(controller.signal);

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
              : "Unable to retrieve anomaly detection results."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadAnomalies();

    return () => controller.abort();
  }, [refreshKey]);

  const selected = useMemo(
    () => summary?.top_anomalies[selectedIndex] ?? null,
    [summary, selectedIndex]
  );

  const anomalyPercentage = summary
    ? Math.max(0, Math.min(100, summary.anomaly_percentage))
    : 0;

  const refresh = () => {
    setLoading(true);
    setError(null);
    setSelectedIndex(0);
    setRefreshKey((value) => value + 1);
  };

  return (
    <section
      id="anomalies"
      aria-labelledby="anomalies-heading"
      className="relative overflow-hidden border-t border-white/10 bg-[#0c1920] py-28 sm:py-36"
    >
      <div className="container">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.7 }}
          className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <span className="section-label">
              Intelligence / 01 / Movement Anomalies
            </span>

            <h2
              id="anomalies-heading"
              className="mt-9 text-[clamp(46px,6.3vw,100px)] leading-[1.02] font-medium tracking-[-0.07em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              Patterns that
              <br />
              <span className="text-[#a6e5db]">stand apart.</span>
            </h2>
          </div>

          <div className="max-w-[405px]">
            <p className="text-[15px] leading-8 text-[#a5b8bc]">
              Explore vessel observations flagged by our anomaly
              detection model, with supporting movement features
              from historical AIS data.
            </p>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="mt-7 inline-flex items-center gap-3 border-b border-[#a6e5db]/40 pb-2 text-[11px] font-semibold tracking-[0.13em] text-[#a6e5db] uppercase transition-colors hover:border-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh analysis
            </button>
          </div>
        </motion.div>

        {loading && (
          <div
            role="status"
            className="mt-20 grid min-h-[320px] gap-6 border-t border-white/10 pt-12 md:grid-cols-3"
          >
            {[0, 1, 2].map((index) => (
              <div key={index} className="animate-pulse">
                <div className="h-16 w-36 bg-white/[0.07]" />
                <div className="mt-6 h-3 w-40 bg-white/[0.05]" />
              </div>
            ))}
            <span className="sr-only">
              Loading anomaly detection results
            </span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-20 flex flex-col gap-6 border border-[#e8a6a0]/25 bg-[#e8a6a0]/[0.035] p-8 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4">
              <AlertCircle
                size={24}
                className="shrink-0 text-[#e8a6a0]"
              />

              <div>
                <h3 className="text-xl font-medium">
                  Anomaly analysis unavailable
                </h3>
                <p className="mt-3 text-sm leading-7 text-[#a8b9bd]">
                  {error}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refresh}
              className="shrink-0 border border-white/20 px-5 py-3 text-xs transition-colors hover:border-[#a6e5db]"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && summary && (
          <>
            <div className="mt-20 grid gap-8 border-t border-white/15 pt-9 md:grid-cols-3 lg:gap-14">
              <div>
                <p className="text-[11px] tracking-[0.15em] text-[#95aab0] uppercase">
                  Flagged observations
                </p>
                <p className="mt-6 text-[clamp(48px,5.4vw,86px)] leading-none font-medium tracking-[-0.075em] text-[#a6e5db]">
                  {formatNumber(summary.anomaly_records)}
                </p>
                <p className="mt-5 text-[13px] leading-7 text-[#849ba2]">
                  Records classified as anomalous
                </p>
              </div>

              <div>
                <p className="text-[11px] tracking-[0.15em] text-[#95aab0] uppercase">
                  Vessels with anomalies
                </p>
                <p className="mt-6 text-[clamp(48px,5.4vw,86px)] leading-none font-medium tracking-[-0.075em]">
                  {formatNumber(summary.vessels_with_anomalies)}
                </p>
                <p className="mt-5 text-[13px] leading-7 text-[#849ba2]">
                  Unique vessels with flagged records
                </p>
              </div>

              <div>
                <p className="text-[11px] tracking-[0.15em] text-[#95aab0] uppercase">
                  Anomaly rate
                </p>
                <p className="mt-6 text-[clamp(48px,5.4vw,86px)] leading-none font-medium tracking-[-0.075em]">
                  {formatValue(summary.anomaly_percentage)}
                  <span className="ml-1 text-[0.45em] text-[#a6e5db]">
                    %
                  </span>
                </p>
                <p className="mt-5 text-[13px] leading-7 text-[#849ba2]">
                  Share of analyzed observation records
                </p>
              </div>
            </div>

            <div className="mt-16 border-y border-white/15 py-9">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
                    Observation distribution
                  </p>
                  <p className="mt-3 text-[13px] text-[#9db1b6]">
                    {formatNumber(summary.total_records)} records
                    analyzed
                  </p>
                </div>

                <div className="flex flex-wrap gap-5 text-[12px] text-[#c1d1d1]">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 bg-[#486b72]" />
                    Normal: {formatNumber(summary.normal_records)}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 bg-[#a6e5db]" />
                    Anomalous: {formatNumber(summary.anomaly_records)}
                  </span>
                </div>
              </div>

              <div
                role="img"
                aria-label={`${formatValue(summary.anomaly_percentage)} percent of observations are anomalous`}
                className="mt-8 flex h-3 w-full overflow-hidden bg-[#486b72]"
              >
                <motion.div
                  initial={reducedMotion ? false : { width: 0 }}
                  whileInView={{ width: `${anomalyPercentage}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.1, ease: "easeOut" }}
                  className="h-full shrink-0 bg-[#a6e5db]"
                />
              </div>
            </div>

            <div className="mt-24">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <span className="section-label">
                    Observation explorer
                  </span>

                  <h3 className="mt-6 text-[clamp(32px,4vw,58px)] font-medium tracking-[-0.06em]">
                    Investigate unusual movements.
                  </h3>
                </div>

                <p className="max-w-[280px] text-[12px] leading-7 text-[#8ca4aa]">
                  Select a flagged observation to inspect
                  its underlying movement measurements.
                </p>
              </div>

              <div className="mt-10 grid overflow-hidden border border-white/10 lg:grid-cols-[0.44fr_0.56fr]">
                <div className="border-b border-white/10 bg-[#0a161c] lg:border-r lg:border-b-0">
                  <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
                    <span className="text-[11px] font-semibold tracking-[0.13em] uppercase">
                      Flagged observations
                    </span>
                    <span className="text-xs text-[#a6e5db]">
                      {summary.top_anomalies.length} shown
                    </span>
                  </div>

                  <div className="max-h-[575px] overflow-y-auto">
                    {summary.top_anomalies.map((item, index) => {
                      const active = selectedIndex === index;

                      return (
                        <button
                          key={`${item.vessel_id}-${item.timestamp}-${index}`}
                          type="button"
                          onClick={() => setSelectedIndex(index)}
                          aria-pressed={active}
                          className={`flex w-full items-center gap-5 border-b border-white/[0.07] px-6 py-5 text-left transition-colors last:border-0 ${
                            active
                              ? "bg-[#a6e5db]/[0.09]"
                              : "hover:bg-white/[0.035]"
                          }`}
                        >
                          <span className="text-[10px] text-[#718b92]">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          <Ship
                            size={19}
                            strokeWidth={1.4}
                            className={
                              active
                                ? "text-[#a6e5db]"
                                : "text-[#7e9aa0]"
                            }
                          />

                          <span className="min-w-0 flex-1">
                            <span className="block text-[14px] font-medium text-[#e6f0ee]">
                              Vessel {item.vessel_id}
                            </span>
                            <span className="mt-2 block text-[11px] text-[#8da4aa]">
                              {formatDate(item.timestamp)}
                            </span>
                          </span>

                          <ArrowUpRight
                            size={16}
                            className={
                              active
                                ? "text-[#a6e5db]"
                                : "text-[#607b83]"
                            }
                          />
                        </button>
                      );
                    })}

                    {summary.top_anomalies.length === 0 && (
                      <p className="p-7 text-sm leading-7 text-[#9aadb2]">
                        No individual anomaly observations
                        were returned by the summary endpoint.
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative bg-[#101e25] px-7 py-9 sm:px-11 sm:py-12">
                  <div
                    className="pointer-events-none absolute inset-0 opacity-[0.035]"
                    style={{
                      backgroundImage:
                        "linear-gradient(rgba(166,229,219,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(166,229,219,.6) 1px, transparent 1px)",
                      backgroundSize: "48px 48px",
                    }}
                  />

                  {selected ? (
                    <motion.div
                      key={`${selected.vessel_id}-${selected.timestamp}-${selectedIndex}`}
                      initial={
                        reducedMotion
                          ? false
                          : { opacity: 0, y: 15 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35 }}
                      className="relative"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[11px] tracking-[0.15em] text-[#a6e5db] uppercase">
                          Observation detail
                        </span>
                        <span className="border border-[#a6e5db]/30 px-3 py-2 text-[10px] tracking-[0.1em] text-[#a6e5db] uppercase">
                          Flagged
                        </span>
                      </div>

                      <h4 className="mt-8 text-[clamp(34px,4vw,62px)] leading-none font-medium tracking-[-0.065em]">
                        Vessel {selected.vessel_id}
                      </h4>

                      <p className="mt-5 flex items-center gap-2 text-[12px] text-[#9fb5b9]">
                        <Clock3 size={15} />
                        {formatDate(selected.timestamp)}
                      </p>

                      <div className="mt-12 grid gap-x-8 gap-y-9 border-t border-white/15 pt-9 sm:grid-cols-2">
                        <div>
                          <p className="flex items-center gap-2 text-[11px] tracking-[0.09em] text-[#88a0a7] uppercase">
                            <Compass size={15} />
                            Course change
                          </p>
                          <p className="mt-4 text-[32px] font-medium tracking-[-0.05em]">
                            {formatValue(selected.course_change, 1)}°
                          </p>
                        </div>

                        <div>
                          <p className="flex items-center gap-2 text-[11px] tracking-[0.09em] text-[#88a0a7] uppercase">
                            <Activity size={15} />
                            Speed change
                          </p>
                          <p className="mt-4 text-[32px] font-medium tracking-[-0.05em]">
                            {formatValue(selected.absolute_speed_change, 1)}
                            <span className="ml-2 text-[12px] text-[#a6e5db]">
                              knots
                            </span>
                          </p>
                        </div>

                        <div>
                          <p className="flex items-center gap-2 text-[11px] tracking-[0.09em] text-[#88a0a7] uppercase">
                            <Ship size={15} />
                            Recorded speed
                          </p>
                          <p className="mt-4 text-[32px] font-medium tracking-[-0.05em]">
                            {formatValue(selected.speed, 1)}
                            <span className="ml-2 text-[12px] text-[#a6e5db]">
                              knots
                            </span>
                          </p>
                        </div>

                        <div>
                          <p className="flex items-center gap-2 text-[11px] tracking-[0.09em] text-[#88a0a7] uppercase">
                            <Crosshair size={15} />
                            Model anomaly score
                          </p>
                          <p className="mt-4 text-[32px] font-medium tracking-[-0.05em] text-[#a6e5db]">
                            {formatValue(selected.anomaly_score, 6)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-11 border-t border-white/15 pt-7">
                        <p className="flex items-center gap-2 text-[11px] tracking-[0.1em] text-[#a6e5db] uppercase">
                          <Crosshair size={15} />
                          Recorded coordinates
                        </p>

                        <p className="mt-4 text-[15px] text-[#d9e7e5]">
                          {formatValue(selected.latitude, 5)}° N/S
                          <span className="mx-3 text-[#607981]">/</span>
                          {formatValue(selected.longitude, 5)}° E/W
                        </p>
                      </div>

                      <div className="mt-11 flex items-start gap-4 border-t border-white/15 pt-7">
                        <RotateCcw
                          size={20}
                          className="mt-1 shrink-0 text-[#a6e5db]"
                        />

                        <p className="text-[12px] leading-7 text-[#8fa5ab]">
                          An anomaly indicates unusual movement
                          relative to patterns learned by the
                          model. It is not proof of unsafe
                          navigation or an imminent collision.
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="relative flex min-h-[350px] items-center justify-center text-center">
                      <p className="max-w-[340px] text-sm leading-7 text-[#9aadb2]">
                        Select an observation to view its
                        detailed movement measurements.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}

        <div className="mt-16 flex items-center justify-between gap-5 border-t border-white/10 pt-6">
          <span className="text-[10px] tracking-[0.14em] text-[#80979e] uppercase">
            NAVA / Movement Intelligence
          </span>

          <span className="text-[10px] tracking-[0.14em] text-[#80979e] uppercase">
            Historical AIS Analysis
          </span>
        </div>
      </div>
    </section>
  );
}
