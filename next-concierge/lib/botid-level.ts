// next-concierge/lib/botid-level.ts — the BotID check level for /api/guide.
//
// ONE value, imported by both halves: instrumentation-client.ts (the browser
// challenge) and lib/guide-botid.ts (the server's checkBotId call). Vercel's
// docs are explicit that the two must match for a route; a mismatch makes the
// verification fail. Writing the level down once is what keeps them matched.
//
// WHY DEEP ANALYSIS. Basic checks only that the challenge was answered
// correctly. In December 2026 traffic was getting past it at ~200 "human"
// turns a day (one question each, round the clock, no referrer), which is
// what a real browser driven by a script looks like. Deep Analysis (Kasada)
// scores thousands of client-side signals and is the tier built for exactly
// that. Pro plan, $1 per 1,000 checkBotId() calls; it runs only on POSTs to
// /api/guide, so the cost tracks Guide turns, not page views.
//
// To step back down, change this to "basic" and redeploy. Both halves move
// together because both read this file.
export const GUIDE_BOTID_CHECK_LEVEL: "deepAnalysis" | "basic" = "deepAnalysis";
