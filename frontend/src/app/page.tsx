
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import MaritimeExperience from "@/components/MaritimeExperience";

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
              <br />
              <span className="text-[#a6e5db]">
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

      <section
        id="technology"
        className="section border-t border-white/10"
      >
        <div className="container">
          <span className="section-label">Technology</span>

          <h2
            className="section-heading mt-8 max-w-[900px]"
            style={{
              fontFamily: "var(--font-manrope), sans-serif",
            }}
          >
            Intelligence built
            <br />
            on data.
          </h2>

          <p className="body-copy mt-8 max-w-[640px]">
            Combining historical AIS records, machine learning,
            and DCPA/TCPA-based encounter analysis to support
            vessel movement assessment.
          </p>
        </div>
      </section>

      <section
        id="monitoring"
        className="section border-t border-white/10 bg-[#0d1920]"
      >
        <div className="container">
          <span className="section-label">Explore Intelligence</span>

          <h2
            className="section-heading mt-8 max-w-[900px]"
            style={{
              fontFamily: "var(--font-manrope), sans-serif",
            }}
          >
            From movement data
            <br />
            to meaningful insight.
          </h2>

          <p className="body-copy mt-8 max-w-[650px]">
            Our vessel monitoring experience will connect
            directly to the existing FastAPI backend to present
            recorded vessel trajectories, unusual movements,
            collision-risk assessments, and maritime alerts.
          </p>
        </div>
      </section>

      <footer className="border-t border-white/10 py-12">
        <div className="container flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[26px] font-semibold tracking-[-0.07em]">
              NAVA<span className="text-[#a6e5db]">.</span>
            </p>
            <p className="mt-2 text-[11px] tracking-[0.12em] text-[#81949b] uppercase">
              Maritime Intelligence
            </p>
          </div>

          <p className="max-w-[430px] text-[12px] leading-7 text-[#81949b] md:text-right">
            Maritime Vessel Route Anomaly and Collision Risk
            Monitoring System. Historical AIS data analysis.
          </p>
        </div>
      </footer>
    </main>
  );
}
