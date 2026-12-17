/** Keep these hosts and paths in sync with next.config.ts remotePatterns. */
export function approvedHarvestImage(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash) return null;
    if (url.hostname === "i.ibb.co" && url.pathname !== "/" && !url.search
      || url.hostname === "placehold.co" && url.pathname === "/600x400/png") return url.toString();
  } catch {
    // Invalid URLs use the image fallback.
  }
  return null;
}
