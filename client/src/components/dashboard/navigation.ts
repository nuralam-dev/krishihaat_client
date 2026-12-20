import { CirclePlus, ClipboardList, LayoutDashboard, Leaf, Package, Receipt, ShieldCheck, ShoppingBag, Sprout, UserRound, UsersRound, WalletCards } from "lucide-react";

export type DashboardRole = "user" | "operator" | "admin";

export const dashboardNavigation = {
  user: {
    label: "Buyer",
    overviewHref: "/dashboard/buyer",
    links: [{ href: "/dashboard/buyer", label: "Buyer overview", icon: ShoppingBag }, { href: "/dashboard/user/orders", label: "My Orders", icon: ClipboardList }, { href: "/dashboard/user/payments", label: "Payment History", icon: WalletCards }, { href: "/dashboard/profile", label: "Profile", icon: UserRound }],
  },
  operator: {
    label: "Operator",
    overviewHref: "/dashboard/operator",
    links: [
      { href: "/dashboard/operator", label: "Operator overview", icon: LayoutDashboard },
      { href: "/dashboard/operator/my-harvests", label: "My harvests", icon: Sprout },
      { href: "/dashboard/operator/add-harvest", label: "Add harvest", icon: CirclePlus },
      { href: "/dashboard/operator/orders", label: "Manage Orders", icon: ClipboardList },
      { href: "/dashboard/operator/payments", label: "Payment History", icon: WalletCards },
      { href: "/dashboard/profile", label: "Profile", icon: UserRound },
    ],
  },
  admin: {
    label: "Admin",
    overviewHref: "/dashboard/admin",
    links: [
      { href: "/dashboard/admin", label: "Admin overview", icon: ShieldCheck },
      { href: "/dashboard/admin/users", label: "Manage Users", icon: UsersRound },
      { href: "/dashboard/admin/crops", label: "Manage Crops", icon: Leaf },
      { href: "/dashboard/admin/batches", label: "All Batches", icon: Package },
      { href: "/dashboard/admin/transactions", label: "Transactions", icon: Receipt },
      { href: "/dashboard/profile", label: "Profile", icon: UserRound },
    ],
  },
} as const;



export function isDashboardLinkActive(pathname: string, href: string, overviewHref: string) {
  if (href === "/dashboard/operator/my-harvests" && pathname.startsWith("/dashboard/operator/edit-harvest/")) return true;
  return pathname === href || (href !== overviewHref && pathname.startsWith(`${href}/`));
}
