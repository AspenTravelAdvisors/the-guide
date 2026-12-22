import type { Metadata } from "next";
import GuideChat from "@/components/GuideChat";
import AboutTheGuide from "@/components/AboutTheGuide";
import AtlasShell from "@/components/AtlasShell";
import HomeSplit from "@/components/HomeSplit";
import AtlasDemo from "@/components/AtlasDemo";
import HomeSections from "@/components/HomeSections";
import { ATLAS_TAGLINE, collectionsCompact, collectionsHeadline, internalAtlasLink } from "@/lib/atlas-config";

/**
 * The home page's canonical, which did not exist.
 *
 * Every other indexable route sets `alternates.canonical` in its own metadata
 * and the root layout sets none — so the one page with the most inbound links
 * shipped no <link rel="canonical"> at all. That is not a cosmetic gap: the
 * origin is reachable as `/`, with a trailing-slash variant, and with whatever
 * query string the atlas's own Share button appends (?style, ?flat, ?@lat,lng),
 * and each of those is a separate URL to a crawler with nothing telling it
 * which one is the page.
 *
 * It is declared HERE rather than as a default in the root layout, and that is
 * the whole design decision. A canonical on the layout is inherited by every
 * descendant that does not override it, which would have pointed /atlas/hotel
 * and /atlas/villa at the home page — telling a crawler the atlas shells are
 * duplicates of `/` rather than pages of their own. Route-level is the only
 * altitude at which "this page is the home page" is a true statement.
 *
 * The relative "/" resolves against `metadataBase` in app/layout.tsx, which is
 * SITE_URL, which is NEXT_PUBLIC_SITE_URL. One origin, one place to change it.
 */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  // The link preview's words, here for the same reason as the canonical: on
  // the layout they would be every page's. The image comes from
  // app/opengraph-image.jpg. Repeating type and siteName is not redundancy —
  // a page's openGraph replaces the layout's whole, it does not merge into it.
  openGraph: {
    type: "website",
    siteName: "Expedition Bucket List",
    url: "/",
    title: "Expedition Bucket List · The Guide",
    description:
      "Vetted luxury hotels, villas, expedition and world cruises, private jet journeys, yachts, safaris and rail journeys on one living atlas. Ask The Guide, then book with Aspen Travel Advisors.",
  },
};

// The landing page: The Guide docked over a populated globe.
//
// The heading here used to read "Living Atlas" — a proper noun for the thing
// the visitor was already looking at, which cost a decode step and returned
// nothing. And the blurb beneath it named four collections while the header
// offered seven and the legend showed however many had finished loading. All
// three now read the same canonical list.
//
// STAYS SYNCHRONOUS ON PURPOSE. The globe's Share button links back here, so
// this route has to understand ?style/?flat/?@ — but reading `searchParams`
// here would opt the landing page out of static prerendering, and a cold
// landing is exactly where that prerender is worth the most: the shell, the
// Guide panel and the atlas boot card all paint before any JS runs. AtlasShell
// reads those params itself, after mount, where they cost nothing. See
// `arrivedView` there.
/**
 * The scroller's height, as `--home-h` on `.home-scroll`, for the phone
 * layout in globals.css. The Guide there is only as tall as what it holds
 * until a conversation starts, so the stack can no longer be written as
 * fractions of one fixed-height box; the globe's frame needs the screen
 * height directly. CSS container units would give it, but they make the
 * scroller a containing block for the fixed "Ask The Guide" pill inside it
 * in some browsers.
 *
 * Inline and parser-run, so it is set before the first paint and the static
 * prerender shows no jump. A ResizeObserver keeps it current (rotation, the
 * phone's address bar, the nav wrapping). Without JS, the CSS fallback is
 * the screen less the phone nav's ~180px.
 */
const HOME_H_SCRIPT =
  "(function(){var s=document.currentScript.parentNode;function f(){s.style.setProperty('--home-h',s.clientHeight+'px')}f();if(window.ResizeObserver)new ResizeObserver(f).observe(s)})()";

// THE LONG HOMEPAGE (2026-11). The Guide and the globe are still the first
// screen, unchanged, but they now sit at the top of a scrolling column with a
// magazine below: one section per collection, questions, and booking. See
// lib/home-sections.js for why and for the rules that pick what is shown.
//
// `.app` is pinned to the viewport and never scrolls (globals.css), the way
// every document page here works: `.home-scroll` is the scroller, and the
// split is given a height a little short of it so the season's opening lines
// show below the globe and say "there is more". On phones The Guide comes first
// and the globe sits framed below it (globals.css). The globe keeps one finger
// and the plain wheel while it is in view, and the page has them otherwise
// (sharesPageScroll, see sharePageScroll in AtlasShell).
export default function Home() {
  return (
    // suppressHydrationWarning: the script below writes --home-h onto this
    // element's style before React hydrates it.
    <div className="home-scroll" suppressHydrationWarning>
    <script dangerouslySetInnerHTML={{ __html: HOME_H_SCRIPT }} />
    <HomeSplit
      chat={<GuideChat about={<AboutTheGuide />} />}
      atlas={
        <>
          <div className="home-atlas-head">
            {/* The heading was "The whole collection, mapped" — true, and it
                answered a question nobody asks. A visitor looking at a globe
                already knows it's a map; what they can't tell is whether it
                holds eleven properties or eleven thousand, and that is the
                whole proposition. Lead with the number. See collectionsHeadline. */}
            <h2>{collectionsHeadline()}</h2>
            {/* One blurb, two lengths: phones swap in the short line via CSS. */}
            {/* Two lines, hard limit. This block is absolutely positioned
                directly above the map legend; a third line lands on top of it.
                The CSS clamps it as a backstop, but keep the copy short. */}
            <p>
              <span className="blurb-full">
                {/* Tagline first: the counts run long and the clamp cuts the
                    end, and the how-to is the part that must always show. */}
                {ATLAS_TAGLINE} {collectionsCompact()}.
              </span>
              <span className="blurb-short">
                Hotels, villas, expeditions, world cruises, rail, yachts and jets — mapped.
              </span>
            </p>
          </div>
          <AtlasShell
            type="hotel"
            region={null}
            externalLink={internalAtlasLink("hotel")}
            scope="all"
            // The one surface that owns its view through the URL alone: it has
            // no filters, so ?style/?flat/?@ is the whole of what a shared link
            // says. Turns on both the Share button and the shell's own reading
            // of those params on arrival.
            selfShare
            // No `ambientTour`. The four captioned pins it walked the globe
            // through are replaced by the demo below, which on request builds
            // the whole inventory one collection at a time — the same
            // idea (teach the inventory with the product, ask for nothing
            // back), told with all twelve thousand pins instead of four.
            // The collections panel is back, and it is a different control
            // than the one that was removed. That one was seven independent
            // hide/show switches over the most valuable corner of the only
            // thing on the page — a filter offered to people who are not
            // filtering. This one solos: a click isolates a collection, so the
            // panel answers "show me only the yachts" in one gesture and reads
            // as a key to the pin colours the rest of the time. On phones it
            // collapses to a pill and gives the corner back entirely.
            showLegend
            sharesPageScroll
          />
          {/* The globe's demonstration: "How this works", and the `/?demo`
              captures. It plays only when asked for. Reads the URL and storage
              after mount, so the static prerender above is untouched. See
              lib/demo.ts. */}
          <AtlasDemo />
        </>
      }
    />
    <HomeSections />
    </div>
  );
}
