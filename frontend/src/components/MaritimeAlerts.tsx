
"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Database,
  RefreshCw,
  ShieldAlert,
  Ship,
} from "lucide-react";
import {
  getAlertSummary,
  type AlertSummary,
} from "@/lib/api";

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function percentage(value: number, total: number) {
  return total > 0 ? (value / total) * 100 : 0;
}

export default function MaritimeAlerts() {
  const [summary, setSummary] = useState<AlertSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();

    async function loadAlerts() {
      try {
        const result = await getAlertSummary(controller.signal);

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
              : "Unable to retrieve maritime alert statistics."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadAlerts();

    return () => controller.abort();
  }, [refreshKey]);

  const refresh = () => {
    setLoading(true);
    setError(null);
    setRefreshKey((current) => current + 1);
  };

  const sourceRows = summary
    ? [
        {
          label: "Movement anomaly alerts",
          detail: "Observations flagged by the anomaly detection model",
          value: summary.anomaly_alerts,
          color: "bg-[#a6e5db]",
          icon: Activity,
        },
        {
          label: "Collision-risk alerts",
          detail: "Evaluated vessel encounters classified for risk",
          value: summary.collision_alerts,
          color: "bg-[#e3b58b]",
          icon: ShieldAlert,
        },
      ]
    : [];

  return (
    <section
      id="alerts"
      aria-labelledby="alerts-heading"
      className="overflow-hidden border-t border-white/10 bg-[#0d1920] py-28 sm:py-36"
    >
      <div className="container">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.7 }}
          className="flex flex-col gap-9 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <span className="section-label">
              Intelligence / 03 / Unified alerts
            </span>

            <h2
              id="alerts-heading"
              className="mt-9 text-[clamp(45px,6.3vw,100px)] leading-[1.02] font-medium tracking-[-0.07em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              Signals worth
              <br />
              <span className="text-[#a6e5db]">investigating.</span>
            </h2>
          </div>

          <div className="max-w-[390px]">
            <p className="text-[15px] leading-8 text-[#a5b9be]">
              A unified view of historical movement anomalies
              and assessed vessel encounters, organized to
              support investigation and interpretation.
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
              Refresh alerts
            </button>
          </div>
        </motion.div>

        {loading && (
          <div
            role="status"
            className="mt-20 grid min-h-[270px] animate-pulse gap-8 border-t border-white/10 pt-10 sm:grid-cols-2 lg:grid-cols-4"
          >
            {[0, 1, 2, 3].map((item) => (
              <div key={item}>
                <div className="h-14 w-36 bg-white/[0.07]" />
                <div className="mt-6 h-3 w-32 bg-white/[0.05]" />
              </div>
            ))}
            <span className="sr-only">
              Loading maritime alerts
            </span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-20 flex flex-col gap-5 border border-[#e8a6a0]/25 bg-[#e8a6a0]/[0.035] p-8 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4">
              <AlertCircle
                size={23}
                className="shrink-0 text-[#e8a6a0]"
              />
              <div>
                <h3 className="text-xl font-medium">
                  Maritime alerts unavailable
                </h3>
                <p className="mt-3 text-sm leading-7 text-[#a4b7bc]">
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
            <div className="mt-20 grid gap-8 border-t border-white/15 pt-9 sm:grid-cols-2 lg:grid-cols-4 lg:gap-12">
              {[
                {
                  label: "Total historical alerts",
                  value: summary.total_alerts,
                  color: "text-[#a6e5db]",
                },
                {
                  label: "High-severity alerts",
                  value: summary.high_severity,
                  color: "text-[#f2a69c]",
                },
                {
                  label: "Review-required alerts",
                  value: summary.review_required,
                  color: "text-white",
                },
                {
                  label: "Affected vessels",
                  value: summary.affected_vessels,
                  color: "text-white",
                },
              ].map((metric, index) => (
                <div
                  key={metric.label}
                  className="border-t border-white/10 pt-6"
                >
                  <span className="text-[10px] tracking-[0.14em] text-[#80989e]">
                    / 0{index + 1}
                  </span>

                  <p
                    className={`mt-6 text-[clamp(45px,5.1vw,80px)] leading-none font-medium tracking-[-0.075em] ${metric.color}`}
                  >
                    {formatNumber(metric.value)}
                  </p>

                  <p className="mt-5 text-[11px] font-medium tracking-[0.1em] text-[#a7b9bd] uppercase">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-20 grid gap-12 border-t border-white/15 pt-10 lg:grid-cols-[0.55fr_0.45fr] lg:gap-20">
              <div>
                <span className="text-[11px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
                  Alert origins
                </span>

                <h3 className="mt-6 text-[clamp(30px,3.8vw,55px)] leading-[1.1] font-medium tracking-[-0.055em]">
                  Two sources.
                  <br />
                  One intelligence view.
                </h3>

                <p className="mt-6 max-w-[540px] text-[13px] leading-8 text-[#93aab0]">
                  Alerts originate from movement anomaly
                  detection or evaluated collision-risk
                  assessments. Both are derived from historical
                  vessel observations.
                </p>

                <div className="mt-11 flex h-3 overflow-hidden bg-white/10">
                  {sourceRows.map((row) => (
                    <div
                      key={row.label}
                      className={`h-full ${row.color}`}
                      style={{
                        width: `${percentage(
                          row.value,
                          summary.total_alerts
                        )}%`,
                      }}
                    />
                  ))}
                </div>

                <div className="mt-10 space-y-7">
                  {sourceRows.map((row) => {
                    const Icon = row.icon;

                    return (
                      <div
                        key={row.label}
                        className="flex items-start gap-5 border-t border-white/10 pt-6"
                      >
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-white/15 text-[#a6e5db]">
                          <Icon size={20} strokeWidth={1.4} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] font-medium text-[#e9f2ef]">
                            {row.label}
                          </p>
                          <p className="mt-2 text-[12px] leading-6 text-[#8fa5aa]">
                            {row.detail}
                          </p>
                        </div>

                        <span className="text-[22px] font-medium tracking-[-0.04em]">
                          {formatNumber(row.value)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-white/15 pt-10 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14">
                <span className="text-[11px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
                  Severity distribution
                </span>

                <div className="mt-10 space-y-9">
                  {[
                    {
                      label: "High severity",
                      value: summary.high_severity,
                      color: "bg-[#f2a69c]",
                    },
                    {
                      label: "Medium severity",
                      value: summary.medium_severity,
                      color: "bg-[#e7c58a]",
                    },
                    {
                      label: "Requires review",
                      value: summary.review_required,
                      color: "bg-[#a6e5db]",
                    },
                  ].map((item) => (
                    <div key={item.label}>
                      <div className="mb-4 flex items-center justify-between gap-5">
                        <span className="text-[13px] text-[#c5d4d5]">
                          {item.label}
                        </span>

                        <span className="text-[18px] font-medium tracking-[-0.04em]">
                          {formatNumber(item.value)}
                        </span>
                      </div>

                      <div className="h-1.5 overflow-hidden bg-white/10">
                        <motion.div
                          initial={
                            reducedMotion
                              ? false
                              : { width: 0 }
                          }
                          whileInView={{
                            width: `${percentage(
                              item.value,
                              summary.total_alerts
                            )}%`,
                          }}
                          viewport={{ once: true }}
                          transition={{
                            duration: 0.9,
                            ease: "easeOut",
                          }}
                          className={`h-full ${item.color}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-12 border border-white/10 bg-[#07151b] p-7">
                  <div className="flex items-center gap-3">
                    <ClipboardList
                      size={20}
                      strokeWidth={1.4}
                      className="text-[#a6e5db]"
                    />
                    <h4 className="text-[15px] font-medium">
                      Review status
                    </h4>
                  </div>

                  <p className="mt-5 text-[13px] leading-8 text-[#9fb1b6]">
                    {formatNumber(summary.review_required)} anomaly
                    alerts are marked for review. This is an
                    analysis status, not confirmation of a
                    maritime incident.
                  </p>

                  <div className="mt-7 flex items-center gap-3 text-[11px] text-[#a6e5db]">
                    <Ship size={16} />
                    {formatNumber(summary.affected_vessels)} affected vessels
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-20 border-t border-white/15 pt-10">
              <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <span className="section-label">
                    Analysis data availability
                  </span>
                  <h3 className="mt-6 text-[clamp(28px,3vw,42px)] font-medium tracking-[-0.05em]">
                    Connected intelligence sources.
                  </h3>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      label: "Anomaly results",
                      available:
                        summary.source_status.anomaly_results_available,
                    },
                    {
                      label: "Collision results",
                      available:
                        summary.source_status.collision_results_available,
                    },
                  ].map((source) => (
                    <div
                      key={source.label}
                      className="flex items-center gap-3 border border-white/10 px-5 py-4"
                    >
                      {source.available ? (
                        <CheckCircle2
                          size={18}
                          className="text-[#a6e5db]"
                        />
                      ) : (
                        <AlertCircle
                          size={18}
                          className="text-[#e8a6a0]"
                        />
                      )}

                      <span className="text-[12px] text-[#c4d3d4]">
                        {source.label}
                      </span>

                      <span className="ml-auto text-[10px] tracking-[0.08em] text-[#8da3aa] uppercase">
                        {source.available
                          ? "Available"
                          : "Unavailable"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        <div className="mt-20 flex items-start gap-5 border-t border-white/10 pt-7">
          <Database
            size={20}
            strokeWidth={1.3}
            className="mt-1 shrink-0 text-[#a6e5db]"
          />

          <p className="max-w-[810px] text-[12px] leading-7 text-[#91a8ae]">
            NAVA summarizes historical AIS anomaly detections
            and evaluated vessel proximity events. Alert
            statistics do not represent live emergency
            notifications, verified incidents, or confirmed
            collisions. Severity categories and review
            requirements are separate classifications.
          </p>
        </div>
      </div>
    </section>
  );
}
