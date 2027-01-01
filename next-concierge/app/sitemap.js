// sitemap.xml — the discovery surface for crawlers.
//
// It used to list 147 URLs while the atlas held 11,102 stays and journeys,
// because there were no pages to list. There are now, for all of them: every
// property, every itinerary, every villa, and a hub above each. Answer pages
// carry their content's last-verified date.
//
// What this file submits is the high-signal core: the homepage, the hubs, the
// answer pages, the atlas hubs, the brand and operator pages, and the hotel and
// journey detail pages that carry a "Guide's take". Un-annotated supplier detail pages are
// noindex, follow and are NOT listed — the same rule the villa detail pages
// already follow. A sitemap entry for a noindexed URL asks Google to index a
// page that answers "no". Those pages stay live, linked from the hubs, and
// available to visitors, internal search, and the AI chat.
//
// Villas were the first collection handled this way, and the reason is worth
// stating because this file once went the other way. 3,902 villa detail pages
// existed with 114 of them listed here and nothing linking to the rest; the
// fix was hubs at /villas and /villas/<destination>, which is what a crawler
// is now pointed at. The detail pages under /atlas/villa are noindex, follow
// and are NOT listed — they are one template over one feed, 3,902 times, and
// the hubs above them say the same thing in text. Reachable, crawled,
// followed, deliberately not submitted.
//
// LASTMOD IS A CLAIM ABOUT THE PAGE, not about the deploy. Google uses it only
// while it keeps proving true, and this file used to stamp ~380 URLs with the
// build time every night. Each date now comes from whatever changed the page:
//
//   - feed-driven pages: data/atlas/shared/page-dates.json, which moves a date
//     only when what the page shows has changed (scripts/build-page-dates.mjs);
//   - answers: the day the copy was last verified, or its Guide's take written;
//   - atlas hubs: the day their introduction was last edited;
//   - "/" and "/browse": no lastmod. Neither has a single thing whose change
//     could be dated, and no date is better than one that means nothing.

import { ALL_ANSWERS, SITE_URL } from "@/lib/answers";
import { hotelSitemapEntries } from "@/lib/seo/hotels";
import { journeySitemapEntries } from "@/lib/seo/journeys";
import { villaSitemapEntries } from "@/lib/seo/villas";
import { supplierSitemapEntries } from "@/lib/seo/suppliers";
import { guideTakeWritten } from "@/lib/seo/guide-takes";
import { atlasSitemapEntries } from "@/lib/seo/atlas-hubs";
import pageDates from "@/data/atlas/shared/page-dates.json";

/** The later of two YYYY-MM-DD dates, either of which may be missing. */
const later = (a, b) => (!a || (b && b > a) ? b || undefined : a);

export default function sitemap() {
  const answers = ALL_ANSWERS.map((a) => ({
    url: `${SITE_URL}/answers/${a.slug}`,
    lastModified: later(a.updated, guideTakeWritten(`/answers/${a.slug}`)),
    priority: 0.9,
  }));

  const core = [
    { url: `${SITE_URL}/`, priority: 1 },
    {
      // The index changes when an answer on it does.
      url: `${SITE_URL}/answers`,
      lastModified: answers.map((a) => a.lastModified).reduce(later, undefined),
      priority: 0.9,
    },
    // Find by name. Its letter pages are noindex, follow and are not listed.
    { url: `${SITE_URL}/browse`, priority: 0.6 },
  ];

  // Hotel and journey hubs, plus the detail pages that carry a Guide's take.
  // Villa hubs only: the villa detail pages are noindex.
  // Each entry function owns its whole tree INCLUDING its root hub. Listing
  // /hotels, /villas and /journeys in `core` as well is how /villas and
  // /journeys shipped twice in one sitemap.
  const entities = [
    ...hotelSitemapEntries(),
    ...journeySitemapEntries(),
    ...villaSitemapEntries(),
    // Operator and hotel-brand pages. Single-itinerary operators are noindex
    // and so are left out here (lib/seo/suppliers.js).
    ...supplierSitemapEntries(),
  ].map((e) => ({
    ...e,
    lastModified: pageDates.pages[e.url.slice(SITE_URL.length)]?.modified,
  }));

  return [...core, ...answers, ...atlasSitemapEntries(), ...entities];
}
