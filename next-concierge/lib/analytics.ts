// lib/analytics.ts — the lead funnel, in one place.
//
// Every design decision in this app was previously argued from taste, because
// nothing was measured. These are the five moments that decide whether Base
// Camp works as a lead engine, in order:
//
//   ask_sent → results_returned → advisor_cta_clicked → advisor_request_sent
//
// with booking_clicked as the parallel self-serve path. Anything that isn't on
// one of those two paths does not belong in this file: a metric nobody will act
// on is noise that makes the real numbers harder to read.
//
// Vercel Analytics only records custom events in production with the
// <Analytics /> component mounted (see app/layout.tsx). In dev, `track` is a
// no-op, so calling these is always safe.
//
// The conversion moments — advisor click, advisor request, bucket-list watch,
// and the self-serve booking click — are also sent to GA4 (lib/ga.ts). Vercel
// stays the funnel of record for everything else. GA receives categories and
// counts, never a name, email, phone, or message.

import { track } from "@vercel/analytics";
import { arrivalSource } from "./arrival";
import { referralCode } from "./referral";
import { campaignName } from "./campaign";
import { gaEvent } from "./ga";
import { visitorClass } from "./visitor";

type Props = Record<string, string | number | boolean | null>;

/** Where an ask entered the pipeline. Tells us which opening move actually works. */
export type AskSource =
  | "composer"
  | "chip"
  | "strip"
  | "deeplink"
  | "dock"
  | "quickreply"
  /** A next-move button under a results block. */
  | "move"
  /** A map pin's popup — hotel field, or a plotted recommendation. */
  | "pin"
  /** A card in a collection's result list. */
  | "card"
  /** The property dossier, including the one beside the photoreal view. */
  | "dossier"
  /** An "Ask about it" row in the long homepage's collection sections. */
  | "home";

/** Where the advisor form was opened from. */
export type AdvisorSource = "chat" | "header" | "atlas" | "bucketlist" | "answer";

function emit(event: string, props?: Props) {
  try {
    track(event, props);
  } catch {
    /* analytics must never break a user flow */
  }
}

export function askSent(source: AskSource, isFirst: boolean) {
  emit("ask_sent", { source, first: isFirst, visitor: visitorClass() });
}

/**
 * A reply finished and its meta frame arrived. NOT "the Guide answered": the
 * BotID refusal is an ordinary 200 stream with a meta frame too, so without
 * `stop` a hand-off counted as an answer. `stop` is the server's stop reason
 * ("end_turn", "advisor_handoff", "max_tool_rounds", ...). Filter on
 * `eventData/stop eq 'end_turn'` for real answers, and on
 * `eventData/visitor eq 'engaged'` for the ones a person was there to read.
 *
 * A hand-off showing up here at all is itself a signal: scripts posting
 * straight to /api/guide never run this code, so every `advisor_handoff` in
 * analytics is a real browser the classifier turned away.
 */
export function resultsReturned(type: string, count: number, stop: string) {
  emit("results_returned", {
    type: type || "none",
    count,
    stop: stop || "unknown",
    visitor: visitorClass(),
  });
}

/**
 * An ask that never produced a finished reply. Before this, an ask that hit a
 * rate limit, the daily ceiling or a dropped stream simply vanished: ask_sent
 * counted it and nothing else did, so "105 asked, 15 answered" could not be
 * told apart from "90 people left while it was thinking". `reason` is
 * "http_<status>", "stream" (died mid-reply) or "stopped" (Stop / Start over).
 * asks − results_returned − ask_failed ≈ visitors who left before it finished.
 */
export function askFailed(reason: string) {
  emit("ask_failed", { reason, visitor: visitorClass() });
}

/**
 * The bot check refused someone who has really touched the page, and the chat
 * asked once more. `recovered` is whether the second check let them through.
 * This is the false-positive rate lib/guide-botid.ts says is unmeasured.
 */
export function askRechecked(recovered: boolean) {
  emit("ask_rechecked", { recovered });
}

/** One per visit, at the first real input. The denominator for people. */
export function visitorEngaged(returning: boolean, days: number) {
  emit("visitor_engaged", { returning, days });
}

export function advisorCtaClicked(category: string, source: AdvisorSource) {
  emit("advisor_cta_clicked", { category, source });
  // The click that opens the contact dialog. Not a lead yet — that is
  // generate_lead, fired from advisorRequestSent once the request is accepted.
  gaEvent("advisor_cta_clicked", { category, cta_source: source });
}

