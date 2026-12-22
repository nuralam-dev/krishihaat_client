import { DashboardPanelSkeleton } from "@/components/dashboard/DashboardGuard";

// Instant fallback while the dashboard page streams in. It renders inside the
// already mounted shell, so the sidebar and top bar stay visible and interactive.
export default function DashboardLoading() {
  return <DashboardPanelSkeleton />;
}
