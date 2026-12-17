"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDashboard } from "@/components/dashboard/DashboardGuard";
import { dashboardNavigation } from "@/components/dashboard/navigation";

export default function DashboardPage() {
  const { profile } = useDashboard();
  const router = useRouter();
  const destination = dashboardNavigation[profile.role].overviewHref;

  useEffect(() => {
    router.replace(destination);
  }, [router, destination]);

  return <p role="status" className="text-muted-foreground">Opening your overview…</p>;
}