/**
 * `ai` on the two conversion events is the AI assistant that first sent this
 * visitor (lib/arrival.ts), or "none". It is how we find out whether being cited
 * by ChatGPT, Perplexity and friends turns into business, rather than guessing.
 */
const aiSource = () => arrivalSource() ?? "none";

/**
 * `partner` is the referral code this visitor arrived with (lib/referral.ts),
 * or "none" — the same question as `ai`, asked of the people who send us
 * clients rather than the assistants that cite us.
 */
const partner = () => referralCode() ?? "none";

/**
 * `campaign` is the utm_campaign this visitor first arrived on (lib/campaign.ts),
 * or "none" — which post or email earned the lead. Event properties, because
 * the dashboard's own utm breakdown is not available on this plan.
 */
const campaign = () => campaignName() ?? "none";

export function advisorRequestSent(category: string, shortlist: number) {
  const ai = aiSource();
  const partnerCode = partner();
  const campaignId = campaign();
  emit("advisor_request_sent", {
    category,
    shortlist,
    ai,
    partner: partnerCode,
    campaign: campaignId,
  });
  // The concierge inquiry / contact form. GA4's recommended lead event.
  // `partner` is a referral code, `campaign_name` a utm slug — not a person.
  gaEvent("generate_lead", {
    lead_source: "advisor_request",
    category,
    shortlist_count: shortlist,
    ai_source: ai,
    partner: partnerCode,
    campaign_name: campaignId,
  });
}

/** The self-serve path. `hasDates` separates real intent from a default stay. */
export function bookingClicked(type: string, hasDates: boolean) {
  const ai = aiSource();
  const partnerCode = partner();
  const campaignId = campaign();
  emit("booking_clicked", {
    type,
    hasDates,
    ai,
    partner: partnerCode,
    campaign: campaignId,
  });
  gaEvent("booking_clicked", {
    booking_type: type || "none",
    has_dates: hasDates,
    ai_source: ai,
    partner: partnerCode,
    campaign_name: campaignId,
  });
}

/**
 * A visitor landed from an AI assistant, recorded once per visitor (first
 * touch). The denominator for the `ai` split on the two events above: without
 * it, "three bookings from ChatGPT" cannot be told apart from three of three or
 * three of three thousand.
 */
export function aiArrival(source: string, via: "utm" | "referrer", landing: string) {
  emit("ai_arrival", { source, via, landing });
}

/** A visitor landed on a tagged link, once per campaign. The denominator for `campaign`. */
export function campaignArrival(
  source: string,
  medium: string,
  campaign: string,
  content: string,
  landing: string,
) {
  emit("campaign_arrival", { source, medium, campaign, content, landing });
}

/** A visitor landed on a partner's link, once per visitor. The denominator for `partner`. */
export function partnerArrival(code: string, known: boolean, landing: string) {
  emit("partner_arrival", { code, known, landing });
}

/**
 * One departure's dossier was opened on a journey collection (jet, cruise,
 * safari, yacht, train, world cruise). Funnel, not engagement: it is the step
 * between landing on a collection and asking about a trip, and without it a
 * visitor who read three itineraries looked the same as one who left at once.
 */
export function journeyOpened(category: string) {
  emit("journey_opened", { category });
}

export function atlasOpened(type: string, source: "card" | "shortlist" | "nav") {
  emit("atlas_opened", { type, source });
}

/**
 * A basemap never finished loading and the globe fell back to a classic style.
 *
 * On its face this breaks the "only the lead funnel belongs here" rule above —
 * it isn't an ask or a booking. It earns its place because the globe silently
 * failing IS a funnel event: on 2026-07-29 both Mapbox Standard-family styles
 * (standard-satellite and standard) stopped completing `style.load` for this
 * token, with every dependency still returning 200 and no error event, and the
 * home page showed "Map unavailable" instead of the thing the whole first
 * impression rests on. Nothing measured it. If it recurs we should see it in
 * the numbers, not by someone happening to load the page.
 */
export function mapStyleFallback(from: string, to: string) {
  emit("map_style_fallback", { from, to });
}

/**
 * A traveller opened the Google Photorealistic 3D view of a specific property.
 *
 * The work order calls this "the single most persuasive thing the app does",
 * and it has never been measured — so nobody knows whether anyone reaches it.
 * If the answer turns out to be "almost no one", that is an argument about
 * placement, not about the feature.
 */
export function hotel3dOpened(hotelId: string, source: "card" | "popup" | "engine") {
  emit("hotel_3d_opened", { hotelId, source });
}

/**
 * The hotel panel's two flyover controls. `played` is a traveller watching the
 * short in-atlas cut; `link` is someone copying the full reel to send on —
 * the second is the one that says whether the reel works as a sales tool.
 */
