
"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Compass, Radar, Route } from "lucide-react";

const capabilities = [
  {
    number: "01",
    icon: Route,
    title: "Movement intelligence",
    description:
      "Explore vessel routes, recorded positions, speeds, and movement patterns across historical AIS observations.",
  },
  {
    number: "02",
    icon: Radar,
    title: "Behavioral awareness",
    description:
      "Identify unusual navigation patterns through machine learning and structured movement analysis.",
  },
  {
    number: "03",
    icon: Compass,
    title: "Encounter assessment",
    description:
      "Examine potential close encounters using relative vessel motion, DCPA, and TCPA calculations.",
  },
];

export default function MaritimeExperience() {
  const reducedMotion = useReducedMotion();

  const animation = (delay = 0) => ({
    initial: reducedMotion ? false : { opacity: 0, y: 38 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.16 },
    transition: {
      duration: 0.85,
      delay: reducedMotion ? 0 : delay,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  });

  return (
    <section
      id="capabilities"
      aria-labelledby="experience-heading"
      className="relative overflow-hidden bg-[#071015] py-28 sm:py-36 lg:py-44"
    >
      <div className="container">
        <div className="grid gap-12 lg:grid-cols-[0.92fr_1.08fr] lg:items-end lg:gap-24">
          <motion.div {...animation()}>
            <span className="section-label">What we observe</span>

            <h2
              id="experience-heading"
              className="mt-9 max-w-[650px] text-[clamp(44px,5.6vw,90px)] leading-[1.04] font-medium tracking-[-0.068em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              The ocean
              <br />
              tells a
              <br />
              <span className="text-[#a6e5db]">deeper story.</span>
            </h2>
          </motion.div>

          <motion.div
            {...animation(0.14)}
            className="max-w-[470px] lg:pb-3"
          >
            <div className="mb-7 h-px w-14 bg-[#a6e5db]" />

            <p className="text-[17px] leading-[1.9] text-[#aebfc3]">
              Every recorded position contributes to a larger
              picture. NAVA connects movement history,
              statistical anomaly detection, and encounter
              assessment to help make complex maritime data
              easier to interpret.
            </p>

            <p className="mt-6 text-[12px] leading-7 tracking-[0.02em] text-[#738d95]">
              Designed for analytical exploration of historical
              AIS records, not real-time navigational decision-making.
            </p>
          </motion.div>
        </div>

        <motion.div
          {...animation(0.1)}
          className="relative mt-20 overflow-hidden border border-white/10 bg-[#101f28] sm:mt-24"
        >
          <div className="relative min-h-[430px] overflow-hidden sm:min-h-[560px] lg:min-h-[660px]">
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-[1600ms] ease-out hover:scale-[1.035]"
              style={{
                backgroundImage:
                  'url("https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=2200&q=85")',
              }}
            />

            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,13,20,0.10)_0%,rgba(3,13,20,0.20)_35%,rgba(3,13,20,0.95)_100%)]" />

            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,13,20,0.42),transparent_70%)]" />

            <div className="noise-overlay" />

            <div className="absolute inset-x-0 top-0 flex items-start justify-between p-6 sm:p-9 lg:p-12">
              <span className="text-[10px] font-semibold tracking-[0.2em] text-white/80 uppercase">
                Maritime observation / 001
              </span>

              <div className="flex items-center gap-2 border border-white/25 bg-[#071015]/35 px-4 py-3 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a6e5db]" />
                <span className="text-[10px] font-medium tracking-[0.15em] text-white/85 uppercase">
                  Historical Data
                </span>
              </div>
            </div>

            <div className="absolute right-6 bottom-8 left-6 flex flex-col gap-7 sm:right-9 sm:bottom-10 sm:left-9 lg:right-12 lg:bottom-12 lg:left-12 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-[690px]">
                <span className="text-[11px] font-semibold tracking-[0.18em] text-[#a6e5db] uppercase">
                  A different perspective
                </span>

                <h3 className="mt-5 text-[clamp(36px,5vw,76px)] leading-[1.05] font-medium tracking-[-0.065em] text-white">
                  Seeing beyond
                  <br />
                  the coordinates.
                </h3>
              </div>

              <div className="flex h-14 w-14 shrink-0 items-center justify-center border border-white/35 text-white">
                <ArrowUpRight size={24} strokeWidth={1.3} />
              </div>
            </div>
          </div>
        </motion.div>

        <div className="mt-20 grid border-t border-white/15 lg:mt-24 lg:grid-cols-3">
          {capabilities.map((capability, index) => {
            const Icon = capability.icon;

            return (
              <motion.article
                key={capability.number}
                {...animation(index * 0.12)}
                className={`group relative border-b border-white/15 py-10 transition-colors duration-500 hover:bg-white/[0.025] lg:min-h-[350px] lg:py-12 ${
                  index === 0
                    ? "lg:pr-10"
                    : "lg:border-l lg:border-l-white/15 lg:px-10"
                }`}
              >
                <div className="flex items-start justify-between">
                  <span className="text-[11px] tracking-[0.17em] text-[#8cabb0]">
                    / {capability.number}
                  </span>

                  <Icon
                    size={26}
                    strokeWidth={1.25}
                    className="text-[#a6e5db] transition-transform duration-500 group-hover:-translate-y-1"
                  />
                </div>

                <h3 className="mt-16 max-w-[310px] text-[clamp(24px,2.5vw,35px)] leading-[1.18] font-medium tracking-[-0.05em] text-[#eff5f2] lg:mt-20">
                  {capability.title}
                </h3>

                <p className="mt-5 max-w-[340px] text-[14px] leading-8 text-[#94aab1]">
                  {capability.description}
                </p>

                <div className="absolute bottom-0 left-0 h-px w-0 bg-[#a6e5db] transition-all duration-500 group-hover:w-full" />
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
