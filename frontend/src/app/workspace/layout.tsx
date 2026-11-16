
import type { ReactNode } from "react";

import {
  WorkspaceDatasetNavigation,
  WorkspaceDatasetProvider,
} from "@/components/workspace/WorkspaceDatasetProvider";

export default function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <WorkspaceDatasetProvider>
      <WorkspaceDatasetNavigation />
      {children}
    </WorkspaceDatasetProvider>
  );
}
