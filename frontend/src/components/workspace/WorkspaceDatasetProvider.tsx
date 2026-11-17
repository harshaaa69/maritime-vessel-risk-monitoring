
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type Dataset = {
  dataset_id: string;
  filename: string;
  validation?: {
    valid_rows?: number;
    unique_vessels?: number;
  };
};

type DatasetResponse = {
  datasets: Dataset[];
};

type WorkspaceDatasetContextValue = {
  selectedDatasetId: string;
  setSelectedDatasetId: (id: string) => void;
  datasets: Dataset[];
  loading: boolean;
  error: string | null;
  refreshDatasets: () => Promise<void>;
};

const STORAGE_KEY = "nava_selected_dataset_id";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const WorkspaceDatasetContext =
  createContext<WorkspaceDatasetContextValue | null>(null);

const WORKSPACE_ROUTES = [
  {
    label: "Overview",
    href: "/workspace/modules",
  },
  {
    label: "Behaviour",
    href: "/workspace",
  },
  {
    label: "Trajectory",
    href: "/workspace/trajectory",
  },
  {
    label: "Anomalies",
    href: "/workspace/anomalies",
  },
  {
    label: "Collisions",
    href: "/workspace/collisions",
  },
  {
    label: "Risk Map",
    href: "/workspace/risk-map",
  },
  {
    label: "Alerts",
    href: "/workspace/alerts",
  },
  {
    label: "Reports",
    href: "/workspace/reports",
  },
];

