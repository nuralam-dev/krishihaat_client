export type DashboardRole = "user" | "operator" | "admin";

export const dashboardNavigation = {
  user: {
    label: "Buyer",
    overviewHref: "/dashboard/buyer",
    links: [{ href: "/dashboard/buyer", label: "Buyer overview" }, { href: "/dashboard/profile", label: "Profile" }],
  },
  operator: {
    label: "Operator",
    overviewHref: "/dashboard/operator",
    links: [{ href: "/dashboard/operator", label: "Operator overview" }, { href: "/dashboard/operator/my-harvests", label: "My harvests" }, { href: "/dashboard/operator/add-harvest", label: "Add harvest" }, { href: "/dashboard/profile", label: "Profile" }],
  },
  admin: {
    label: "Admin",
    overviewHref: "/dashboard/admin",
    links: [{ href: "/dashboard/admin", label: "Admin overview" }, { href: "/dashboard/admin/users", label: "Manage Users" }, { href: "/dashboard/profile", label: "Profile" }],
  },
} as const;
