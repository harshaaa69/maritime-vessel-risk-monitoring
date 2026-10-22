
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";

const navigation = [
  { label: "Home", href: "/#home" },
  { label: "Platform", href: "/#platform" },
  { label: "Capabilities", href: "/#capabilities" },
  { label: "Technology", href: "/#technology" },
];

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 24);
    };

    handleScroll();

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <motion.header
        initial={reducedMotion ? false : { y: -32, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
          scrolled || menuOpen
            ? "border-b border-white/10 bg-[#071015]/95 backdrop-blur-xl"
            : "bg-transparent"
        }`}
      >
        <div className="container flex h-[88px] items-center justify-between gap-8 max-md:h-[76px]">
          <Link
            href="/#home"
            onClick={closeMenu}
            aria-label="NAVA Maritime Intelligence home"
            className="group relative z-[60] flex shrink-0 items-center gap-3"
          >
            <span className="flex h-10 w-10 items-center justify-center border border-[#a6e5db]/40 transition-colors duration-300 group-hover:border-[#a6e5db]">
              <svg
                viewBox="0 0 32 32"
                className="h-6 w-6 text-[#a6e5db]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 24V8L16 21V8L27 24"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                />
                <path
                  d="M5 28H27"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
              </svg>
            </span>

            <span className="flex flex-col">
              <span
                className="text-[23px] font-semibold leading-none tracking-[-0.07em] text-[#f2f5f3]"
                style={{ fontFamily: "var(--font-manrope), sans-serif" }}
              >
                NAVA
                <span className="text-[#a6e5db]">.</span>
              </span>
              <span className="mt-1 text-[8px] font-medium tracking-[0.2em] text-[#a4b8be] uppercase">
                Maritime Intelligence
              </span>
            </span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-9 lg:flex"
          >
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group relative py-2 text-[12px] font-medium tracking-[0.03em] text-[#b1c0c5] transition-colors duration-300 hover:text-white"
              >
                {item.label}
                <span className="absolute bottom-0 left-0 h-px w-0 bg-[#a6e5db] transition-all duration-300 group-hover:w-full" />
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-5 lg:flex">
            <span className="flex items-center gap-2 text-[10px] font-medium tracking-[0.1em] text-[#9cabb2] uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a6e5db]" />
              AIS Intelligence
            </span>

            <Link
              href="/#monitoring"
              className="group flex h-11 items-center gap-5 border border-[#a6e5db]/60 px-5 text-[11px] font-semibold tracking-[0.09em] text-[#e9f4f1] uppercase transition-all duration-300 hover:border-[#a6e5db] hover:bg-[#a6e5db] hover:text-[#071015]"
            >
              Explore Platform
              <ArrowUpRight
                size={15}
                strokeWidth={1.6}
                className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>
          </div>

          <button
            type="button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((current) => !current)}
            className="relative z-[60] flex h-11 w-11 items-center justify-center border border-white/20 text-white transition-colors hover:border-[#a6e5db] lg:hidden"
          >
            {menuOpen ? (
              <X size={21} strokeWidth={1.5} />
            ) : (
              <Menu size={21} strokeWidth={1.5} />
            )}
          </button>
        </div>
      </motion.header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="mobile-navigation"
            key="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            initial={reducedMotion ? false : { opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? {} : { opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="fixed inset-0 z-40 flex flex-col bg-[#071015] px-6 pt-32 pb-12 lg:hidden"
          >
            <div className="flex flex-1 flex-col justify-center gap-1">
              {navigation.map((item, index) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={closeMenu}
                  className="flex items-center justify-between border-b border-white/10 py-5 text-[clamp(32px,8vw,52px)] font-medium tracking-[-0.06em] text-[#f2f5f3] transition-colors hover:text-[#a6e5db]"
                >
                  <span>
                    <span className="mr-4 align-middle text-[11px] tracking-normal text-[#81949b]">
                      0{index + 1}
                    </span>
                    {item.label}
                  </span>
                  <ArrowUpRight size={23} strokeWidth={1.3} />
                </Link>
              ))}

              <Link
                href="/#monitoring"
                onClick={closeMenu}
                className="mt-9 flex items-center justify-between bg-[#a6e5db] px-6 py-5 text-[12px] font-bold tracking-[0.1em] text-[#071015] uppercase"
              >
                Explore Platform
                <ArrowUpRight size={19} />
              </Link>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-6 text-[10px] tracking-[0.13em] text-[#8c9fa6] uppercase">
              <span>NAVA Maritime Intelligence</span>
              <span>Historical AIS Analysis</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
