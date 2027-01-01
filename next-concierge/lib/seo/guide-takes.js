// "The Guide's take" — a short travel note on a hotel, journey, answer or hub
// page.
//
// The notes are written from the page's own facts, by hand or by
// scripts/draft-guide-takes.mjs (hotel and journey pages), and reviewed as a
// pull request before they merge. This file only reads them. Keyed by page path
// ("/hotels/<destination>/<slug>", "/journeys/<collection>/<slug>",
// "/answers/<slug>", or a hub such as "/villas" or "/hotels/italy"). A listing
// that is renamed or retired leaves its note on the old path until the note
// is moved or deleted; scripts/verify-seo.mjs fails when a key no longer
// resolves to a live page.
//
// Why they exist: Search Console filed ~1,750 of these pages under "Crawled –
// currently not indexed" (November 2026). Most of their text is the supplier's
// own description, which Google already has from the supplier. A note in our
// own voice, built from the facts on the page, is the part only this site has.

import takes from "@/data/notes/guide-takes.json";

/** The note for a page path, or null when there isn't one yet. */
export function guideTake(path) {
  const entry = takes[path];
  return entry && typeof entry.note === "string" && entry.note.trim() ? entry.note.trim() : null;
}

/** The day the note was written (YYYY-MM-DD), or null when there isn't one. */
export function guideTakeWritten(path) {
  return guideTake(path) ? takes[path].written || null : null;
}
