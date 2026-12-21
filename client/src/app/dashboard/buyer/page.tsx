import { redirect } from "next/navigation";

// Legacy alias: the canonical buyer dashboard lives at /dashboard/user, where
// DashboardGuard still enforces the session and buyer role check.
export default function BuyerOverviewPage() {
  redirect("/dashboard/user");
}
