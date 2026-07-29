/**
 * Public share helpers — Snapchat blocks *.trycloudflare.com tunnels.
 * Prefer a Netlify / real-host URL when sharing in Snap.
 */

/** Fallback when viewing from localhost / Cloudflare tunnel. */
export const SHARE_FALLBACK = {
  netlify: "https://mellifluous-pixie-83d4a2.netlify.app",
  password: "My-Drop-Site",
} as const;

const BLOCKED_HOST_RE =
  /(trycloudflare\.com|loca\.lt|localhost|127\.0\.0\.1)/i;

/**
 * URL to send in Snapchat. Prefer the current host when already on a
 * Snapchat-safe domain (e.g. *.netlify.app) so redeploys stay correct.
 */
export function snapSafeShareUrl(currentOrigin?: string): string {
  const origin =
    currentOrigin ??
    (typeof window !== "undefined" ? window.location.origin : "");
  if (origin && !BLOCKED_HOST_RE.test(origin)) {
    return origin;
  }
  return SHARE_FALLBACK.netlify;
}

export function sharePassword(): string {
  return SHARE_FALLBACK.password;
}

/** @deprecated use SHARE_FALLBACK / snapSafeShareUrl */
export const SHARE_HOSTS = {
  netlify: SHARE_FALLBACK.netlify,
  netlifyPassword: SHARE_FALLBACK.password,
} as const;

export function shareInstructions(url = snapSafeShareUrl()): string[] {
  return [
    "Snapchat blocks Cloudflare tunnel links (trycloudflare.com) as “harmful.”",
    `Send this instead: ${url}`,
    `If it asks for a password: ${SHARE_FALLBACK.password}`,
    "Or Snap a screenshot of the QR on the Share card — photos aren’t link-filtered the same way.",
    "iMessage / Discord / Instagram DMs also work with any link.",
  ];
}
