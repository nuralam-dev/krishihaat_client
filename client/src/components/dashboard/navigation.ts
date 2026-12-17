export type DashboardRole = "user" | "operator" | "admin";

export const dashboardNavigation = {
  user: {
    label: "Buyer",
    overviewHref: "/dashboard/buyer",
    links: [{ href: "/dashboard/buyer", label: "Buyer overview" }],
  },
  operator: {
    label: "Operator",
    overviewHref: "/dashboard/operator",
    links: [{ href: "/dashboard/operator", label: "Operator overview" }],
  },
  admin: {
    label: "Admin",
    overviewHref: "/dashboard/admin",
    links: [{ href: "/dashboard/admin", label: "Admin overview" }],
  },
} as const;
