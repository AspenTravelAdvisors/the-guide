// Which hotel and journey detail pages search engines are asked to index.
//
// A supplier description is already on the supplier's own site. The pages
// worth submitting are the ones that also carry a "Guide's take" — a note in
// this site's own voice. A "Been here" badge is a first-hand signal, but it
// adds no original text, and a ship- or cruise-line-level visit would pull
// dozens of itinerary pages back into the index. Visited-only pages stay
// live, linked, and noindex.
//
// The villa detail pages already use this pattern: noindex, follow, kept
// out of the sitemap, self-canonical left in place. See
// app/atlas/villa/[destination]/[slug]/page.jsx.

import { guideTake } from "@/lib/seo/guide-takes";

/** True when a hotel or journey detail path has a Guide's take. */
export function isIndexableDetail(path) {
  return Boolean(guideTake(path));
}

/**
 * Robots metadata for a hotel or journey detail page.
 * Indexable pages omit the directive so they inherit the default.
 * Un-annotated pages stay followable, matching the villa detail pages.
 */
export function detailRobots(path) {
  return isIndexableDetail(path) ? undefined : { index: false, follow: true };
}
