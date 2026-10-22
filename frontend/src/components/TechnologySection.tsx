
"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Activity,
  Database,
  GitBranch,
  Radar,
} from "lucide-react";

const stages = [
  {
    number: "01",
    label: "Data acquisition",
    title: "Understand the movement.",
    description:
      "Historical AIS observations provide vessel identities, coordinates, timestamps, speed, and course information. Each record becomes part of a structured movement history.",
    detail: "AIS / POSITION / TIME",
    icon: Database,
    points: [
      "Recorded vessel positions",
      "Timestamp synchronization",
      "Trajectory preparation",
    ],
  },
  {
    number: "02",
    label: "Behavioral analysis",
    title: "Find what stands apart.",
    description:
      "Engineered movement features are evaluated using Isolation Forest to identify statistically unusual vessel observations and changes in navigation behavior.",
    detail: "FEATURES / ISOLATION FOREST",
    icon: Activity,
    points: [
      "Speed and course variation",
      "Movement rate analysis",
      "Anomaly scores and flags",
    ],
  },
  {
    number: "03",
    label: "Encounter intelligence",
    title: "Assess approaching paths.",
    description:
      "Synchronized vessel observations are assessed through relative position and velocity. DCPA and TCPA support rule-based classification of potential close encounters.",
    detail: "DCPA / TCPA / RISK",
    icon: GitBranch,
    points: [
      "Relative movement analysis",
      "Closest approach estimation",
      "Encounter risk classification",
    ],
  },
  {
    number: "04",
    label: "Maritime awareness",
    title: "Turn results into insight.",
    description:
      "Monitoring services combine trajectories, anomaly predictions, and encounter assessments into structured API responses and unified alerts.",
    detail: "MONITOR / REVIEW / REPORT",
    icon: Radar,
    points: [
      "Vessel monitoring summaries",
      "Unified maritime alerts",
      "Historical risk exploration",
    ],
  },
];

