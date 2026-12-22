"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import AtlasDock from "./AtlasDock";
import type { DemoGuideDetail } from "@/lib/demo";

// Base Camp is atlas-first at every size: the Living Atlas owns the full stage
// and The Guide floats over it.
//
// ARRIVAL: until something has been asked, the Guide is the page's opening
// question — the headline, the box and what happens next, in a card wide enough
// to lead, with the globe whole beside it (home--arrival). The first question
// turns that same card into the docked panel; Start over turns it back.
//
// Desktop/tablet (>640px): the chat is a docked panel on the left — Google
// Maps' desktop grammar. Its width drags at the right edge (persisted), a tab
// on that edge collapses it to a floating "Ask The Guide" pill for full-map
// immersion, and the collapsed/open state is the home--panel-closed class.
//
// Phones (≤640px): the chat is a bottom sheet with three detents — parked
// off-screen behind the atlas dock's pill, half-height (map animating above),
// or nearly full for reading — driven by the home--sheet-* classes. The two
// state machines are independent; each breakpoint's CSS reads only its own.
//
// Whenever either state changes the panel/sheet footprint, we dispatch
// "bevvip:atlas-refit" so the atlas re-frames plotted results (and recenters
// its ambient camera) into the strip of map that remains visible.

const WIDTH_KEY = "bevvip.basecamp.guideW";
const MIN_W = 420; // narrowest width where the booking strip's date windows still show a full mm/dd/yyyy
const MAX_W = 680; // …and the map keeps the frame.
const DEFAULT_W = 440;
const PANEL_GAP = 16; // .home-chat's CSS left offset
/** The opening card's width: room for the question to lead, never half the globe. */
const ARRIVAL_W = "clamp(400px, 42vw, 580px)";

type SheetState = "pill" | "half" | "full";

