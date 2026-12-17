/** Validate remote harvest images before letting the browser request them. */
export function harvestImageUrl(value: string): string | null {
  try {
    const input = value.trim();
    if (!/^https:\/\//i.test(input) || /[\u0000-\u001f\u007f\\]/.test(input)) return null;
    const url = new URL(input);
    if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
    return url.toString();
  } catch {
    // Invalid URLs use the image fallback.
  }
  return null;
}
