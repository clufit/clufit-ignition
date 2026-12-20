export const SITE_URL = "https://clufit.com";

export const DEFAULT_OG_IMAGE = "/images/clufit-hero.jpg";

/** Turns a site-relative path ("/journal/foo") or an already-absolute URL into an absolute clufit.com URL. */
export function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

export function isInternalUrl(url: string): boolean {
  if (url.startsWith("/")) return true;
  try {
    return new URL(url).hostname.replace(/^www\./, "") === "clufit.com";
  } catch {
    return false;
  }
}
