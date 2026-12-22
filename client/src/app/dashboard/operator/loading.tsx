import { DashboardPanelSkeleton } from "@/components/dashboard/DashboardGuard";

// Instant fallback for operator sub-route navigation inside the dashboard shell.
export default function OperatorDashboardLoading() {
  return <DashboardPanelSkeleton />;
}
