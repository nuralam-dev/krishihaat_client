import { DashboardPanelSkeleton } from "@/components/dashboard/DashboardGuard";

// Instant fallback for admin sub-route navigation inside the dashboard shell.
export default function AdminDashboardLoading() {
  return <DashboardPanelSkeleton />;
}
