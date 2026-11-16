
import Link from "next/link";
import type { ReactNode } from "react";

export default function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <nav
        aria-label="Workspace navigation"
        className="sticky top-0 z-[1000] border-b border-[#a6e5db]/20 bg-[#071015] px-5 py-3 text-[#d6e6e3] sm:px-10"
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <Link
            href="/workspace"
            className="text-xs font-semibold tracking-[0.12em] text-[#a6e5db]"
          >
            NAVA / WORKSPACE
          </Link>

          <div className="flex flex-wrap items-center gap-5 text-xs">
            <Link
              href="/workspace/modules"
              className="text-[#a6e5db] hover:text-white"
            >
              Analytics Modules
            </Link>

            <Link
              href="/workspace/trajectory"
              className="hover:text-[#a6e5db]"
            >
              Trajectory
            </Link>

            <Link
              href="/workspace/anomalies"
              className="hover:text-[#a6e5db]"
            >
              Anomalies
            </Link>

            <Link
              href="/workspace/collisions"
              className="hover:text-[#a6e5db]"
            >
              Collisions
            </Link>
          </div>
        </div>
      </nav>

      {children}
    </>
  );
}
