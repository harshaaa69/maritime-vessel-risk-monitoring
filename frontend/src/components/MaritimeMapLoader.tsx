
"use client";

import dynamic from "next/dynamic";

const MaritimeMap = dynamic(() => import("@/components/MaritimeMap"), {
  ssr: false,
  loading: () => (
    <section
      aria-label="Loading maritime map"
      className="border-t border-white/10 bg-[#071015] py-20"
    >
      <div className="container">
        <span className="section-label">
          Vessel exploration / Historical AIS
        </span>

        <h3 className="mt-5 text-[clamp(30px,4vw,55px)] font-medium tracking-[-0.06em]">
          Explore the fleet.
        </h3>

        <div
          role="status"
          className="mt-9 flex min-h-[480px] flex-col items-center justify-center border border-white/10 bg-[#101e26] px-6 text-center lg:min-h-[650px]"
        >
          <div className="relative flex h-20 w-20 items-center justify-center">
            <div className="absolute inset-0 animate-spin rounded-full border border-[#a6e5db]/10 border-t-[#a6e5db]" />

            <div className="h-3 w-3 rotate-45 bg-[#a6e5db]" />
          </div>

          <p className="mt-8 text-[14px] font-medium tracking-[0.03em] text-[#e2f1ed]">
            Preparing maritime chart
          </p>

          <p className="mt-3 max-w-[320px] text-[12px] leading-7 text-[#8da4ab]">
            Loading the interactive map and historical vessel
            exploration tools.
          </p>
        </div>
      </div>
    </section>
  ),
});

export default function MaritimeMapLoader() {
  return <MaritimeMap />;
}