export default function TechnologySection() {
  const [active, setActive] = useState(0);
  const reducedMotion = useReducedMotion();
  const selected = stages[active];
  const SelectedIcon = selected.icon;

  return (
    <section
      id="technology"
      aria-labelledby="technology-heading"
      className="relative overflow-hidden border-t border-white/10 bg-[#0d1920] py-28 sm:py-36 lg:py-44"
    >
      <div className="container">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, y: 35 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8 }}
          className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <span className="section-label">
              The intelligence architecture
            </span>

            <h2
              id="technology-heading"
              className="mt-9 text-[clamp(46px,6.3vw,100px)] leading-[1.02] font-medium tracking-[-0.07em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              From raw signals
              <br />
              <span className="text-[#a6e5db]">to awareness.</span>
            </h2>
          </div>

          <p className="max-w-[380px] text-[15px] leading-8 text-[#a4b7bd]">
            Four connected stages convert recorded vessel
            observations into interpretable maritime intelligence.
          </p>
        </motion.div>

        <div className="mt-20 grid border-t border-white/15 lg:grid-cols-[0.42fr_0.58fr]">
          <div className="border-b border-white/15 lg:border-r lg:border-b-0">
            {stages.map((stage, index) => {
              const Icon = stage.icon;
              const isActive = index === active;

              return (
                <button
                  type="button"
                  key={stage.number}
                  onClick={() => setActive(index)}
                  aria-pressed={isActive}
                  className={`group flex w-full items-center gap-5 border-b border-white/10 px-2 py-7 text-left transition-colors duration-300 last:border-b-0 sm:gap-7 sm:px-5 sm:py-9 ${
                    isActive
                      ? "bg-[#a6e5db]/[0.07]"
                      : "hover:bg-white/[0.025]"
                  }`}
                >
                  <span
                    className={`text-[11px] tracking-[0.12em] ${
                      isActive
                        ? "text-[#a6e5db]"
                        : "text-[#81969d]"
                    }`}
                  >
                    {stage.number}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold tracking-[0.15em] text-[#82979d] uppercase">
                      {stage.label}
                    </p>

                    <h3
                      className={`mt-2 text-[clamp(20px,2vw,29px)] font-medium tracking-[-0.05em] transition-colors ${
                        isActive
                          ? "text-[#e9faf5]"
                          : "text-[#b5c3c6]"
                      }`}
                    >
                      {stage.title}
                    </h3>
                  </div>

                  <Icon
                    size={23}
                    strokeWidth={1.25}
                    className={
                      isActive
                        ? "text-[#a6e5db]"
                        : "text-[#71878e]"
                    }
                  />
                </button>
              );
            })}
          </div>

          <div className="relative flex min-h-[590px] flex-col overflow-hidden px-7 py-10 sm:px-12 sm:py-14 lg:px-16 lg:py-16">
            <div className="pointer-events-none absolute inset-0 opacity-[0.045]">
              <div
                className="h-full w-full"
                style={{
                  backgroundImage:
                    "linear-gradient(rgba(166,229,219,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(166,229,219,0.5) 1px, transparent 1px)",
                  backgroundSize: "48px 48px",
                }}
              />
            </div>

            <div className="relative z-10 flex items-start justify-between gap-6">
              <span className="text-[10px] font-semibold tracking-[0.17em] text-[#a6e5db] uppercase">
                System architecture / {selected.number}
              </span>

              <span className="text-[10px] tracking-[0.1em] text-[#7d9399] uppercase">
                0{active + 1} / 04
              </span>
            </div>

            <motion.div
              key={selected.number}
              initial={
                reducedMotion
                  ? false
                  : { opacity: 0, y: 22 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="relative z-10 flex flex-1 flex-col justify-center py-14"
            >
              <div className="mb-10 flex h-[100px] w-[100px] items-center justify-center rounded-full border border-[#a6e5db]/20 bg-[#a6e5db]/[0.035]">
                <div className="flex h-[68px] w-[68px] items-center justify-center rounded-full border border-[#a6e5db]/35 text-[#a6e5db]">
                  <SelectedIcon
                    size={31}
                    strokeWidth={1.15}
                  />
                </div>
              </div>

              <p className="text-[11px] font-semibold tracking-[0.18em] text-[#a6e5db] uppercase">
                {selected.detail}
              </p>

              <h3 className="mt-6 max-w-[570px] text-[clamp(34px,4.2vw,63px)] leading-[1.08] font-medium tracking-[-0.06em]">
                {selected.title}
              </h3>

              <p className="mt-7 max-w-[540px] text-[15px] leading-[1.85] text-[#a2b5bb]">
                {selected.description}
              </p>

              <div className="mt-9 grid gap-3 sm:grid-cols-2">
                {selected.points.map((point, index) => (
                  <div
                    key={point}
                    className="flex items-center gap-3 border-t border-white/10 pt-3"
                  >
                    <span className="text-[10px] text-[#a6e5db]">
                      0{index + 1}
                    </span>
                    <span className="text-[12px] text-[#c2d0d1]">
                      {point}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>

            <div className="relative z-10 flex items-center justify-between border-t border-white/15 pt-6">
              <span className="text-[10px] tracking-[0.15em] text-[#879ba1] uppercase">
                NAVA Intelligence Engine
              </span>

              <ArrowDownRight
                size={23}
                strokeWidth={1.3}
                className="text-[#a6e5db]"
              />
            </div>
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between gap-6">
          <p className="max-w-[700px] text-[12px] leading-7 text-[#82979d]">
            Analytical results support review and exploration.
            They do not replace verified real-time maritime
            navigation or collision-avoidance systems.
          </p>

          <a
            href="#monitoring"
            className="group hidden shrink-0 items-center gap-3 text-[11px] font-semibold tracking-[0.12em] text-[#a6e5db] uppercase sm:flex"
          >
            Explore Results
            <ArrowUpRight
              size={18}
              className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1"
            />
          </a>
        </div>
      </div>
    </section>
  );
}
