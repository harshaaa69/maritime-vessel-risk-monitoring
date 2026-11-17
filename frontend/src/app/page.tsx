
import Link from "next/link";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import MaritimeExperience from "@/components/MaritimeExperience";
import TechnologySection from "@/components/TechnologySection";
import MonitoringOverview from "@/components/MonitoringOverview";
import MaritimeMapLoader from "@/components/MaritimeMapLoader";
import AnomalyOverview from "@/components/AnomalyOverview";
import CollisionOverview from "@/components/CollisionOverview";
import MaritimeAlerts from "@/components/MaritimeAlerts";
import Footer from "@/components/Footer";
import { ArrowUpRight, Database } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#071015] text-[#f2f5f3]">
      <Header />

      <Hero />

      <section
        id="platform"
        className="section border-t border-white/10 bg-[#0d1920]"
      >
        <div className="container">
          <span className="section-label">The Platform</span>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:gap-20">
            <h2
              className="section-heading max-w-[850px]"
              style={{
                fontFamily: "var(--font-manrope), sans-serif",
              }}
            >
              A clearer view of
              <span className="block text-[#a6e5db]">
                maritime movement.
              </span>
            </h2>

            <p className="body-copy max-w-[460px] lg:pb-2">
              NAVA brings together vessel movement analysis,
              anomaly detection, and collision-risk assessment
              in one connected maritime intelligence platform.
            </p>
          </div>

          <div className="mt-12 flex flex-col gap-6 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between lg:mt-16">
            <div className="flex min-w-0 items-start gap-4 sm:items-center">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#a6e5db]/30 bg-[#a6e5db]/5 text-[#a6e5db]">
                <Database size={19} strokeWidth={1.5} />
              </div>

              <div className="min-w-0">
                <p className="text-sm font-medium text-[#e9f2f0]">
                  NAVA Analytics Workspace
                </p>

                <p className="mt-1 text-xs leading-6 text-[#91aab1]">
                  Upload AIS datasets and access vessel
                  intelligence modules.
                </p>
              </div>
            </div>

            <Link
              href="/workspace/modules"
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-3 self-start border border-[#a6e5db]/60 px-6 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#a6e5db] transition-colors hover:bg-[#a6e5db] hover:text-[#071015] sm:self-auto"
            >
              Open Workspace
              <ArrowUpRight size={17} strokeWidth={1.6} />
            </Link>
          </div>
        </div>
      </section>

      <MaritimeExperience />

      <TechnologySection />

      <MonitoringOverview />

      <MaritimeMapLoader />

      <AnomalyOverview />

      <CollisionOverview />

      <MaritimeAlerts />

      <Footer />
    </main>
  );
}
