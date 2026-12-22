// lib/visitor.ts — is anyone actually there?
//
// In the 30 days to 22 December 2026 the home page counted 2,600 desktop
// visitors "asking a question" and four of them getting an answer. Nearly all
// were scripts and crawlers: hotel, villa and journey pages link to `/?ask=…`,
// and following one sends the question by itself. Every rate on the funnel was
// a rate over that crowd. So the funnel events now say who they came from:
//
//   engaged      this visit has had a real tap, click, key press or wheel
//   unconfirmed  the page ran and nobody has touched it
//   automated    the browser says it is being driven (navigator.webdriver)
//
// Filter on `eventData/visitor eq 'engaged'` for people. It is a filter for
// OUR NUMBERS, not a gate: a script can synthesise a click, so nothing is ever
// refused or spent on this value. lib/guide-botid.ts decides that.

export type VisitorClass = "engaged" | "unconfirmed" | "automated";

/** Per tab, so a full page load to /?ask= from a page someone clicked on still counts. */
const ENGAGED_KEY = "ebl.engaged";
/** When this browser was last here, as a timestamp. */
const LAST_VISIT_KEY = "ebl.lastVisit";
/** A gap shorter than this is the same visit, not a return. */
const NEW_VISIT_MS = 6 * 60 * 60 * 1000;

let engaged = false;

function readEngaged(): boolean {
  if (engaged) return true;
  try {
    engaged = window.sessionStorage.getItem(ENGAGED_KEY) === "1";
  } catch {
    /* storage blocked: known for this page only */
  }
  return engaged;
}

export function visitorClass(): VisitorClass {
  if (typeof window === "undefined") return "unconfirmed";
  if (window.navigator.webdriver) return "automated";
  return readEngaged() ? "engaged" : "unconfirmed";
}

export interface VisitStart {
  /** Whether this browser had been here before, at least six hours ago. */
  returning: boolean;
  /** Whole days since the last visit; 0 on a first one. */
  days: number;
}

/**
 * Call `onVisit` once per visit, at the first real input. Returns a cleanup.
 *
 * Not on page load: a load is what a crawler does. `isTrusted` drops events a
 * page script dispatched.
 */
export function watchForVisitor(onVisit: (v: VisitStart) => void): () => void {
  const already = readEngaged();
  const types = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
  const stop = () => types.forEach((t) => window.removeEventListener(t, onInput, true));
  function onInput(e: Event) {
    if (!e.isTrusted) return;
    stop();
    engaged = true;
    try {
      window.sessionStorage.setItem(ENGAGED_KEY, "1");
    } catch {
      /* known for this page only */
    }
    if (already || window.navigator.webdriver) return;
    const v = recordVisit();
    if (v) onVisit(v);
  }
  types.forEach((t) => window.addEventListener(t, onInput, { capture: true, passive: true }));
  return stop;
}

/** Null when this is a second tab of a visit already counted. */
function recordVisit(): VisitStart | null {
  try {
    const now = Date.now();
    const last = Number(window.localStorage.getItem(LAST_VISIT_KEY));
    window.localStorage.setItem(LAST_VISIT_KEY, String(now));
    if (!last) return { returning: false, days: 0 };
    if (now - last < NEW_VISIT_MS) return null;
    return { returning: true, days: Math.floor((now - last) / 86_400_000) };
  } catch {
    return { returning: false, days: 0 };
  }
}
