// The eight /atlas/<type> maps as pages a search engine can read.
//
// They were noindex because each was a map and nothing else: a title, a header,
// and content that arrived after the JavaScript ran. The introductions here are
// what changed. Every atlas now says, in server-rendered text, what is on the
// map, when to go, how to choose, and where the readable lists are.
//
// Rules for editing an introduction:
//   - Only what the feeds bear out. Seasons and operators below were read off
//     the departures in data/atlas.
//   - No counts. The header states the live one.
//   - Change `updated` with the words: it is the page's <lastmod>.
//   - House voice (lib/guide-prompt.js): no em dashes, no "bucket list", no
//     "once in a lifetime", nothing that implies a discount.
//
// Titles are printed whole, with no site suffix, so they stay short enough to
// survive a results page. verify:seo checks length and uniqueness.

import { SITE_URL } from "@/lib/site-url";

export const ATLAS_HUBS = {
  hotel: {
    title: "Luxury Hotel Map: Vetted Stays With VIP Benefits | The Guide",
    description:
      "A world map of the luxury hotels Aspen Travel Advisors books, with the VIP benefits on file for each. Browse by place, then see the actual building in 3D.",
    heading: "How to read the hotel map",
    paragraphs: [
      "Every hotel here is one Aspen Travel Advisors can book with benefits attached. The usual set is breakfast for two, an upgrade when the house has a better room free, and a credit to spend on property. The inventory comes through Virtuoso and the hotel groups' own partner programs, so the sorting out of what belongs has already been done.",
      "Start with the reason for the trip, not the star count. City hotels and beach resorts make up most of the map, with ski hotels, spa resorts and lodges filling in the wilder corners. Open a property and look at it in 3D before you fall for the photographs: you can see how far the sand is, what stands next door, and which way the rooms face. When you are down to two or three, an advisor can tell you which room category is worth paying for and which one only sounds like it.",
    ],
    links: [
      ["/hotels", "Every hotel, by country"],
      ["/hotels/brands", "Hotels by brand"],
      ["/answers/virtuoso-perks-vs-booking-direct", "Virtuoso benefits or booking direct"],
      ["/answers/hotel-brand-advisor-programs-compared", "The brand programs compared"],
    ],
    updated: "2026-12-31",
  },
  villa: {
    title: "Private Villa Map: Homes for Families and Groups | The Guide",
    description:
      "Map private villas from Hawaii and St. Barts to Tuscany by bedrooms, guests and nightly rate, then have an Aspen advisor arrange the stay.",
    heading: "How to choose a villa from the map",
    paragraphs: [
      "A villa earns its keep when the trip is about the people you brought: three generations at one table, a pool nobody has to reserve, children asleep down the hall while dinner runs long. Hawaii, St. Barthélemy, Italy, France and Colorado hold the deepest choice here, with the wider Caribbean close behind.",
      "Set the number of bedrooms first, then the place, then the rate. Bedrooms decide more than guest counts do, because a house that sleeps twelve may be counting sofa beds. Some of the larger houses rent in part, which is worth knowing if your group is six and the view belongs to a house for twelve. Before you commit, ask what the staff actually do and on which days. A cook, a daily cleaner and a number to call are three different things, and that answer changes the week more than the infinity edge does.",
    ],
    links: [
      ["/villas", "Every villa, by destination"],
      ["/answers/villa-vs-resort-for-a-family-of-10", "Villa or resort for a family of ten"],
      ["/answers/what-does-a-fully-staffed-luxury-villa-include", "What a staffed villa includes"],
      ["/answers/best-caribbean-villas-for-12-guests", "Caribbean villas for twelve"],
    ],
    updated: "2026-12-31",
  },
  cruise: {
    title: "Expedition Cruise Map: Antarctica to the Arctic | The Guide",
    description:
      "Map small-ship expedition cruises by region, ship and month: Antarctica, the Arctic, Galápagos and beyond, with each route drawn and every departure listed.",
    heading: "How to choose an expedition from the map",
    paragraphs: [
      "On an expedition ship the itinerary is a plan and the weather is the editor. Mornings go to Zodiac landings, afternoons to whatever the ice allows, and the person who spotted the bear is usually the one giving the lecture after dinner. The map draws each route as it is meant to run, across lines that include PONANT, Seabourn, HX, Lindblad, Silversea, Aurora, Quark and Aqua.",
      "Pick the season before you pick the ship. Antarctica runs from about November to March, the Arctic from May to September, and the Galápagos all year. Then ask how many passengers the ship carries, because in the places with landing limits that number decides how long you stand on shore and how long you wait for your turn. Skip the longest itinerary if it is your first: a shorter trip with more landings beats extra days of open water.",
    ],
    links: [
      ["/journeys/cruise", "Every expedition itinerary, by operator"],
      ["/answers/best-month-to-visit-antarctica", "The best month for Antarctica"],
      ["/answers/best-arctic-expedition-svalbard-greenland-northwest-passage", "Svalbard, Greenland or the Northwest Passage"],
      ["/answers/best-time-to-visit-galapagos", "When to visit the Galápagos"],
    ],
    updated: "2026-12-31",
  },
  worldcruise: {
    title: "World Cruise Map: Full Voyages and Segments | The Guide",
    description:
      "World cruises and grand voyages drawn port by port, from six-week segments to full circumnavigations, across Cunard, Seabourn, Oceania, Viking and others.",
    heading: "How to choose a world cruise from the map",
    paragraphs: [
      "A world cruise is less a holiday than a change of address. You unpack once, learn the names of the people at the next table, and wake up most weeks on a different ocean. The map lays out each voyage in order, port by port, so you can see where the ship lingers and where the long runs of sea days fall.",
      "January is the great departure month, when much of the fleet turns toward warmer water. If four months away is more than your life will hold, look at the segments: the same ship and the same route, joined for a leg of several weeks. Compare voyages by their overnight stays, not by the number of ports. A list of fifty stops reads well at home and can feel like a bus schedule on board. Book the cabin with care, too, since it is the one part of the trip that never changes.",
    ],
    links: [
      ["/journeys/worldcruise", "Every world cruise and grand voyage"],
      ["/answers/world-cruises-compared", "World cruises compared"],
      ["/answers/world-cruise-segments-explained", "How segments work"],
      ["/answers/how-to-prepare-for-a-world-cruise", "How to prepare"],
    ],
    updated: "2026-12-31",
  },
  yacht: {
    title: "Hotel Yacht Map: Ritz-Carlton, Four Seasons, Aman | The Guide",
    description:
      "Map voyages on the hotel-brand yachts: Ritz-Carlton, Four Seasons, Orient Express and Aman at Sea, from the Mediterranean and Caribbean to Alaska.",
    heading: "How to choose a hotel yacht from the map",
    paragraphs: [
      "These are hotels that happen to move. Four names are on the map: The Ritz-Carlton Yacht Collection, Four Seasons Yachts, Orient Express Sailing Yachts and Aman at Sea. You book a suite, as you would ashore, and the ships are small enough to call at harbors the big liners only pass.",
      "The calendar is simple. The yachts spend spring to autumn in the Mediterranean, the Adriatic and the Aegean, and winter in the Caribbean, with a smaller set of sailings in Asia, French Polynesia and, in summer, Alaska. Choose the harbors first and the brand second, since each yacht repeats its favorite waters with small variations. If you like to be ashore after dark, look for the nights in port. If you want a charter's freedom to change course at breakfast, this is the wrong product, and an advisor will say so.",
    ],
    links: [
      ["/journeys/yacht", "Every hotel yacht itinerary"],
      ["/answers/ritz-carlton-vs-four-seasons-vs-orient-express-vs-aman-yachts", "The four hotel yachts compared"],
      ["/answers/yacht-charter-vs-luxury-yacht-cruise", "Charter or yacht cruise"],
      ["/answers/best-small-ship-for-mediterranean-cruise", "Small ships in the Mediterranean"],
    ],
    updated: "2026-12-31",
  },
  safari: {
    title: "Safari Map: Kenya, Botswana, Gorillas and Beyond | The Guide",
    description:
      "Map guided safaris and wildlife journeys by country, operator and length, from the Okavango and the Mara to gorilla forests, tigers and the Galápagos.",
    heading: "How to choose a safari from the map",
    paragraphs: [
      "Choose the animals and the country will follow. East Africa has the great herds and the long horizons. Botswana has water, and camps reached by light aircraft. Rwanda and Uganda have the gorillas, met on foot after a climb. The map also follows the wildlife out of Africa, to tigers in India, bears at Churchill, and the unbothered residents of the Galápagos.",
      "Then count nights, not camps. Each move costs you a game drive, so three nights in two places will show you more than two nights in four. Operators differ more than the brochures admit: some run their own camps with their own guides, others stitch together the best of everyone else's. Abercrombie & Kent, Wilderness, andBeyond, Ker & Downey, Micato and Natural Habitat are all here. Ask who employs the guide. It is the best single question in the business.",
    ],
    links: [
      ["/journeys/safari", "Every safari and wildlife journey"],
      ["/answers/botswana-vs-kenya-vs-south-africa-first-safari", "Which country for a first safari"],
      ["/answers/which-safari-operator-should-you-book", "Which operator to book"],
      ["/answers/best-time-to-see-the-great-migration-month-by-month", "The migration, month by month"],
    ],
    updated: "2026-12-31",
  },
  train: {
    title: "Luxury Train Map: The World's Great Rail Trips | The Guide",
    description:
      "Luxury trains drawn along the tracks: Venice Simplon-Orient-Express, Royal Scotsman, Rovos Rail, Rocky Mountaineer and more, with what each fare includes.",
    heading: "How to choose a train from the map",
    paragraphs: [
      "The train is the last form of transport that improves with slowness. The map follows the real lines: the Venice Simplon-Orient-Express across Europe, the Royal Scotsman through the Highlands, the Eastern & Oriental Express in Malaysia, Rovos Rail in southern Africa, and the Rocky Mountaineer and VIA Rail's Canadian over the Rockies.",
      "Settle one thing early: do you want to sleep on board? Some of these are beds on rails with a pianist in the bar car, and some are day trains that put you in a hotel each night. Both are right for somebody. A night or two is plenty for a first try, since the pleasure is concentrated and the cabins are compact. Build a few days at each end, because the cities these trains join deserve better than a taxi to the platform. And read what the fare covers, as it differs from one train to the next.",
    ],
    links: [
      ["/journeys/train", "Every rail journey, by operator"],
      ["/answers/best-luxury-train-journeys", "The best luxury train journeys"],
      ["/answers/venice-simplon-orient-express-worth-it", "Is the Orient Express worth it"],
      ["/answers/rocky-mountaineer-vs-via-rail-canadian", "Rocky Mountaineer or the Canadian"],
    ],
    updated: "2026-12-31",
  },
  jet: {
    title: "Private Jet Expedition Map: Routes Worldwide | The Guide",
    description:
      "Private jet expeditions mapped stop by stop, from one-week regional trips to full circuits of the globe with TCS, Abercrombie & Kent and National Geographic.",
    heading: "How to choose a private jet journey from the map",
    paragraphs: [
      "A private jet expedition is a group journey by chartered plane, with the hotels, guides and ground arrangements folded in. What you are buying is not the seat. It is the route: places that would take a week of connections to join, reached in order, on one aircraft that waits for you.",
      "The trips here run from about a week in one region to four weeks around the world, with TCS World Travel, Abercrombie & Kent, Remote Lands, National Geographic and Safrans du Monde among the operators. Trace the line before you read the hotel list. Count the flying days, count the mornings you wake in the same bed twice, and decide whether that rhythm suits you. A regional trip that stays longer in fewer countries often makes the better first journey. If you would sooner travel with your own friends on your own dates, ask an advisor about a private charter.",
    ],
    links: [
      ["/journeys/jet", "Every private jet itinerary"],
      ["/answers/private-jet-journeys-explained", "Private jet journeys explained"],
      ["/answers/easter-island-by-private-jet", "Easter Island by private jet"],
      ["/journeys/jet/operators/tcs-world-travel", "TCS World Travel itineraries"],
    ],
    updated: "2026-12-31",
  },
};

export const atlasHubUrl = (type) => `${SITE_URL}/atlas/${type}`;

/**
 * Next metadata for an atlas hub. The canonical is the bare path, so a shared
 * link carrying filters (?ids=…, ?region=…) and the ?hero=1 embeds all resolve
 * to the one page.
 */
export function atlasHubMetadata(type) {
  const hub = ATLAS_HUBS[type];
  if (!hub) return {};
  return {
    title: { absolute: hub.title },
    description: hub.description,
    alternates: { canonical: atlasHubUrl(type) },
  };
}

export function atlasSitemapEntries() {
  return Object.entries(ATLAS_HUBS).map(([type, hub]) => ({
    url: atlasHubUrl(type),
    lastModified: hub.updated,
    priority: 0.8,
  }));
}
