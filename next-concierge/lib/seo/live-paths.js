// Every address the feeds currently build a page for.
//
// Server and script use only: it loads every feed.

import { allHotels, hotelDestinations } from "@/lib/seo/hotels";
import { JOURNEY_COLLECTIONS, journeysIn } from "@/lib/seo/journeys";
import { hotelBrands, journeyOperators } from "@/lib/seo/suppliers";
import { villaDestinations, villaPath } from "@/lib/seo/villas";

export function livePaths() {
  return new Set([
    "/hotels",
    "/hotels/brands",
    "/journeys",
    "/villas",
    ...hotelDestinations().map((d) => `/hotels/${d.destination}`),
    ...allHotels().map((h) => h.path),
    ...hotelBrands().map((b) => b.path),
    ...JOURNEY_COLLECTIONS.flatMap((c) => [
      `/journeys/${c}`,
      ...journeysIn(c).map((j) => j.path),
      ...journeyOperators(c).map((o) => o.path),
    ]),
    ...villaDestinations().flatMap((d) => [
      `/villas/${d.destinationSlug}`,
      ...d.villas.map(villaPath),
    ]),
  ]);
}
