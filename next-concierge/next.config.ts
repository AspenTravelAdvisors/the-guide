import type { NextConfig } from "next";
import retired from "./data/atlas/shared/redirects.json";

// The Hotel Atlas iframe (public/maps/hotel/) calls a small same-origin API:
// paged hotel summaries + per-hotel detail + the Google Maps key from
// /api/config. Those are now served in-process by this app under /api/hotel/*
// (backed by lib/atlas), so we rewrite the iframe's same-origin `maps/hotel/api/*`
// calls there — no external deploy. The other four atlases are fully static.

/*
 * The origin this app answers as, for the redirect below.
 *
 * Same value and same fallback as SITE_URL in lib/answers.js. It is re-derived
 * here rather than imported because next.config.ts is loaded outside the app's
 * module graph — the "@/" alias does not resolve in it — and a second literal
 * of the host is exactly the drift this repo has already paid for once. Reading
 * the same env var is the closest thing to importing it that this file can do.
 */
const SITE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_URL || "https://guide.expeditionbucketlist.com";

/*
 * The old host, and every host that should land on the new one.
 *
 * theaitravelguide.com was the address before the app moved under the brand it
 * belongs to. While it is still attached to this project, a request to it
 * renders the whole site — a byte-identical second copy of 4,600 pages on a
 * second host, which is the textbook way to split your own ranking in half.
 *
 * The rule below makes it a 308 to the same path on the new origin. Two things
 * about it are load-bearing:
 *
 *   - `permanent: true` (308, not 302). A temporary redirect asks a crawler to
 *     keep the old URL indexed and keep coming back; a permanent one transfers
 *     the signal and retires the old address. It is also what makes this a
 *     one-time cost rather than a hop on every future request.
 *   - `/:path*` → `/:path*`. Path-for-path, so a link into
 *     /answers/best-antarctica-expedition-cruise lands on that answer rather
 *     than dumping the visitor on a home page to find it again. Query strings
 *     are carried by Next automatically. Every redirect here is ONE hop: the
 *     destination host serves the page, it does not redirect again.
 *
 * www and apex are listed separately rather than as one regex. A `has` value is
 * matched by path-to-regexp, where an unnamed group is a parameter rather than
 * a plain alternation — two literal rules cannot be misread.
 *
 * thetravelguideai.com is the same story under a second spelling, and the
 * older chatbot copy in "Master Documents" still links to it. Its apex is
 * redirected to www at the Vercel domain level, and www was serving the whole
 * site, so it is retired the same way.
 *
 * If the domain is instead redirected at the Vercel project level, that fires
 * at the edge before this app runs and this rule simply never matches. It is
 * the backstop for the case where the old domain is still pointed here.
 */
const RETIRED_HOSTS = [
  "theaitravelguide.com",
  "www.theaitravelguide.com",
  "thetravelguideai.com",
  "www.thetravelguideai.com",
  // Base Camp's original address, from before the app was renamed The Guide.
  // Still attached to the project and serving the full site and /api/guide.
  "basecamp.aspentraveladvisors.com",
];

/*
 * The project's own Vercel alias. It cannot be detached from production the
 * way the retired domains can, and in early December it was carrying most of
 * the paid /api/guide turns: single questions, round the clock, no referrer —
 * traffic no traveler sends to a raw *.vercel.app address. Its PAGES now 308 to
 * the real host so a visitor (and a crawler) only ever sees one address.
 *
 * /api/* is deliberately NOT redirected here. Vercel Cron calls the production
 * deployment, which may be this alias, and does not follow redirects; a 308 on
 * /api/watch/digest would silently stop the daily digest. The chat endpoint is
 * closed to this host separately: it is no longer an allowed Origin in
 * lib/guide-cors.ts, so a browser page on it cannot call /api/guide.
 */
const VERCEL_ALIAS_HOST = "bevvip-concierge.vercel.app";

const nextConfig: NextConfig = {
  // The Guide's tool loop can run several Claude + Atlas round trips.
  // (On Vercel, per-route maxDuration is exported from the route file.)
  reactStrictMode: true,
  async redirects() {
    return [
      ...RETIRED_HOSTS.map((host) => ({
        source: "/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: `${SITE_ORIGIN}/:path*`,
        permanent: true,
      })),
      {
        // Everything except /api/... (see VERCEL_ALIAS_HOST above).
        source: "/:path((?!api(?:/|$)).*)",
        has: [{ type: "host" as const, value: VERCEL_ALIAS_HOST }],
        destination: `${SITE_ORIGIN}/:path`,
        permanent: true,
      },
      // Pages the supplier feed renamed or retired, each sent in one hop to the
      // closest page still live. The pairs are curated in
      // data/seo/retired-paths.json; scripts/build-redirects.mjs checks them
      // against the current feed on every sync and build, so a target that has
      // since retired falls back to its operator or destination, and a page
      // that has returned stops redirecting. They sit after the host-level
      // rules so a request to a retired domain still 308s onto this origin
      // first, then onto the live path.
      ...retired.redirects.map(({ from, to }) => ({
        source: from,
        destination: to,
        permanent: true,
      })),
      {
        // The villa atlas has pages for villas but none for their destinations.
        // Trimming the last segment off a villa's address lands here, and the
        // destination hub is the page being asked for.
        source: `/atlas/villa/:destination(${retired.villaDestinations.join("|")})`,
        destination: "/villas/:destination",
        permanent: true,
      },
    ];
  },
  /*
   * The atlas data files — 27 MB of JSON, GeoJSON and binary under /maps — are
   * marked noindex. They exist for the maps to draw; every fact in them is also
   * on an HTML page that credits and links us. Kept crawlable (not disallowed in
   * robots.txt) because search engines render the atlas pages and need to fetch
   * what those pages fetch; noindex only stops the raw files being listed as
   * results of their own, where a reader gets the data without the page.
   */
  async headers() {
    return [
      {
        source: "/maps/:file(.*\\.(?:json|geojson|bin))",
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/maps/hotel/api/:path*",
        destination: "/api/hotel/:path*",
      },
    ];
  },
};

// No withBotId wrapper. Vercel now routes BotID's challenge and detection
// requests itself, and its get-started guide says the wrapper and any manual
// BotID rewrites can be removed (https://vercel.com/docs/botid/get-started).
// The client half is instrumentation-client.ts; the server half is
// lib/guide-botid.ts.
export default nextConfig;
