
"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  Clock3,
  Compass,
  RefreshCw,
  Route,
  ShieldAlert,
  Ship,
  Waves,
} from "lucide-react";
import {
  getCollisionSummary,
  type CollisionSummary,
} from "@/lib/api";

function number(value: number) {
  return new Intl.NumberFormat("en-US").format(value);
}

function decimal(value: number | null, digits = 2) {
  return value === null || !Number.isFinite(value)
    ? "N/A"
    : value.toFixed(digits);
}

function dateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return (
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}

function riskColor(level: string | null) {
  if (level?.toLowerCase() === "high") {
    return "text-[#f2a69c]";
  }

  if (level?.toLowerCase() === "medium") {
    return "text-[#e7c58a]";
  }

  if (level?.toLowerCase() === "low") {
    return "text-[#a6e5db]";
  }

  return "text-[#a0b2b6]";
}

export default function CollisionOverview() {
  const [summary, setSummary] = useState<CollisionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [filter, setFilter] = useState<"All" | "High" | "Medium" | "Low">(
    "All"
  );
  const [refreshKey, setRefreshKey] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const result = await getCollisionSummary(controller.signal);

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
              : "Unable to retrieve collision assessments."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [refreshKey]);

  const events =
    summary?.events.filter(
      (event) => filter === "All" || event.risk_level === filter
    ) ?? [];

  const selected = events[selectedIndex] ?? null;

  const refresh = () => {
    setLoading(true);
    setError(null);
    setSelectedIndex(0);
    setRefreshKey((value) => value + 1);
  };

  const selectFilter = (value: "All" | "High" | "Medium" | "Low") => {
    setFilter(value);
    setSelectedIndex(0);
  };

  return (
    <section
      id="collisions"
      aria-labelledby="collisions-heading"
      className="overflow-hidden border-t border-white/10 bg-[#071015] py-28 sm:py-36"
    >
      <div className="container">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.7 }}
          className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <span className="section-label">
              Intelligence / 02 / Encounter assessment
            </span>

            <h2
              id="collisions-heading"
              className="mt-9 text-[clamp(45px,6.3vw,100px)] leading-[1.02] font-medium tracking-[-0.07em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              When routes
              <br />
              <span className="text-[#a6e5db]">come close.</span>
            </h2>
          </div>

          <div className="max-w-[400px]">
            <p className="text-[15px] leading-8 text-[#a4b7bd]">
              Explore historically detected proximity encounters
              assessed through relative vessel movement, distance
              at closest point of approach and time to closest
              point of approach.
            </p>

            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="mt-7 inline-flex items-center gap-3 border-b border-[#a6e5db]/40 pb-2 text-[11px] font-semibold tracking-[0.13em] text-[#a6e5db] uppercase hover:border-[#a6e5db] disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh assessments
            </button>
          </div>
        </motion.div>

        {loading && (
          <div
            role="status"
            className="mt-20 grid min-h-[250px] animate-pulse gap-8 border-t border-white/10 pt-10 md:grid-cols-4"
          >
            {[0, 1, 2, 3].map((item) => (
              <div key={item}>
                <div className="h-14 w-28 bg-white/[0.08]" />
                <div className="mt-6 h-3 w-36 bg-white/[0.05]" />
              </div>
            ))}
            <span className="sr-only">
              Loading collision risk assessments
            </span>
          </div>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-20 flex flex-col gap-5 border border-[#e5a5a0]/30 bg-[#e5a5a0]/[0.04] p-8 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-4">
              <AlertCircle size={23} className="shrink-0 text-[#e5a5a0]" />
              <div>
                <h3 className="text-xl font-medium">
                  Collision assessment unavailable
                </h3>
                <p className="mt-3 text-sm leading-7 text-[#a4b7bd]">
                  {error}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={refresh}
              className="shrink-0 border border-white/20 px-5 py-3 text-xs hover:border-[#a6e5db]"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && summary && (
          <>
            <div className="mt-20 grid gap-8 border-t border-white/15 pt-10 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: "Source proximity events",
                  value: summary.source_events,
                  color: "text-white",
                },
                {
                  label: "Evaluated encounters",
                  value: summary.evaluated_events,
                  color: "text-[#a6e5db]",
                },
                {
                  label: "High-risk assessments",
                  value: summary.high_risk,
                  color: "text-[#f2a69c]",
                },
                {
                  label: "Medium-risk assessments",
                  value: summary.medium_risk,
                  color: "text-[#e7c58a]",
                },
              ].map((item, index) => (
                <div key={item.label} className="border-t border-white/10 pt-6">
                  <span className="text-[10px] tracking-[0.14em] text-[#81989e]">
                    / 0{index + 1}
                  </span>

                  <p
                    className={`mt-6 text-[clamp(44px,5vw,78px)] leading-none font-medium tracking-[-0.075em] ${item.color}`}
                  >
                    {number(item.value)}
                  </p>

                  <p className="mt-5 text-[11px] font-medium tracking-[0.1em] text-[#a4b7bc] uppercase">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-14 grid gap-8 border-y border-white/15 py-9 lg:grid-cols-[0.6fr_0.4fr] lg:items-center">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
                  Assessment coverage
                </p>

                <p className="mt-4 text-[14px] leading-8 text-[#aabcc0]">
                  {number(summary.evaluated_events)} encounters were
                  evaluated. {number(summary.insufficient_data_events)}{" "}
                  source events had insufficient data for a
                  collision-risk assessment.
                </p>
              </div>

              <div>
                <div className="flex h-3 overflow-hidden bg-[#30434a]">
                  <div
                    className="h-full bg-[#a6e5db]"
                    style={{
                      width: `${
                        summary.source_events > 0
                          ? (summary.evaluated_events /
                              summary.source_events) *
                            100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <div className="mt-4 flex flex-wrap justify-between gap-3 text-[11px] text-[#93aab0]">
                  <span>
                    Evaluated: {number(summary.evaluated_events)}
                  </span>
                  <span>
                    Insufficient data:{" "}
                    {number(summary.insufficient_data_events)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-24">
              <div className="flex flex-col gap-7 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <span className="section-label">
                    Encounter explorer
                  </span>

                  <h3 className="mt-6 text-[clamp(33px,4vw,59px)] leading-[1.1] font-medium tracking-[-0.06em]">
                    Inspect vessel encounters.
                  </h3>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(["All", "High", "Medium", "Low"] as const).map(
                    (value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => selectFilter(value)}
                        aria-pressed={filter === value}
                        className={`border px-4 py-2.5 text-[11px] font-medium tracking-[0.07em] transition-colors ${
                          filter === value
                            ? "border-[#a6e5db] bg-[#a6e5db] text-[#071015]"
                            : "border-white/15 text-[#9eb2b7] hover:border-[#a6e5db]/50"
                        }`}
                      >
                        {value}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="mt-10 grid overflow-hidden border border-white/10 lg:grid-cols-[0.44fr_0.56fr]">
                <div className="border-b border-white/10 bg-[#0a161c] lg:border-r lg:border-b-0">
                  <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
                    <span className="text-[11px] font-semibold tracking-[0.12em] uppercase">
                      Assessed encounters
                    </span>

                    <span className="text-[11px] text-[#a6e5db]">
                      {events.length} shown
                    </span>
                  </div>

                  <div className="max-h-[600px] overflow-y-auto">
                    {events.map((event, index) => {
                      const active = index === selectedIndex;

                      return (
                        <button
                          key={event.proximity_event_id}
                          type="button"
                          onClick={() => setSelectedIndex(index)}
                          aria-pressed={active}
                          className={`flex w-full items-center gap-4 border-b border-white/[0.07] px-6 py-5 text-left transition-colors last:border-b-0 ${
                            active
                              ? "bg-[#a6e5db]/[0.08]"
                              : "hover:bg-white/[0.035]"
                          }`}
                        >
                          <span className="text-[10px] text-[#789097]">
                            {String(index + 1).padStart(2, "0")}
                          </span>

                          <Ship
                            size={18}
                            strokeWidth={1.4}
                            className="shrink-0 text-[#8aa3aa]"
                          />

                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-medium text-[#e3efec]">
                              {event.vessel_id1} / {event.vessel_id2}
                            </span>

                            <span className="mt-2 block text-[11px] text-[#8099a1]">
                              {dateTime(event.event_time)}
                            </span>
                          </span>

                          <span
                            className={`text-[10px] font-semibold uppercase ${riskColor(
                              event.risk_level
                            )}`}
                          >
                            {event.risk_level ?? "Unknown"}
                          </span>
                        </button>
                      );
                    })}

                    {events.length === 0 && (
                      <p className="p-7 text-sm leading-7 text-[#9baeb3]">
                        No encounters for this filter in the
                        returned summary results.
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative bg-[#101e25] px-7 py-9 sm:px-11 sm:py-12">
                  {selected ? (
                    <motion.div
                      key={selected.proximity_event_id}
                      initial={
                        reducedMotion
                          ? false
                          : { opacity: 0, y: 16 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35 }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[11px] tracking-[0.14em] text-[#a6e5db] uppercase">
                          Encounter #{selected.proximity_event_id}
                        </span>

                        <span
                          className={`border border-white/15 px-3 py-2 text-[10px] font-semibold uppercase ${riskColor(
                            selected.risk_level
                          )}`}
                        >
                          {selected.risk_level ?? "Unclassified"} risk
                        </span>
                      </div>

                      <h4 className="mt-8 text-[clamp(30px,3.7vw,57px)] leading-[1.1] font-medium tracking-[-0.065em]">
                        {selected.vessel_id1}
                        <span className="mx-3 text-[#718d94]">/</span>
                        {selected.vessel_id2}
                      </h4>

                      <p className="mt-4 flex items-center gap-2 text-[12px] text-[#98aeb4]">
                        <Clock3 size={15} />
                        {dateTime(selected.event_time)}
                      </p>

                      <div className="mt-11 grid gap-6 border-t border-white/15 pt-8 sm:grid-cols-2">
                        <div>
                          <p className="flex items-center gap-2 text-[11px] text-[#94aab0] uppercase">
                            <Compass size={15} />
                            DCPA
                          </p>
                          <p className="mt-4 text-[clamp(29px,3vw,44px)] font-medium tracking-[-0.055em]">
                            {decimal(selected.dcpa_nm, 4)}
                            <span className="ml-2 text-[12px] text-[#a6e5db]">
                              nm
                            </span>
                          </p>
                        </div>

                        <div>
                          <p className="flex items-center gap-2 text-[11px] text-[#94aab0] uppercase">
                            <Clock3 size={15} />
                            TCPA
                          </p>
                          <p className="mt-4 text-[clamp(29px,3vw,44px)] font-medium tracking-[-0.055em]">
                            {decimal(selected.tcpa_minutes)}
                            <span className="ml-2 text-[12px] text-[#a6e5db]">
                              min
                            </span>
                          </p>
                        </div>

                        <div>
                          <p className="flex items-center gap-2 text-[11px] text-[#94aab0] uppercase">
                            <Waves size={15} />
                            Current separation
                          </p>
                          <p className="mt-4 text-[27px] font-medium tracking-[-0.04em]">
                            {decimal(selected.current_distance_nm, 3)}
                            <span className="ml-2 text-[12px] text-[#a6e5db]">
                              nm
                            </span>
                          </p>
                        </div>

                        <div>
                          <p className="flex items-center gap-2 text-[11px] text-[#94aab0] uppercase">
                            <Route size={15} />
                            Relative speed
                          </p>
                          <p className="mt-4 text-[27px] font-medium tracking-[-0.04em]">
                            {decimal(selected.relative_speed_mps)}
                            <span className="ml-2 text-[12px] text-[#a6e5db]">
                              m/s
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="mt-10 border-t border-white/15 pt-7">
                        <p className="text-[11px] tracking-[0.12em] text-[#a6e5db] uppercase">
                          Risk assessment
                        </p>

                        <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
                          <div>
                            <p className="text-[12px] text-[#8fa5aa]">
                              Risk score
                            </p>
                            <p className="mt-2 text-[42px] font-medium tracking-[-0.06em]">
                              {decimal(selected.risk_score, 1)}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-[12px] text-[#8fa5aa]">
                              Relative motion
                            </p>
                            <p className="mt-2 text-[15px] text-[#e5f0ed]">
                              {selected.motion_status ?? "Unknown"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-6 h-1.5 overflow-hidden bg-white/10">
                          <div
                            className="h-full bg-[#a6e5db]"
                            style={{
                              width: `${Math.max(
                                0,
                                Math.min(100, selected.risk_score ?? 0)
                              )}%`,
                            }}
                          />
                        </div>

                        <p className="mt-5 text-[13px] leading-7 text-[#a4b7bc]">
                          {selected.assessment_reason}
                        </p>
                      </div>

                      <div className="mt-9 flex items-start gap-4 border-t border-white/15 pt-7">
                        <ShieldAlert
                          size={20}
                          className="mt-1 shrink-0 text-[#a6e5db]"
                        />
                        <p className="text-[12px] leading-7 text-[#91a8ae]">
                          Historical, rule-based encounter analysis.
                          A high-risk classification is not proof
                          that a collision occurred. These
                          assessments must not be used for live
                          navigation decisions.
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
                      <AlertCircle
                        size={30}
                        strokeWidth={1.2}
                        className="text-[#8ca6ac]"
                      />
                      <p className="mt-6 max-w-[320px] text-sm leading-7 text-[#98acb1]">
                        No assessed encounters are available
                        for the selected filter.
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
            NAVA / Encounter Intelligence
          </span>
          <span className="text-[10px] tracking-[0.14em] text-[#80979e] uppercase">
            Historical DCPA / TCPA Analysis
          </span>
        </div>
      </div>
    </section>
  );
}
