// next-concierge/lib/guide-cors.ts — origin allowlist for /api/guide and
// /api/handoff. Ported from the legacy lib/guide-cors.js, adapted to the App
// Router's Web Request.
//
// Every legitimate caller is SAME-ORIGIN: the frontend calls these as relative
// paths from whichever of this project's hosts served the page, and that holds
// even when it is embedded as an iframe on the marketing sites — the iframe
// document's origin is still one of ours. A same-origin request needs no CORS
// headers at all, so cross-origin browser access is never actually needed. We
// reflect an Origin only when it is one of this project's own hosts below, and
// emit no CORS headers otherwise, which makes the browser block the call.
//
// CORS is a *browser* protection only — it does NOT stop curl or scripts.
// Quota abuse is handled by the rate limiter in ./rate-limit.ts.

import { SITE_URL } from "./site-url.js";

const ALLOWED_ORIGINS = new Set([
  // The site's address (guide.expeditionbucketlist.com in production).
  SITE_URL,
  // NOT https://bevvip-concierge.vercel.app. Its pages now redirect to SITE_URL
  // (next.config.ts), so no legitimate page is ever served from it, and in
  // December 2026 it was the source of most paid turns. Leave it out.
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

// This project's Vercel preview/branch deploys look like:
//   https://bevvip-concierge-<hash>-aspentraveladvisors-projects.vercel.app
const PREVIEW_ORIGIN_RE =
  /^https:\/\/bevvip-concierge[a-z0-9-]*-aspentraveladvisors-projects\.vercel\.app$/;

// The production alias that /api/guide no longer answers on. Matched against
// the Host header, which Vercel sets from the address actually requested.
const RETIRED_API_HOSTS = new Set(["bevvip-concierge.vercel.app"]);

export function isRetiredApiHost(req: Request): boolean {
  const host = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
    .split(":")[0]
    .toLowerCase();
  return RETIRED_API_HOSTS.has(host);
}

export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return PREVIEW_ORIGIN_RE.test(origin);
}

// CORS headers for an allowed origin; an empty object otherwise (no reflection,
// so the browser blocks the cross-site call).
export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  if (!isAllowedOrigin(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin as string,
    Vary: "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
  };
}
