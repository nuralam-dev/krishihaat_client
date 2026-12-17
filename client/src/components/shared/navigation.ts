export const publicLinks = [
  { href: "/", label: "Home" },
  { href: "/harvest-batches", label: "Harvest Batches" },
  { href: "/about", label: "About" },
  { href: "/harvest-assistant", label: "Harvest Assistant" },
] as const;

// Public entry points for the future BetterAuth screens. No session is assumed.
export const authLinks = [
  { href: "/login", label: "Login" },
  { href: "/register", label: "Register" },
] as const;
