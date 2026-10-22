
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import MaritimeExperience from "@/components/MaritimeExperience";
import TechnologySection from "@/components/TechnologySection";
import Footer from "@/components/Footer";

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
        </div>
      </section>

      <MaritimeExperience />

      <TechnologySection />

      <section
        id="monitoring"
        className="section border-t border-white/10 bg-[#0d1920]"
      >
        <div className="container">
          <span className="section-label">
            Explore Intelligence
          </span>

          <h2
            className="section-heading mt-8 max-w-[900px]"
            style={{
              fontFamily: "var(--font-manrope), sans-serif",
            }}
          >
            From movement data
            <span className="block text-[#a6e5db]">
              to meaningful insight.
            </span>
          </h2>

          <p className="body-copy mt-8 max-w-[650px]">
            Our monitoring experience will connect directly
            to the existing FastAPI backend to present
            recorded vessel trajectories, unusual movements,
            collision-risk assessments, and maritime alerts.
          </p>
        </div>
      </section>

      <Footer />
    </main>
  );
}
