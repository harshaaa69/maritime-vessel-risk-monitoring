"use client";

import dynamic from "next/dynamic";


const MaritimeMap = dynamic(
  () => import(
    "@/components/MaritimeMap"
  ),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[460px] items-center justify-center bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />

          <p className="mt-4 text-sm text-slate-500">
            Loading maritime map...
          </p>
        </div>
      </div>
    )
  }
);


export default function MaritimeMapLoader() {
  return <MaritimeMap />;
}