
"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUpRight, Compass } from "lucide-react";

const ease = [0.22, 1, 0.36, 1] as const;

const imageUrl =
  "https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=2400&q=85";

export default function Hero() {
  const reducedMotion = useReducedMotion();

  const reveal = (delay: number) => ({
    initial: reducedMotion
      ? false
      : { opacity: 0, y: 45 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: 0.95,
      delay: reducedMotion ? 0 : delay,
      ease,
    },
  });

  return (
    <section
      id="home"
      aria-labelledby="hero-title"
      className="relative isolate flex min-h-[850px] items-center overflow-hidden bg-[#071015] pt-32 pb-28 max-md:min-h-[760px] max-md:pt-28 max-md:pb-24"
    >
      <motion.div
        initial={reducedMotion ? false : { scale: 1.12, opacity: 0.4 }}
        animate={{ scale: 1.02, opacity: 1 }}
        transition={{
          duration: 2.2,
          ease,
        }}
        className="absolute inset-0 -z-30"
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: `url("${imageUrl}")`,
            backgroundPosition: "center 48%",
          }}
        />
      </motion.div>

      <div className="absolute inset-0 -z-20 bg-[linear-gradient(90deg,rgba(4,13,19,0.96)_0%,rgba(4,13,19,0.84)_35%,rgba(4,13,19,0.38)_72%,rgba(4,13,19,0.28)_100%)]" />

      <div className="absolute inset-0 -z-20 bg-[linear-gradient(0deg,#071015_0%,transparent_28%,transparent_75%,rgba(4,13,19,0.45)_100%)]" />

      <div className="noise-overlay -z-10" />

      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.12]">
        <div className="container relative h-full">
          <div className="absolute top-0 bottom-0 left-[18%] w-px bg-white/30" />
          <div className="absolute top-0 bottom-0 left-[50%] w-px bg-white/30" />
          <div className="absolute top-0 bottom-0 right-[18%] w-px bg-white/30" />
        </div>
      </div>

      <div className="container relative z-10 w-full">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_270px]">
          <div className="max-w-[1030px]">
            <motion.div
              {...reveal(0.15)}
              className="mb-10 flex flex-wrap items-center gap-4"
            >
              <span className="h-px w-9 bg-[#a6e5db]" />
              <span className="text-[11px] font-semibold tracking-[0.23em] text-[#a6e5db] uppercase">
                Navigating with intelligence
              </span>
              <span className="hidden text-[10px] tracking-[0.12em] text-white/45 uppercase sm:inline">
                / Historical AIS Analysis
              </span>
            </motion.div>

            <motion.h1
              id="hero-title"
              {...reveal(0.28)}
              className="max-w-[1000px] text-[clamp(62px,8.4vw,148px)] leading-[0.96] font-medium tracking-[-0.075em] text-[#f2f5f3]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              Beyond
              <br />
              the known
              <br />
              <span className="text-[#a6e5db]">horizon.</span>
            </motion.h1>

            <motion.div
              {...reveal(0.47)}
              className="mt-10 flex flex-col gap-9 xl:flex-row xl:items-end xl:gap-16"
            >
              <p className="max-w-[480px] text-[15px] leading-[1.9] text-[#c0ccce] sm:text-[17px]">
                Turning vessel movement data into meaningful
                intelligence. Explore maritime routes, detect
                unusual behavior, and assess potential close
                encounters with precision.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="#monitoring"
                  className="button-primary group whitespace-nowrap"
                >
                  Explore Intelligence
                  <ArrowUpRight
                    size={17}
                    strokeWidth={1.7}
                    className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </Link>

                <Link
                  href="#platform"
                  className="button-secondary whitespace-nowrap"
                >
                  Our Platform
                </Link>
              </div>
            </motion.div>
          </div>

          <motion.div
            {...reveal(0.7)}
            className="relative hidden self-end pb-6 lg:block"
          >
            <div className="relative mx-auto flex h-[248px] w-[248px] items-center justify-center">
              <div className="absolute inset-0 rounded-full border border-[#a6e5db]/15" />
              <div className="absolute inset-[30px] rounded-full border border-[#a6e5db]/20" />
              <div className="absolute inset-[66px] rounded-full border border-[#a6e5db]/25" />

              <div className="absolute top-1/2 left-0 h-px w-full bg-[#a6e5db]/15" />
              <div className="absolute top-0 left-1/2 h-full w-px bg-[#a6e5db]/15" />

              <motion.div
                animate={
                  reducedMotion
                    ? undefined
                    : { rotate: 360 }
                }
                transition={{
                  duration: 18,
                  ease: "linear",
                  repeat: Infinity,
                }}
                className="absolute inset-0 rounded-full"
                style={{
                  background:
                    "conic-gradient(from 0deg, transparent 0deg, transparent 298deg, rgba(166,229,219,0.14) 333deg, rgba(166,229,219,0.02) 360deg)",
                }}
              />

              <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#a6e5db]/45 bg-[#071015]/70 text-[#a6e5db]">
                <Compass size={21} strokeWidth={1.25} />
              </div>

              <span className="absolute top-[25%] right-[19%] h-1.5 w-1.5 rounded-full bg-[#a6e5db] shadow-[0_0_15px_rgba(166,229,219,0.8)]" />
              <span className="absolute bottom-[23%] left-[23%] h-1 w-1 rounded-full bg-[#a6e5db]/70" />
            </div>

            <div className="mt-6 text-center">
              <p className="text-[10px] font-semibold tracking-[0.2em] text-[#a6e5db] uppercase">
                Navigation Intelligence
              </p>
              <p className="mt-2 text-[11px] tracking-[0.08em] text-white/50">
                Movement / Anomaly / Proximity
              </p>
            </div>
          </motion.div>
        </div>

        <motion.div
          {...reveal(1.0)}
          className="mt-20 grid gap-8 border-t border-white/20 pt-7 sm:grid-cols-3 lg:mt-24"
        >
          <div>
            <p className="text-[10px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
              01 / Monitor
            </p>
            <p className="mt-2 text-[13px] text-white/70">
              Vessel movement and trajectories
            </p>
          </div>

          <div>
            <p className="text-[10px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
              02 / Detect
            </p>
            <p className="mt-2 text-[13px] text-white/70">
              Unusual navigation patterns
            </p>
          </div>

          <div>
            <p className="text-[10px] font-semibold tracking-[0.15em] text-[#a6e5db] uppercase">
              03 / Assess
            </p>
            <p className="mt-2 text-[13px] text-white/70">
              Potential vessel encounters
            </p>
          </div>
        </motion.div>
      </div>

      <div className="absolute right-[var(--page-padding)] bottom-7 left-[var(--page-padding)] z-10 flex items-center justify-between">
        <span className="text-[10px] tracking-[0.16em] text-white/40 uppercase">
          NAVA / Maritime Intelligence
        </span>

        <Link
          href="#platform"
          className="flex items-center gap-3 text-[10px] tracking-[0.16em] text-[#a6e5db] uppercase transition-colors hover:text-white"
        >
          Scroll to Discover
          <ArrowDown size={14} />
        </Link>
      </div>
    </section>
  );
}