export function hotelFlyover(hotelId: string, action: "played" | "link") {
  emit("hotel_flyover", { hotelId, action });
}

/**
 * The photoreal engine was chosen on a map that offers it.
 *
 * `hotel_3d_opened` counts arrivals at ONE property's view; this counts someone
 * choosing to browse in 3D at all, which is a different question and the one
 * that says whether the engine earns its place in the menu. `ok` separates
 * "chose it and got it" from "chose it and the tiles never came" — the second
 * used to be indistinguishable from the first, because both showed a map.
 */
export function mapEngineChosen(type: string, engine: "mapbox" | "photoreal", ok: boolean) {
  emit("map_engine_chosen", { type, engine, ok });
}

/** Did anyone want the tour once it stopped opening itself? */
export function tourOpened() {
  emit("tour_opened");
}

export function tourFinished(step: number, total: number) {
  emit("tour_finished", { step, total, completed: step >= total - 1 });
}

/**
 * An offering was put on — or taken off — the bucket list.
 *
 * This belongs on the funnel, not beside it. A save is the first moment a
 * traveler commits to a specific property rather than a search, and it is the
 * step that now feeds `advisor_request_sent`'s shortlist: if saves are rare,
 * the hand-off is still carrying whatever the last query returned, and the
 * curation this feature exists for is not happening. `size` is the list's
 * length after the change, so the numbers say whether anyone builds a LIST or
 * only ever saves one thing.
 */
export function bucketListSaved(type: string, source: BucketSource, size: number) {
  emit("bucket_list_saved", { type: type || "none", source, size, visitor: visitorClass() });
}

export function bucketListRemoved(type: string, source: BucketSource, size: number) {
  emit("bucket_list_removed", { type: type || "none", source, size });
}

/** Where a save happened — the same question `AskSource` answers for asks. */
export type BucketSource =
  /** A card in a collection's result list, including the villa atlas. */
  | "card"
  /** A card in a Guide answer, before any map was opened. */
  | "guide"
  /** A map pin's popup. */
  | "pin"
  /** The property dossier. */
  | "dossier"
  /** A trip in the long homepage's collection sections. */
  | "home"
  /** The bucket list page itself — removals, and the clear-all. */
  | "list";

/** Did anyone come back to the list they built? */
export function bucketListOpened(size: number) {
  emit("bucket_list_opened", { size });
}

/**
 * A traveler asked to be told when their saved trips change. It is a lead in
 * its own right — an email attached to a list of specific trips — so it carries
 * the same `ai` / `partner` split as the hand-off.
 */
export function bucketWatchSet(size: number) {
  const ai = aiSource();
  const partnerCode = partner();
  emit("bucket_watch_set", { size, ai, partner: partnerCode });
  // The other contact form: an email left so an advisor writes when a saved
  // trip changes. The address itself stays in /api/watch; GA only hears that
  // a watch was set, and how long the list was.
  gaEvent("generate_lead", {
    lead_source: "bucket_watch",
    shortlist_count: size,
    ai_source: ai,
    partner: partnerCode,
  });
}

/* ── Things to do ───────────────────────────────────────────────────────────
 *
 * The Project Expedition layer (lib/experiences.js) has been in the build,
 * working, since it was written, reachable only by a traveller typing "what is
 * there to do in X" unprompted — so nobody knows whether it has ever run in
 * production. That is the argument for measuring it before promoting it: these
 * two events say whether the new entry points get used, and whether the
 * catalogue answers when they do.
 *
 * `experiences_asked` fires on the offer being taken, and its `source` says
 * which door worked. `experiences_returned` fires on what came back —
 * `preferred` is the count of Private/Elevate picks, the advisor's own
 * recommendations, and a run of zeroes there means we are promoting the
 * generic catalogue rather than the curated half.
 */

/** Which door a "what is there to do" ask came through. */
export type ExperienceSource = "chat-move" | "hotel-dossier" | "journey-dossier";

export function experiencesAsked(source: ExperienceSource, place: string) {
  emit("experiences_asked", { source, place: place || "none" });
}

export function experiencesReturned(total: number, preferred: number, unavailable: boolean) {
  emit("experiences_returned", { total, preferred, unavailable });
}

/** A row's "Ask about it" on the long homepage, by section (hotels, jets, ...). */
export function homeSectionAsk(section: string) {
  emit("home_section_ask", { section });
}

/** The floating pill that scrolls back up to The Guide from the homepage sections. */
export function homeBackToGuide() {
  emit("home_back_to_guide");
}
