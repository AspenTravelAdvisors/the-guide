// What each sitemap page shows, reduced to the facts a reader would notice.
//
// The sitemap used to stamp ~380 of its 443 URLs with the build time, so every
// nightly deploy told Google that everything had changed. Google stops
// believing a <lastmod> that does that. A date is only worth sending when it
// moves with the page, and this module is the definition of "the page moved":
// scripts/build-page-dates.mjs fingerprints what is returned here and keeps the
// old date for as long as the fingerprint holds.
//
// What is left out, on purpose, because it moves without the page saying
// anything new:
//   - Virtuoso review tallies ("97% of 213 advisors"), which tick up most weeks;
//   - "nearby" and "related" lists, which describe other pages;
//   - departure totals on the hubs and operator pages, which fall every time a
//     ship sails;
//   - sailings that have simply departed (see `dates` below).
//
// Read by scripts, through scripts/lib/site-modules.mjs. No page imports it.

import { allHotels, hotelDestinations } from "@/lib/seo/hotels";
import { JOURNEY_COLLECTIONS, journeysIn, collectionMeta } from "@/lib/seo/journeys";
import { hotelBrands, journeyOperators } from "@/lib/seo/suppliers";
import { villaDestinations } from "@/lib/seo/villas";
import { guideTake } from "@/lib/seo/guide-takes";
import { isIndexableDetail } from "@/lib/seo/index-policy";

const offers = (list) =>
  (list || []).map((p) => [p.name, p.endDate || p.dates || null, p.description || null]);

const hotelContent = (h) => [
  h.name, h.address, h.city, h.adminRegion, h.country, h.program, h.perksYear,
  h.summary, h.description, h.vipUpgrades, offers(h.promotions), h.inTheKnow,
  h.category, h.propertyType, h.brand, h.chain, h.numberOfRooms, h.nearestAirport,
  h.vibes, h.experiences, h.sustainability, h.roomAmenities, h.thumb,
  (h.rooms || []).map((r) => [r.name, r.description]),
];

const hotelRow = (h) => [h.path, h.name, h.city, h.category, h.program, (h.vipUpgrades || []).length, Boolean(h.hasPromotion)];

const journeyContent = (j) => [
  j.title, j.operator, j.vessels, j.regions, j.countries, j.days, j.onDemand, j.window,
  j.description, j.included, offers(j.promotions), j.thumb,
  j.itinerary.map((s) => [s.startDay, s.endDay, s.name]),
];

const journeyRow = (j) => [j.path, j.title, j.days, [...j.vessels].sort(), [...j.regions].sort(), j.onDemand];

/** Feed order is not content: a list is compared as the page sorts it. */
const byPath = (rows) => rows.sort((a, b) => String(a[0]).localeCompare(String(b[0])));

/**
 * Every feed-driven sitemap page: `{ path, content, dates? }`.
 *
 * `dates` is the list of departures on an itinerary page, kept apart from
 * `content` so that a sailing leaving port, and dropping off the feed the next
 * night, is not mistaken for an edit. A date added, or a future one withdrawn,
 * still is.
 */
export function pageContents() {
  const pages = [];
  const add = (path, content, dates) =>
    pages.push({ path, content: [content, guideTake(path)], ...(dates && { dates }) });

  const countries = hotelDestinations();
  add("/hotels", countries.map((d) => [d.destination, d.count]).sort());
  for (const d of countries) add(`/hotels/${d.destination}`, byPath(d.hotels.map(hotelRow)));
  for (const h of allHotels()) if (isIndexableDetail(h.path)) add(h.path, hotelContent(h));

  const brands = hotelBrands();
  add("/hotels/brands", byPath(brands.map((b) => [b.path, b.name, b.hotels.length])));
  for (const b of brands) {
    add(b.path, [
      b.name, b.profile?.summary || null, b.amenities.map((a) => a.text).sort(),
      byPath(b.hotels.map((h) => [h.path, h.name, h.city, h.numberOfRooms, h.program, h.perksYear])),
    ]);
  }

  add("/journeys", JOURNEY_COLLECTIONS.map((c) => [c, collectionMeta(c).blurb, journeysIn(c).length]));
  for (const c of JOURNEY_COLLECTIONS) {
    const items = journeysIn(c);
    add(`/journeys/${c}`, byPath(items.map(journeyRow)));
    for (const o of journeyOperators(c)) {
      if (!o.indexable) continue;
      add(o.path, [o.name, o.profile?.summary || null, o.vesselFacts, byPath(o.itineraries.map(journeyRow))]);
    }
    for (const j of items) {
      if (!isIndexableDetail(j.path)) continue;
      const dates = [...new Set(j.departures.map((d) => d.startDate).filter(Boolean))].sort();
      add(j.path, journeyContent(j), dates);
    }
  }

  const villas = villaDestinations();
  add("/villas", villas.map((d) => [d.destinationSlug, d.count]).sort());
  for (const d of villas) {
    add(`/villas/${d.destinationSlug}`, byPath(d.villas.map((v) => [v.id, v.name, v.location, v.sleeps, v.bedrooms, v.bathrooms, Boolean(v.hasSpecials)])));
  }
  return pages;
}
