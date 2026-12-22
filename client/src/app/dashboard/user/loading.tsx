import { DashboardPanelSkeleton } from "@/components/dashboard/DashboardGuard";

// Instant fallback for buyer/user sub-route navigation inside the dashboard shell.
export default function UserDashboardLoading() {
  return <DashboardPanelSkeleton />;
}
