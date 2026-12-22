"use client";

// SiteNav — the header's right side.
//
// This replaces a row of eight tabs (The Guide · Jets · Yachts · Hotels ·
// Villas · Expeditions · World Cruises · Rails) that scrolled sideways whenever
// it didn't fit, which on a phone meant part of the product was simply
// invisible. Worse, it asked the visitor to translate their intent ("somewhere
// warm in February") into our vessel taxonomy before they could click anything
// — the exact translation The Guide exists to do for them.
//
// So: the seven collections collapse into one Explore menu, ordered by how
// often travelers ask for them (lib/atlas-config COLLECTIONS, the single
// canonical list). That frees the one header slot that matters — a persistent
// route to a human, which the app previously did not have anywhere.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { COLLECTIONS, collectionPhrase, collectionsByIntent } from "@/lib/atlas-config";
import { openAdvisor, ADVISOR_CTA_COLD } from "./AdvisorRequest";
import { tourOpened } from "@/lib/analytics";
import { startHowItWorks } from "@/lib/demo";
import { useBucketCount } from "@/lib/bucket-list";

export default function SiteNav() {
  const pathname = usePathname();
  const saved = useBucketCount();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const activeType = pathname?.startsWith("/atlas/") ? pathname.split("/")[2] : null;
  const active = COLLECTIONS.find((c) => c.type === activeType) ?? null;

  // Close on outside click / Esc — a menu that traps you is worse than a tab row.
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Navigating closes the menu.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <nav className="site-nav">
      <Link className="nav-link" href="/" data-active={pathname === "/" ? "true" : undefined}>
        The Guide
      </Link>

      <div className="nav-explore" ref={wrapRef}>
        <button
          type="button"
          className="nav-link"
          aria-haspopup="menu"
          aria-expanded={open}
          data-active={active ? "true" : undefined}
          onClick={() => setOpen((v) => !v)}
        >
          {active ? active.nav : "Explore"}
          <span className="nav-caret" aria-hidden="true">
            ▾
          </span>
        </button>

        {open && (
          <div className="nav-menu" role="menu">
            {/*
              For the visitor who already knows the name. First, because it is
              the one entry here that needs no decision about category — and
              it is not a map, so it sits above the caption that says "on a
              map" rather than under it.
            */}
            <Link
              role="menuitem"
              className="nav-menu-find"
              href="/browse"
              data-active={pathname?.startsWith("/browse") ? "true" : undefined}
            >
              <svg className="nav-menu-find-glyph" viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
                <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12.7 12.7 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span>
                <span className="nav-menu-view-label">Find by name</span>
                <span className="nav-menu-view-blurb">Every hotel, villa &amp; journey, A–Z</span>
              </span>
            </Link>
            <div className="nav-menu-cap">Browse the collection on a map</div>
            {/*
              Grouped by INTENT, not by inventory type (D4). A flat list of
              seven asked the visitor to know our taxonomy before they could
              look at anything — and "Hotels" vs "Villas" is a distinction in
              how the inventory is filed, not in what the traveller wants.
              Groups come from collectionsByIntent(), which derives from
              COLLECTIONS, so a new collection cannot go missing from here.
            */}
            {collectionsByIntent().map((group) => (
              <div key={group.key} className="nav-menu-group">
                <div className="nav-menu-group-head">
                  <span className="nav-menu-group-label">{group.label}</span>
                </div>
                {group.items.map((c) => (
                  <div key={c.type} className="nav-menu-entry">
                    <Link
                      role="menuitem"
                      className="nav-menu-item"
                      href={`/atlas/${c.type}`}
                      data-active={c.type === activeType ? "true" : undefined}
                    >
                      <i className="nav-dot" style={{ background: c.color }} aria-hidden="true" />
                      <span className="nav-menu-label">{c.nav}</span>
                      <span className="nav-menu-count">{collectionPhrase(c).split(" ")[0]}</span>
                    </Link>
                    {/*
                      A collection's second view, where it has one (hotels: the
                      Google Photorealistic 3D engine). It hangs off its
                      collection rather than sitting in the list as a peer,
                      because it is not another thing to browse — it is another
                      way to look at the same 2,475 hotels.
                    */}
                    {(c.views ?? []).map((v) => (
                      <Link
                        key={v.key}
                        role="menuitem"
                        className="nav-menu-view"
                        href={`/atlas/${c.type}?${v.query}`}
                      >
                        <span className="nav-menu-view-label">{v.label}</span>
                        <span className="nav-menu-view-blurb">{v.blurb}</span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            ))}
            <div className="nav-menu-foot">
              {/* Counted, not spelled out: the copy used to say "all seven"
                  while the list beside it was generated. */}
              Not sure which? <Link href="/">Just describe the trip</Link> — The Guide searches
              all {COLLECTIONS.length}.
            </div>
          </div>
        )}
      </div>

      <Link
        className="nav-link"
        href="/answers"
        data-active={pathname?.startsWith("/answers") ? "true" : undefined}
      >
        Answers
      </Link>

      {/*
        The list, always there.

        It used to appear only once something was saved, so that an empty list
        did not nag. The cost: the feature the site is named after was invisible
        to everyone who had not already found it, and nobody saved anything. The
        count still waits for something to count — "Bucket List", never "(0)".
        On a phone it is the heart alone (globals.css).
      */}
      <Link
        className="nav-link nav-saved"
        href="/bucket-list"
        data-active={pathname?.startsWith("/bucket-list") ? "true" : undefined}
        aria-label={saved > 0 ? `Bucket List, ${saved} saved` : "Bucket List"}
      >
        <span className="nav-saved-glyph" aria-hidden="true">{saved > 0 ? "♥" : "♡"}</span>
        <span className="nav-saved-word">Bucket List</span>
        {saved > 0 && <span className="nav-saved-count">{saved}</span>}
      </Link>

      {/* The tour used to hijack the "The Guide" tab: on the home page that tab
          swallowed the click and opened a modal instead of navigating. Same
          control, two behaviors, no signal. It gets its own link now. */}
      <button
        type="button"
        className="nav-link nav-how"
        onClick={() => {
          tourOpened();
          // The globe demo first, the explainer slides from its end card.
          startHowItWorks();
        }}
      >
        How this works
      </button>

      <button
        type="button"
        className="nav-cta"
        onClick={() => openAdvisor({ source: "header" })}
        aria-label={ADVISOR_CTA_COLD}
      >
        <span className="nav-cta-long">{ADVISOR_CTA_COLD}</span>
        <span className="nav-cta-short" aria-hidden="true"><span className="nav-cta-ask">Ask an </span>advisor</span>
      </button>
    </nav>
  );
}
