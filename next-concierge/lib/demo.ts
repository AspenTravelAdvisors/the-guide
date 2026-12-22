/**
 * The home globe's demonstration — one script, three ways in.
 *
 * It exists because the legend is a FOCUS control (see soloLayer in
 * AtlasShell): it shows one collection or all of them, never "these three so
 * far", so the one story the globe tells best — watch it fill — cannot be
 * told by clicking. The demo stages that build itself.
 *
 *   howto    "How this works" (or `/?howto` from any other page). Title,
 *            build, total, ending on a card that offers the explainer slides.
 *            Any touch skips it.
 *   layers   `/?demo=layers` — a capture mode for filming: the build and the
 *            total, with the page chrome cleared and nothing skippable.
 *   ask      `/?demo` or `/?demo=<question>` — the capture with the real Guide
 *            answering a question live, ending on a card that hands the
 *            visitor into that same conversation.
 *
 * Nothing plays unasked. The build used to run on every first visit, which put
 * about twenty seconds between a new visitor and the question box; the page now
 * opens on the question (see HomeSplit) and this is one click away.
 *
 * Everything that asks "is a demo playing" asks here, and the answer is
 * computed once per page load: `?howto` is stripped as it is read, and a
 * component whose effect ran a tick later must not get a different answer.
 */

import type { OfferingType } from "./types";

export const DEMO_PARAM = "demo";
export const HOWTO_PARAM = "howto";

/**
 * Asked when `?demo` carries no question of its own.
 *
 * Two collections in one sentence on purpose: the Guide answers it with a
 * safari search AND a hotel search, so the globe plots a shortlist that no
 * single legend row could have produced.
 */
export const DEMO_DEFAULT_QUESTION =
  "Two weeks in Africa next spring: the Great Migration on safari, then somewhere spectacular in Cape Town to finish.";

/**
 * The order collections switch on: sparsest first, densest last.
 *
 * By catalogue size rather than by the Explore menu's `order`, because the
 * build is a crescendo — 109 trains and 125 jets read as scattered points, and
 * the frame should only fill up once the villas and expedition sailings land.
 */
export const DEMO_BUILD_ORDER: OfferingType[] = [
  "train",
  "jet",
  "worldcruise",
  "safari",
  "yacht",
  "hotel",
  "villa",
  "cruise",
];

export type DemoMode =
  | { kind: "off" }
  | { kind: "howto" }
  | { kind: "layers" }
  | { kind: "ask"; question: string };

/** Filming modes: chrome cleared, chat kept off the saved transcript. */
export function isCapture(mode: DemoMode): boolean {
  return mode.kind === "layers" || mode.kind === "ask";
}

let atLoad: DemoMode | undefined;

/** What plays on THIS page load. Client only; "off" on the server. */
export function demoMode(): DemoMode {
  if (typeof window === "undefined") return { kind: "off" };
  if (!atLoad) atLoad = readMode();
  return atLoad;
}

/** A demo plays on this page load — the globe starts with an empty stage. */
export function demoRequested(): boolean {
  return demoMode().kind !== "off";
}

function readMode(): DemoMode {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(window.location.search);
  } catch {
    return { kind: "off" };
  }

  const raw = params.get(DEMO_PARAM);
  if (raw !== null) {
    const value = raw.trim();
    if (value.toLowerCase() === "layers") return { kind: "layers" };
    // `?demo`, `?demo=` and `?demo=1` all mean the default question.
    if (!value || value === "1" || value.toLowerCase() === "true") {
      return { kind: "ask", question: DEMO_DEFAULT_QUESTION };
    }
    return { kind: "ask", question: value };
  }

  if (params.has(HOWTO_PARAM)) {
    // One-shot: a refresh after the demo should not replay it.
    stripParam(HOWTO_PARAM);
    return { kind: "howto" };
  }

  return { kind: "off" };
}

export function stripParam(name: string) {
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(name)) return;
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  } catch {
    /* leave the URL as-is */
  }
}

/**
 * "How this works", from anywhere.
 *
 * On the home page the globe is right there, so the demo plays in place. On
 * any other page there is no globe to play it on, so this goes home and asks
 * for it there — the explainer slides follow from its end card either way.
 */
export function startHowItWorks() {
  if (document.querySelector("[data-demo-host]")) {
    window.dispatchEvent(new Event("bevvip:how-it-works"));
  } else {
    window.location.href = `/?${HOWTO_PARAM}`;
  }
}

/**
 * The stage: which collections the globe draws at all. `null` is "every
 * collection", the normal state; an array is the demo's partial build.
 */
export interface DemoStageDetail {
  keys: string[] | null;
}

/** Atlas → demo: the collections whose pins are on the map. */
export interface DemoLoadedDetail {
  keys: string[];
}

/**
 * Demo → home split: show The Guide, or leave it collapsed. `done` marks the
 * demo's last word on it — the run is over and the page is the visitor's.
 */
export interface DemoGuideDetail {
  open: boolean;
  done?: boolean;
}
