
"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Compass,
  Waves,
} from "lucide-react";

const navigation = [
  { label: "Home", href: "/#home" },
  { label: "The Platform", href: "/#platform" },
  { label: "Capabilities", href: "/#capabilities" },
  { label: "Technology", href: "/#technology" },
];

const intelligence = [
  { label: "Vessel Monitoring", href: "/#monitoring" },
  { label: "Anomaly Detection", href: "/#monitoring" },
  { label: "Collision Assessment", href: "/#monitoring" },
  { label: "Maritime Alerts", href: "/#monitoring" },
];

export default function Footer() {
  const reducedMotion = useReducedMotion();

  const reveal = {
    initial: reducedMotion ? false : { opacity: 0, y: 35 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: {
      duration: 0.8,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#060e13] text-[#f2f5f3]">
      <div className="pointer-events-none absolute right-[-20%] bottom-[5%] h-[500px] w-[500px] rounded-full bg-[#a6e5db]/[0.035] blur-[110px]" />

      <div className="container relative z-10 pt-24 sm:pt-32">
        <motion.div
          {...reveal}
          className="flex flex-col items-start justify-between gap-12 border-b border-white/15 pb-24 lg:flex-row lg:items-end"
        >
          <div className="max-w-[930px]">
            <span className="section-label">
              A new perspective on maritime data
            </span>

            <h2
              className="mt-8 text-[clamp(45px,7vw,110px)] leading-[1.02] font-medium tracking-[-0.075em]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              Look further.
              <br />
              <span className="text-[#a6e5db]">
                Understand more.
              </span>
            </h2>
          </div>

          <Link
            href="/#monitoring"
            className="group flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-full border border-[#a6e5db]/60 text-[#a6e5db] transition-all duration-300 hover:-translate-y-1 hover:bg-[#a6e5db] hover:text-[#071015] sm:h-[94px] sm:w-[94px]"
            aria-label="Explore maritime intelligence"
          >
            <ArrowUpRight
              size={30}
              strokeWidth={1.25}
              className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:translate-x-1"
            />
          </Link>
        </motion.div>

        <div className="grid gap-14 border-b border-white/15 py-20 md:grid-cols-2 lg:grid-cols-[1.5fr_0.7fr_0.8fr_0.8fr] lg:gap-12">
          <div className="max-w-[390px]">
            <Link
              href="/#home"
              aria-label="NAVA homepage"
              className="inline-flex items-center gap-3"
            >
              <span className="flex h-12 w-12 items-center justify-center border border-[#a6e5db]/40 text-[#a6e5db]">
                <Waves size={24} strokeWidth={1.3} />
              </span>

              <span>
                <span
                  className="block text-[36px] leading-none font-semibold tracking-[-0.08em]"
                  style={{
                    fontFamily: "var(--font-manrope), sans-serif",
                  }}
                >
                  NAVA<span className="text-[#a6e5db]">.</span>
                </span>

                <span className="mt-2 block text-[9px] tracking-[0.17em] text-[#95aab0] uppercase">
                  Maritime Intelligence
                </span>
              </span>
            </Link>

            <p className="mt-8 text-[14px] leading-8 text-[#9aadb3]">
              An intelligent platform for exploring recorded
              vessel movements, detecting unusual navigation
              patterns, and assessing potential close encounters
              using historical AIS observations.
            </p>

            <div className="mt-8 flex items-center gap-3 text-[11px] tracking-[0.12em] text-[#a6e5db] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a6e5db]" />
              Historical AIS Intelligence
            </div>
          </div>

          <div>
            <h3 className="mb-8 text-[11px] font-semibold tracking-[0.17em] text-[#f2f5f3] uppercase">
              Navigation
            </h3>

            <nav
              aria-label="Footer navigation"
              className="flex flex-col items-start gap-5"
            >
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="text-[13px] text-[#93a9af] transition-colors duration-300 hover:text-[#a6e5db]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h3 className="mb-8 text-[11px] font-semibold tracking-[0.17em] text-[#f2f5f3] uppercase">
              Intelligence
            </h3>

            <nav
              aria-label="Intelligence navigation"
              className="flex flex-col items-start gap-5"
            >
              {intelligence.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="text-[13px] text-[#93a9af] transition-colors duration-300 hover:text-[#a6e5db]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div>
            <h3 className="mb-8 text-[11px] font-semibold tracking-[0.17em] text-[#f2f5f3] uppercase">
              System
            </h3>

            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <Compass
                  size={17}
                  strokeWidth={1.3}
                  className="mt-0.5 shrink-0 text-[#a6e5db]"
                />
                <div>
                  <p className="text-[13px] text-[#d8e6e4]">
                    Maritime Analytics
                  </p>
                  <p className="mt-1 text-[11px] leading-6 text-[#83979e]">
                    Movement and proximity analysis
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <BookOpen
                  size={17}
                  strokeWidth={1.3}
                  className="mt-0.5 shrink-0 text-[#a6e5db]"
                />
                <div>
                  <p className="text-[13px] text-[#d8e6e4]">
                    Research Project
                  </p>
                  <p className="mt-1 text-[11px] leading-6 text-[#83979e]">
                    MCA Major Project
                  </p>
                </div>
              </div>
            </div>

            <Link
              href="/#technology"
              className="group mt-9 inline-flex items-center gap-2 border-b border-[#a6e5db]/40 pb-2 text-[11px] font-semibold tracking-[0.1em] text-[#a6e5db] uppercase"
            >
              Explore the Technology
              <ArrowRight
                size={15}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-5 border-b border-white/10 py-8 text-[11px] text-[#81959d] md:flex-row md:items-center md:justify-between">
          <p>
            © 2026 NAVA Maritime Intelligence
          </p>

          <p className="max-w-[640px] leading-6 md:text-right">
            Academic analysis of historical AIS data. Not a
            real-time maritime navigation or collision-avoidance
            service.
          </p>
        </div>

        <div className="relative flex items-end justify-between overflow-hidden pt-10 pb-5">
          <span
            aria-hidden="true"
            className="pointer-events-none select-none text-[clamp(110px,23vw,390px)] leading-[0.8] font-semibold tracking-[-0.11em] text-[#a6e5db]/[0.065]"
            style={{
              fontFamily: "var(--font-manrope), sans-serif",
            }}
          >
            NAVA
          </span>

          <a
            href="#home"
            aria-label="Back to top"
            className="mb-5 flex h-12 w-12 shrink-0 items-center justify-center border border-white/20 text-[#a6e5db] transition-all duration-300 hover:-translate-y-1 hover:border-[#a6e5db]"
          >
            <ArrowUp size={19} strokeWidth={1.5} />
          </a>
        </div>
      </div>
    </footer>
  );
}
