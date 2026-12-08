// next-concierge/lib/guide-botid.ts — server half of BotID. ENFORCING.
//
// WHAT THIS DOES TODAY: classifies the caller, and the Guide refuses to spend a
// model round on one classified as automated — handing that visitor to an
// advisor instead of returning an error. See app/api/guide/route.ts.
//
// This ran in shadow mode first, and the shadow data is why it is enforcing.
// Across the sample every single turn came back "bot", each one carrying the
// flood's own signature: ref guide.expeditionbucketlist.com, a scatter of
// countries (PK, BD, AZ, DZ, ID) no luxury-travel book has, several a second.
// The classifier and the attack agreed completely.
//
// What that sample does NOT contain is a confirmed human turn, because the
// flood is nearly all the traffic there is right now. So the false positive
// rate is still unmeasured, and the hand-off below is not a nicety — it is the
// thing standing in for evidence we do not have yet. Watch `"bot"` verdicts
// arriving from plausible countries on plausible referrers; that is the signal
// that this is catching real people, and the reason to loosen it.
//
// WHY SHADOW FIRST. On 19 September a proxy-pool flood drove /api/guide from
// ~25 turns a day to 1,767 and drained the Anthropic balance. Rate limits and
// the daily ceiling meter that; only knowing who is calling prevents it. But
// the cost of being wrong is lopsided here in a way it is not for most sites:
// this endpoint fronts a luxury travel agency where one conversation can be a
// five-figure booking, so wrongly turning away a real client costs far more
// than serving a bot. A classifier is worth enforcing only once its false
// positive rate on OUR traffic is known, and the only way to know is to watch
// it be right or wrong for a while without acting on it.
//
// READING THE RESULT. Every turn logs `bot` on its guide_turn line:
//
//   "bot":"human"     — classified human. What almost every real turn should say.
//   "bot":"bot"       — would have been refused had this been enforcing.
//   "bot":"verified"  — a declared agent (ChatGPT Operator and friends), with
//                       the name in `botName`. NOT abuse by default: this
//                       business runs an AI travel guide, and a real prospect
//                       researching through an agent is a lead, not a scraper.
//   "bot":"unknown"   — the check could not run. Never treated as either.
//
// The number that decides whether to enforce is the share of `"bot"` verdicts
// carrying a referrer and country consistent with real travelers. Compare it
// against the flood's own signature — `ref: guide.expeditionbucketlist.com`
// from twenty-odd countries at a few requests a second.
//
// WHEN ENFORCING: do NOT return 403 to the browser. Refuse to spend the model
// tokens, then hand the visitor to an advisor instead of an error. A
// misclassified client still reaches a person, a bot still gets nothing spent
// on it, and the failure mode of the whole feature stops being "lose the
// customer" and becomes "route the customer to a human" — which for this
// business is a defensible outcome on its own.

import { checkBotId } from "botid/server";
import { GUIDE_BOTID_CHECK_LEVEL } from "./botid-level";

export type BotVerdict = "human" | "bot" | "verified" | "unknown";

export interface BotCheck {
  verdict: BotVerdict;
  /** Set only for a declared agent, e.g. "chatgpt-operator". */
  name?: string;
  /** BotID's own reason for the verdict, when it gives one. Logged for tuning. */
  reason?: string;
}

/**
 * Classify the caller. Never throws and never blocks; `wouldRefuse` below is
 * what turns the answer into a decision.
 *
 * "unknown" on any failure — a classifier that is down must not be able to
 * change what a traveler sees, today or after this starts enforcing.
 */
export async function classifyCaller(): Promise<BotCheck> {
  try {
    // The level must match the client's (instrumentation-client.ts); both read
    // lib/botid-level.ts.
    const result = await checkBotId({
      advancedOptions: { checkLevel: GUIDE_BOTID_CHECK_LEVEL },
    });
    // Present at runtime on the Deep Analysis path; not in the SDK's types.
    const reasonRaw = (result as { classificationReason?: unknown }).classificationReason;
    const reason = typeof reasonRaw === "string" && reasonRaw ? reasonRaw : undefined;

    // A bypassed check ran but was not asked to decide — local dev, a preview
    // deploy, an explicit bypass. Counting that as "human" would quietly pad
    // the shadow sample with turns nothing actually classified, and the whole
    // value of this exercise is the accuracy of that sample.
    if (result.bypassed) {
      return { verdict: "unknown", reason: reason ? `bypassed: ${reason}` : "bypassed" };
    }

    if (result.isVerifiedBot) {
      // Only one arm of checkBotId's return type carries the name; both carry
      // the flags. Narrow rather than cast, so a future SDK shape change is a
      // type error here instead of `undefined` in the logs.
      const name = "verifiedBotName" in result ? result.verifiedBotName : undefined;
      return { verdict: "verified", name: name || "unnamed", reason };
    }
    return { verdict: result.isBot ? "bot" : "human", reason };
  } catch (err) {
    // Misconfiguration, a network blip, or running somewhere BotID is not
    // wired up (local dev, a self-hosted build). None of those are a reason to
    // treat a visitor as either human or bot — but say why, because a silent
    // "unknown" is how a broken Deep Analysis switch went unexplained in
    // December 2026.
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      JSON.stringify({ evt: "botid_check_failed", level: GUIDE_BOTID_CHECK_LEVEL, message }),
    );
    return { verdict: "unknown", reason: `error: ${message.slice(0, 120)}` };
  }
}

/**
 * Whether this caller is refused a model round. The rule lives here, beside the
 * reasoning, rather than as a condition at the call site.
 *
 * ONLY an affirmative "bot" is refused. "unknown" is served, because failing
 * open is the only safe default for a check that could not answer — a
 * classifier being down must never decide who gets helped. "verified" is served
 * too: this business runs an AI travel guide, and a real prospect researching
 * through a declared agent is a lead, not a scraper.
 *
 * ONE EXCEPTION: a "bypassed" answer in production is refused. Bypassed is
 * meant for local dev and previews; in production it means BotID ran but did
 * not score the caller. In December 2026 that is exactly what Deep Analysis
 * returned for every request, and failing open on it served the bot flood
 * paid answers. Refusing here is still the soft failure — the visitor gets the
 * advisor hand-off — and an error (a classifier that is down) still fails open.
 */
const IS_PRODUCTION = process.env.VERCEL_ENV === "production";

export const wouldRefuse = (check: BotCheck): boolean =>
  check.verdict === "bot" ||
  (IS_PRODUCTION && check.verdict === "unknown" && !!check.reason?.startsWith("bypassed"));