export default function HomeSplit({ chat, atlas }: { chat: ReactNode; atlas: ReactNode }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [guideW, setGuideW] = useState(DEFAULT_W);
  const [dragging, setDragging] = useState(false);

  // Desktop panel open/closed. Phones never toggle this (the tab and pill that
  // drive it are hidden there), so the sheet styles are unaffected by it.
  //
  // STARTS OPEN. It used to rest as a small pill in the corner, on the reasoning
  // that a panel sliding over the map is a pop-up. That holds for something
  // that arrives after the page does; this is there from the first paint, as
  // part of it. What the pill cost was the question itself: a desktop visitor
  // never saw "Where are you headed next?" at all. The edge tab still closes it
  // for the full map, and the pill brings it back.
  const [panelOpen, setPanelOpen] = useState(true);
  // True until a conversation exists. GuideChat announces both directions.
  const [arrival, setArrival] = useState(true);

  // Mobile chat-sheet detent.
  //
  // Rests at "pill", and that reverses an older rule ("opens at half, not
  // pill") on purpose. That rule put the composer on screen at load so a
  // visitor could type at once; what it also did was cover half a 390px map
  // with a sheet nobody asked for. The Guide is now one tap away on the atlas
  // dock's pill, and comes up by itself only when something the visitor did
  // needs it — a chip, a pin's "Ask The Guide", an ?ask= link.
  const [sheet, setSheet] = useState<SheetState>("pill");
  // The detent, readable from event handlers that must not re-subscribe every
  // time it changes — see the map-gesture listener's `down`.
  const sheetRef = useRef<SheetState>("pill");
  sheetRef.current = sheet;

  const requestRefit = useCallback(() => {
    window.setTimeout(() => window.dispatchEvent(new Event("bevvip:atlas-refit")), 420);
  }, []);

  // An ?ask= link: the visitor came to read the answer it is about to stream,
  // so the phone sheet comes up with it. (The desktop panel is already open.)
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get("ask")?.trim()) setSheet("half");
    } catch {
      /* no query / unavailable */
    }
  }, []);

  /*
   * The demo parks the Guide and brings it back (lib/demo.ts). Always wired:
   * "How this works" starts the demo on a home page that has been open for a
   * while. When the run is over (`done`) the panel returns however it ended:
   * the question box is the page's resting state, not something to earn back.
   */
  useEffect(() => {
    const onDemoGuide = (e: Event) => {
      const { open = false, done = false } = (e as CustomEvent<DemoGuideDetail>).detail ?? {};
      setSheet(open ? "half" : "pill");
      setPanelOpen(open || done);
      requestRefit();
    };
    window.addEventListener("bevvip:demo-guide", onDemoGuide as EventListener);
    return () => window.removeEventListener("bevvip:demo-guide", onDemoGuide as EventListener);
  }, [requestRefit]);

  // Starting over, inside an open sheet, settles it back to half height.
  useEffect(() => {
    function onSession(e: Event) {
      const active = !!(e as CustomEvent<{ active?: boolean }>).detail?.active;
      // An open sheet settles back to half; a collapsed one stays collapsed —
      // the transcript loading empty on arrival sends this too, and must not
      // be what opens the Guide.
      if (!active) setSheet((s) => (s === "pill" ? s : "half"));
      // The card changes width as it becomes the panel: re-frame the globe.
      setArrival(!active);
      requestRefit();
    }
    window.addEventListener("bevvip:guide-session", onSession as EventListener);
    return () => window.removeEventListener("bevvip:guide-session", onSession as EventListener);
  }, [requestRefit]);

  const setSheetAndRefit = useCallback(
    (next: SheetState | ((s: SheetState) => SheetState)) => {
      setSheet((prev) => {
        const value = typeof next === "function" ? next(prev) : next;
        if (value !== prev) requestRefit();
        return value;
      });
    },
    [requestRefit],
  );

  const focusComposer = useCallback(() => {
    window.setTimeout(() => {
      document
        .querySelector<HTMLTextAreaElement>(".home-chat .composer textarea")
        ?.focus({ preventScroll: true });
    }, 460);
  }, []);

  // Open the Guide because the visitor asked something. Focusing the composer
  // (pill tap) raises the keyboard; chip taps skip it so the streaming reply
  // gets the room.
  //
  // Both layouts, not just the phone sheet. The desktop panel used to be open
  // whenever anyone could ask, so this never had to open it; now it rests
  // collapsed, and a question from a pin would stream into a closed panel.
  // Each breakpoint's CSS reads only its own state, so setting both is safe.
  const openChat = useCallback(
    (focus: boolean) => {
      // The long homepage on a phone has no sheet to raise: The Guide sits at
      // the top of the page, above the globe. Bring it back into view instead.
      const scroller = rowRef.current?.closest<HTMLElement>(".home-scroll");
      if (scroller && window.matchMedia("(max-width: 640px)").matches) {
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scroller.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
      }
      setSheetAndRefit((s) => (s === "pill" ? "half" : s));
      setPanelOpen((prev) => {
        if (!prev) requestRefit();
        return true;
      });
      if (focus) focusComposer();
    },
    [setSheetAndRefit, focusComposer, requestRefit],
  );

  /*
   * An ask from the map raises the sheet.
   *
   * On a phone the chat is a bottom sheet resting at "pill", so a question sent
   * from a pin popup would stream its answer into something the traveller
   * cannot see. Same event the atlas dock opens on, so every surface that can
   * ask gets the same behaviour without knowing where it is.
   */
  useEffect(() => {
    const onOpen = () => openChat(false);
    window.addEventListener("bevvip:guide-open", onOpen);
    return () => window.removeEventListener("bevvip:guide-open", onOpen);
  }, [openChat]);

  /**
   * On a phone, ANY deliberate gesture on the map parks the Guide — tap, spin,
   * drag, pinch. Same result as "Full map ▾", minus having to find the button.
   *
   * It started as tap-only, which was too narrow: spinning the globe is the
   * clearest possible statement that you want to look at the map, and it left
   * the conversation covering half of it. Reaching for the map at all is the
   * signal; there is no separate decision to collect.
   *
   * Fires on pointerUP, not down, and that ordering is the whole trick. Parking
   * the sheet resizes the map, and resizing it mid-drag fights the gesture
   * you are still making — the globe stutters under your thumb. Waiting for the
   * gesture to finish costs nothing perceptible and keeps the spin smooth.
   *
   * Listeners are passive and on the capture phase: this observes the gesture,
   * it never intercepts it, so Mapbox still receives everything. Desktop is
   * untouched — there is no sheet, and the panel sits beside the map rather
   * than over it.
   */
  const atlasRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = atlasRef.current;
    if (!el) return;

    let armed = false;

    const down = (e: PointerEvent) => {
      // Re-checked per gesture rather than once on mount: a rotate or a resize
      // can cross the breakpoint without remounting this component.
      // `isPrimary` so the second finger of a pinch doesn't arm a second time.
      //
      // `sheetRef.current !== "pill"` is what keeps this rule from fighting the
      // ambient tour. Parking is for a sheet that was IN THE WAY when you
      // reached past it; a sheet already parked has nothing to get out of.
      // Without the check, touching the map during the tour ran both responses
      // on one gesture — the atlas announcing the interruption (which reveals
      // the Guide) and this parking it again — and whichever landed second won.
      // The visitor's own gesture would have decided it, at random.
      armed =
        window.matchMedia("(max-width: 640px)").matches &&
        e.isPrimary &&
        sheetRef.current !== "pill";
    };
    const settle = () => {
      if (!armed) return;
      armed = false;
      // Already parked → setSheetAndRefit sees no change and skips the refit,
      // so touching an already-full map costs nothing.
      setSheetAndRefit("pill");
    };

    el.addEventListener("pointerdown", down, { capture: true, passive: true });
    el.addEventListener("pointerup", settle, { capture: true, passive: true });
    el.addEventListener("pointercancel", settle, { capture: true, passive: true });
    return () => {
      el.removeEventListener("pointerdown", down, true);
      el.removeEventListener("pointerup", settle, true);
      el.removeEventListener("pointercancel", settle, true);
    };
  }, [setSheetAndRefit]);

  const togglePanel = useCallback(
    (open: boolean, focus = false) => {
      setPanelOpen((prev) => {
        if (prev !== open) requestRefit();
        return open;
      });
      if (open && focus) focusComposer();
    },
    [requestRefit, focusComposer],
  );

  // Sheet handle gestures (phones): swipe up grows a detent, swipe down
  // shrinks; a tap toggles half ↔ full. The gesture flags itself so the
  // tap-click that follows touchend doesn't double-step.
  const swipeStartY = useRef<number | null>(null);
  const swipeConsumed = useRef(false);
  const onHandleTouchStart = useCallback((e: React.TouchEvent) => {
    swipeStartY.current = e.touches[0].clientY;
  }, []);
  const onHandleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const y0 = swipeStartY.current;
      swipeStartY.current = null;
      if (y0 == null) return;
      const dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dy) < 24) return; // a tap — let the click handler toggle
      swipeConsumed.current = true;
      setSheetAndRefit((s) => {
        if (dy < 0) return s === "half" ? "full" : s; // swipe up grows
        return s === "full" ? "half" : "pill"; // swipe down shrinks
      });
    },
    [setSheetAndRefit],
  );
  const onHandleClick = useCallback(() => {
    if (swipeConsumed.current) {
      swipeConsumed.current = false;
      return;
    }
    setSheetAndRefit((s) => (s === "full" ? "half" : "full"));
  }, [setSheetAndRefit]);

  // Restore a saved panel width on mount (client-only so SSR stays at the
  // default).
  useEffect(() => {
    const saved = Number(window.localStorage.getItem(WIDTH_KEY));
    if (Number.isFinite(saved) && saved >= MIN_W && saved <= MAX_W) setGuideW(saved);
  }, []);

  const clampW = useCallback((w: number) => {
    const row = rowRef.current;
    // Never let the panel take more than ~55% of the stage from the map.
    const max = row ? Math.min(MAX_W, Math.round(row.getBoundingClientRect().width * 0.55)) : MAX_W;
    return Math.min(max, Math.max(MIN_W, Math.round(w)));
  }, []);

  useEffect(() => {
    if (!dragging) return;

    const onMove = (e: PointerEvent) => {
      const row = rowRef.current;
      if (!row) return;
      // Pointer measured from the panel's left edge → new panel width. The map
      // beneath is full-bleed and never resizes, so no Mapbox nudges needed.
      setGuideW(clampW(e.clientX - row.getBoundingClientRect().left - PANEL_GAP));
    };
    const onUp = () => {
      setDragging(false);
      setGuideW((w) => {
        window.localStorage.setItem(WIDTH_KEY, String(w));
        return w;
      });
      requestRefit(); // plotted results re-frame beside the new width
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [dragging, clampW, requestRefit]);

  // Keyboard nudges for accessibility (focus the handle, then arrow keys).
  const onKeyDown = (e: React.KeyboardEvent) => {
    let next = guideW;
    if (e.key === "ArrowRight") next = clampW(guideW + 16); // wider panel
    else if (e.key === "ArrowLeft") next = clampW(guideW - 16); // more map
    else if (e.key === "Home") next = DEFAULT_W;
    else return;
    e.preventDefault();
    setGuideW(next);
    window.localStorage.setItem(WIDTH_KEY, String(next));
    requestRefit();
  };

  return (
    <div
      ref={rowRef}
      className={`home${dragging ? " dragging" : ""}${
        arrival ? " home--arrival" : ""
      } home--sheet-${sheet}${panelOpen ? "" : " home--panel-closed"}`}
      style={{ "--guide-panel-w": arrival ? ARRIVAL_W : `${guideW}px` } as CSSProperties}
    >
      <aside className="home-atlas" ref={atlasRef}>{atlas}</aside>
      <div className="home-chat">
        <div className="home-chat-handle">
          <button
            type="button"
            className="hch-drag"
            aria-label={
              sheet === "full" ? "Shrink The Guide to half height" : "Expand The Guide"
            }
            onClick={onHandleClick}
            onTouchStart={onHandleTouchStart}
            onTouchEnd={onHandleTouchEnd}
          >
            <span className="hch-grip" aria-hidden="true" />
            {/* The label used to read "— swipe up", advertising a gesture as
                the way in, when the whole handle has always been tappable too.
                Naming the tap makes the sheet discoverable without teaching a
                gesture first; the swipe still works for those who try it. */}
            <span className="hch-label">
              The <b>Guide</b>
              {sheet === "full" ? " — tap to shrink" : " — tap to expand"}
            </span>
          </button>
          <button
            type="button"
            className="hch-map"
            aria-label="Hide the conversation and show the full map"
            onClick={() => setSheetAndRefit("pill")}
          >
            Full map ▾
          </button>
        </div>
        {chat}
      </div>
      <div
        className="home-gutter"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize The Guide panel"
        aria-valuenow={guideW}
        aria-valuemin={MIN_W}
        aria-valuemax={MAX_W}
        tabIndex={0}
        onPointerDown={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onKeyDown={onKeyDown}
      >
        <span className="home-gutter-grip" aria-hidden="true" />
      </div>
      <button
        type="button"
        className="guide-tab"
        aria-expanded={panelOpen}
        aria-label="Hide The Guide panel"
        title="Hide The Guide — full map"
        onClick={() => togglePanel(false)}
      >
        ‹
      </button>
      <button type="button" className="guide-pill" onClick={() => togglePanel(true, true)}>
        <span className="gp-av" aria-hidden="true">
          G
        </span>
        Ask The Guide…
      </button>
      <AtlasDock onOpenChat={openChat} />
    </div>
  );
}