async function getWorkspaceDatasets(
  signal?: AbortSignal
): Promise<Dataset[]> {
  const response = await fetch(
    `${API_BASE}/workspace/datasets`,
    {
      cache: "no-store",
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(
      `Dataset request failed (HTTP ${response.status}).`
    );
  }

  const result =
    (await response.json()) as DatasetResponse;

  return result.datasets;
}

function getStoredDatasetId(): string {
  const params = new URLSearchParams(
    window.location.search
  );

  const fromUrl = params.get("dataset_id");

  if (fromUrl) {
    return fromUrl;
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function useWorkspaceDataset() {
  const context = useContext(WorkspaceDatasetContext);

  if (!context) {
    throw new Error(
      "useWorkspaceDataset must be used inside WorkspaceDatasetProvider"
    );
  }

  return context;
}

export function WorkspaceDatasetProvider({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const [selectedDatasetId, setSelectedId] =
    useState("");

  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitialDatasets() {
      try {
        const result = await getWorkspaceDatasets(
          controller.signal
        );

        if (controller.signal.aborted) {
          return;
        }

        setDatasets(result);

        const storedId = getStoredDatasetId();

        if (
          storedId &&
          result.some(
            (dataset) => dataset.dataset_id === storedId
          )
        ) {
          setSelectedId(storedId);
        } else {
          setSelectedId("");
        }
      } catch (caught) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to load datasets."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadInitialDatasets();

    return () => {
      controller.abort();
    };
  }, []);

  const refreshDatasets = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await getWorkspaceDatasets();

      setDatasets(result);

      setSelectedId((currentId) => {
        if (
          currentId &&
          !result.some(
            (dataset) =>
              dataset.dataset_id === currentId
          )
        ) {
          return "";
        }

        return currentId;
      });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to refresh datasets."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const setSelectedDatasetId = useCallback(
    (id: string) => {
      setSelectedId(id);
      setError(null);

      try {
        if (id) {
          window.localStorage.setItem(
            STORAGE_KEY,
            id
          );
        } else {
          window.localStorage.removeItem(
            STORAGE_KEY
          );
        }
      } catch {
        setError(
          "Dataset selection could not be saved in browser storage."
        );
      }

      const params = new URLSearchParams(
        window.location.search
      );

      if (id) {
        params.set("dataset_id", id);
      } else {
        params.delete("dataset_id");
      }

      const query = params.toString();

      router.replace(
        query ? `${pathname}?${query}` : pathname,
        {
          scroll: false,
        }
      );
    },
    [pathname, router]
  );

  return (
    <WorkspaceDatasetContext.Provider
      value={{
        selectedDatasetId,
        setSelectedDatasetId,
        datasets,
        loading,
        error,
        refreshDatasets,
      }}
    >
      {children}
    </WorkspaceDatasetContext.Provider>
  );
}

export function WorkspaceDatasetNavigation() {
  const pathname = usePathname();

  const {
    selectedDatasetId,
    setSelectedDatasetId,
    datasets,
    loading,
    error,
    refreshDatasets,
  } = useWorkspaceDataset();

  const routeWithDataset = (href: string) => {
    if (!selectedDatasetId) {
      return href;
    }

    return (
      `${href}?dataset_id=` +
      encodeURIComponent(selectedDatasetId)
    );
  };

  return (
    <header className="sticky top-0 z-[1000] w-full border-b border-[#a6e5db]/20 bg-[#071015]/95 text-[#d6e6e3] backdrop-blur-md">
      <div className="mx-auto grid w-full max-w-[1920px] gap-x-7 gap-y-4 px-4 py-4 sm:px-6 lg:px-8 2xl:grid-cols-[auto_minmax(0,1fr)_minmax(230px,290px)] 2xl:items-center 2xl:gap-x-10 2xl:px-12">
        <div className="flex min-w-0 items-center justify-between gap-5">
          <Link
            href={routeWithDataset("/workspace/modules")}
            className="shrink-0 text-sm font-semibold tracking-[0.14em] text-[#a6e5db] transition-colors hover:text-white"
          >
            NAVA / WORKSPACE
          </Link>

          <Link
            href="/"
            className="shrink-0 text-xs text-[#91aab0] transition-colors hover:text-[#a6e5db] 2xl:hidden"
          >
            Platform Home
          </Link>
        </div>

        <nav
          aria-label="NAVA workspace navigation"
          className="min-w-0 overflow-x-auto overscroll-x-contain border-y border-white/5 py-3 2xl:border-0 2xl:py-0"
        >
          <div className="flex w-max min-w-full items-center gap-x-5 whitespace-nowrap pr-4 sm:gap-x-7 2xl:justify-center 2xl:gap-x-6 2xl:pr-0">
            {WORKSPACE_ROUTES.map((route) => {
              const isActive = pathname === route.href;

              return (
                <Link
                  key={route.href}
                  href={routeWithDataset(route.href)}
                  aria-current={
                    isActive ? "page" : undefined
                  }
                  className={`shrink-0 border-b-2 pb-2 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-[#a6e5db] text-[#a6e5db]"
                      : "border-transparent text-[#b4c8c8] hover:border-[#a6e5db]/40 hover:text-[#a6e5db]"
                  }`}
                >
                  {route.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex min-w-0 flex-col gap-1.5 2xl:w-full">
          <label
            htmlFor="nava-shared-dataset"
            className="text-[10px] uppercase tracking-[0.12em] text-[#87a4a9]"
          >
            Active AIS Dataset
          </label>

          <div className="flex min-w-0 items-center gap-2">
            <select
              id="nava-shared-dataset"
              value={selectedDatasetId}
              onChange={(event) =>
                setSelectedDatasetId(event.target.value)
              }
              disabled={loading}
              className="min-w-0 w-full flex-1 border border-[#57757a]/60 bg-[#0c1b22] px-3 py-2.5 text-xs text-[#e9f2f0] outline-none transition-colors focus:border-[#a6e5db] disabled:opacity-50"
            >
              <option value="">
                {loading
                  ? "Loading datasets..."
                  : "Select dataset"}
              </option>

              {datasets.map((dataset) => (
                <option
                  key={dataset.dataset_id}
                  value={dataset.dataset_id}
                >
                  {dataset.filename}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => void refreshDatasets()}
              disabled={loading}
              title="Refresh datasets"
              aria-label="Refresh datasets"
              className="shrink-0 border border-[#57757a]/60 px-3 py-2.5 text-xs text-[#a6e5db] transition-colors hover:border-[#a6e5db] disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {error && (
            <span
              role="alert"
              className="text-[11px] leading-5 text-[#e5a59c]"
            >
              {error}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
