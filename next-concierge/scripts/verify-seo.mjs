#!/usr/bin/env node
/**
 * The crawlable surface, checked.
 *
 * Three things on this surface fail silently, which is the only reason this
 * file exists — every one of them ships a page that looks fine and is wrong:
 *
 *   1. A fact token that does not resolve. `{{hotels:program=Marriot STARS}}`
 *      (one 't') either renders the braces to the crawler or, in an earlier
 *      design, quietly rendered "0". Both are worse than a build failure, and
 *      neither shows up in a screenshot.
 *   2. An evidence query that matches nothing. The answer keeps its claim and
 *      loses the table under it — a page that says "the properties are listed
 *      below" above nothing at all.
 *   3. A capsule that is not a capsule. The whole value of the block is that it
 *      answers the question standing alone, in the length an engine will lift.
 *      A three-word capsule and a nine-sentence one both defeat it.
 *
 * It also re-derives every hotel URL, because a slug that changes is a 404 for
 * everyone who already had the link. The sitemap lists the hubs, the answers,
 * the atlas hubs, the brand and operator pages, and only the hotel and journey
 * detail pages that carry a "Guide's take".
 *
 *   node scripts/verify-seo.mjs
 *   node scripts/verify-seo.mjs --nightly   retired-itinerary links warn instead of fail
 *
 * --nightly is for the unattended sync, and relaxes exactly one finding: a link
 * to, or a Guide's take on, a single itinerary page the feed no longer builds. Those are the feed
 * moving under the copy (a seasonal departure expiring, a voyage renamed), not a
 * mistake in it, and the site already renders them as plain words (livePath in
 * lib/seo/facts.mjs). Failing on them threw away every other feed's refresh
 * until someone edited the copy, on about half the nights of December 2026.
 * Without the flag, as in `npm run verify` and pull-request CI, they still fail,
 * so the next change to the repository has to fix them.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { repoRoot } from '../lib/virtuoso/env.mjs';
import { makeFacts, UnknownFactTerm, parseSupplierToken, parseLinkToken } from '../lib/seo/facts.mjs';
import { buildAdapters } from './lib/adapters-build.mjs';
import { groupItineraries } from '../lib/seo/journey-key.mjs';

const require = createRequire(import.meta.url);
const read = rel => JSON.parse(fs.readFileSync(path.join(repoRoot, rel), 'utf8'));

const nfCheck = new Intl.NumberFormat('en-US');
const failures = [];
const fail = (what, detail) => failures.push(`${what}: ${detail}`);
const notes = [];
const note = (what, detail) => notes.push(`${what}: ${detail}`);
const NIGHTLY = process.argv.includes('--nightly');
const warnings = [];
const RETIRED_ITINERARY = 'an itinerary page the feed does not build';
/** A broken link, or under --nightly one the feed retired, which only warns. */
const linkProblem = (what, detail, why) =>
  (NIGHTLY && why === RETIRED_ITINERARY ? warnings : failures).push(`${what}: ${detail}`);
let checks = 0;
const ok = () => { checks += 1; };

// ── the data, loaded the way the scripts do rather than the way Next does ───
const rawHotels = read('data/atlas/hotel/luxury-hotels.json');
const { applyHotelOverlays } = require('../lib/atlas/hotel-overlays.js');
const { isNotAPlace } = require('../lib/atlas/country-overrides.js');
// The same exclusion lib/seo/hotels.js makes. Applying the overlays here and
// not the exclusion would leave this script deriving 2,240 slugs against the
// page tree's 2,237 — a verifier drifting from the code it verifies, which is
// worse than no verifier.
const hotels = applyHotelOverlays(rawHotels).filter(h => !isNotAPlace(h.country));

/*
 * Collection totals come from the shipped datasets, not from atlas-config.ts.
 *
 * They are the same numbers — audit-listings.mjs gates the config against these
 * exact files — but the config is TypeScript and this is a node script, and a
 * regex over someone else's source is the kind of shortcut that reads a
 * `count:` from the wrong collection the day the file is reordered. Reading the
 * data is both simpler and closer to the truth; if the two ever disagree,
 * `verify:listings` is the check that says so.
 */
const COLLECTION_SOURCES = {
  hotel: ['data/atlas/hotel/luxury-hotels.json', d => d.length],
  villa: ['data/villas-of-distinction.json', d => (d.villas ?? Object.values(d).find(Array.isArray) ?? []).length],
  cruise: ['data/atlas/cruise/sailings.json', d => (d.rows ?? []).length],
  worldcruise: ['data/atlas/world/itinerary.json', d => (d.TRIPS ?? []).length],
  train: ['data/atlas/train/itinerary.json', d => (d.TRIPS ?? []).length],
  yacht: ['data/atlas/yacht/itinerary.json', d => (d.TRIPS ?? []).length],
  jet: ['data/atlas/jet/itinerary.json', d => (d.TRIPS ?? []).length],
  safari: ['data/atlas/safari/itinerary.json', d => (d.TRIPS ?? []).length],
};
const collections = Object.fromEntries(
  Object.entries(COLLECTION_SOURCES)
    .filter(([, [rel]]) => fs.existsSync(path.join(repoRoot, rel)))
    .map(([type, [rel, pick]]) => [type, pick(read(rel))]),
);

const journeyFacts = fs.existsSync(path.join(repoRoot, 'data/atlas/shared/journey-facts.json'))
  ? read('data/atlas/shared/journey-facts.json')
  : { rows: [] };
// The villas as the site normalises them, so a price term reads the same
// published rate a villa card shows.
const { loadVillas } = require('../lib/villas.js');
const facts = makeFacts(hotels, collections, journeyFacts.rows, loadVillas().villas);

// ── the answers, via the module list lib/answers.js actually imports ────────
const registrySrc = fs.readFileSync(path.join(repoRoot, 'lib/answers.js'), 'utf8');
const modulePaths = [...registrySrc.matchAll(/from "@\/(data\/answers\/[a-z-]+)"/g)].map(m => m[1]);
if (!modulePaths.length) fail('registry', 'lib/answers.js imports no answer modules — the parse is wrong');

const answers = [];
for (const rel of modulePaths) {
  const mod = await import(pathToFileURL(path.join(repoRoot, `${rel}.js`)).href);
  const exported = Object.values(mod).find(Array.isArray);
  if (!exported) { fail('registry', `${rel} exports no answer array`); continue; }
  answers.push(...exported);
}

// ── 1. every token in every answer resolves ─────────────────────────────────
for (const a of answers) {
  let out;
  try {
    out = facts.resolveDeep(a);
    ok();
  } catch (err) {
    fail(a.slug, err instanceof UnknownFactTerm ? `unresolvable fact — ${err.message}` : String(err));
    continue;
  }
  const leftover = JSON.stringify(out).match(/\{\{[^}]*\}\}/g);
  if (leftover) fail(a.slug, `unresolved tokens survive rendering: ${leftover.join(', ')}`);

  /*
   * A token that resolves to zero is the dangerous case, and it is why
   * resolving without throwing is not enough on its own.
   *
   * `{{hotels:program=Marriot STARS}}` — one 't' — is a perfectly valid query
   * for a program nothing is filed under. It resolves, cleanly, to "0", and
   * publishes the sentence "our atlas tracks 0 properties under Marriott
   * STARS". Nothing downstream can tell that apart from a true zero, so it is
   * caught here, where the fix is a one-character edit rather than a
   * correction to an indexed page.
   *
   * The same check covers the other way this goes wrong, which is not a typo
   * at all: a supplier sync that retires a whole programme. That reads as a
   * red build the morning after, which is the outcome worth having.
   */
  for (const [, body] of JSON.stringify(a).matchAll(/\{\{(hotels:[^}]+)\}\}/g)) {
    const spec = body.slice('hotels:'.length).trim();
    if (facts.count(spec) === 0) {
      fail(a.slug, `{{${body}}} matches no property — a typo, or a programme the feed no longer carries`);
    }
  }
  // The journey tokens had no such guard, so `{{journeys:operator=Seaborn}}`
  // published "0 itineraries" and passed. The same check, over the other feed.
  for (const [, body] of JSON.stringify(a).matchAll(/\{\{((?:journeys|departures):[^}]+)\}\}/g)) {
    const spec = body.slice(body.indexOf(':') + 1).trim();
    if (facts.countJourneys(spec) === 0) {
      fail(a.slug, `{{${body}}} matches no itinerary — a typo, or an operator the feed no longer carries`);
    }
  }
  // And the villa feed. (`villaFrom:` needs no line here: it throws on an empty
  // match, which the resolve above already reports.)
  for (const [, body] of JSON.stringify(a).matchAll(/\{\{(villas:[^}]+)\}\}/g)) {
    const spec = body.slice('villas:'.length).trim();
    if (facts.countVillas(spec) === 0) {
      fail(a.slug, `{{${body}}} matches no villa — a typo, or a destination the feed no longer carries`);
    }
  }

  /*
   * Supplier links: `{{op:cruise/Silversea|…}}`, `{{brand:Aman}}`.
   *
   * The page never breaks over one of these — a supplier with no indexable
   * page renders as plain words — which is exactly why it is checked here: a
   * link that quietly stopped linking looks fine in a screenshot. A name the
   * feed does not carry at all is a typo or a retired supplier, and fails. A
   * supplier down to a single itinerary (or a single hotel) still exists but
   * its page is noindex or absent, so the words go out unlinked; that is noted,
   * not failed, because the sentence is still true.
   */
  for (const [, kind, arg] of JSON.stringify(a).matchAll(/\{\{(op|brand):([^}]+)\}\}/g)) {
    let t;
    try {
      t = parseSupplierToken(kind, arg);
    } catch (err) {
      fail(a.slug, err.message);
      continue;
    }
    ok();
    const n =
      kind === 'brand'
        ? facts.count(`brand=${encodeURIComponent(t.name)}`)
        : facts.countJourneys(`collection=${encodeURIComponent(t.collection)}&operator=${encodeURIComponent(t.name)}`);
    const what = kind === 'brand' ? 'hotel' : 'itinerary';
    if (n === 0) {
      fail(a.slug, `{{${kind}:${arg}}} matches no ${what} — a typo, a wrong collection, or a supplier the feed no longer carries`);
    } else if (n === 1) {
      note(a.slug, `{{${kind}:${arg}}} has one ${what}, so no indexable supplier page; it renders unlinked`);
    }
  }
  // The capsule is never linked (it is the block built to be lifted out whole),
  // so a supplier token there is a link that was meant and will never appear.
  if (/\{\{(op|brand|hotel|villa|page):/.test(a.capsule || '')) {
    fail(a.slug, 'the capsule carries a link token; capsules are never linked — write the name');
  }
}

// ── 2. every evidence query matches something ───────────────────────────────
for (const a of answers.filter(x => x.evidence)) {
  const { query, sort = 'name', limit = 12 } = a.evidence;
  try {
    const rows = facts.select(query, { sort, limit });
    ok();
    if (!rows.length) fail(a.slug, `evidence query "${query}" matches no property — the table renders empty`);
    if (!a.evidence.h2) fail(a.slug, 'evidence block has no h2');
  } catch (err) {
    fail(a.slug, `evidence query "${query}" is invalid — ${err.message}`);
  }
}

// ── 3. capsules are the length an engine can lift ───────────────────────────
const MIN_WORDS = 25;
const MAX_WORDS = 90;
for (const a of answers) {
  if (!a.capsule) {
    fail(a.slug, 'no capsule — the page has no single extractable answer');
    continue;
  }
  ok();
  const words = facts.resolve(a.capsule).trim().split(/\s+/).length;
  if (words < MIN_WORDS || words > MAX_WORDS) {
    fail(a.slug, `capsule is ${words} words; the extractable band is ${MIN_WORDS}-${MAX_WORDS}`);
  }
  // A capsule that opens by referring to the page cannot stand alone in a
  // result, which is the only thing it is for.
  if (/^(this|these|here|below|as (noted|above))\b/i.test(a.capsule.trim())) {
    fail(a.slug, 'capsule opens with a reference to the page it sits on');
  }
}

// ── 4. hotel URLs are unique, non-empty and stable ──────────────────────────
const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const slugify = s => fold(s).replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const seen = new Map();
for (const h of [...hotels].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
  const destination = slugify(h.country) || 'worldwide';
  const base = slugify([h.name, h.city].filter(Boolean).join(' ')) || slugify(h.id);
  const key = seen.has(`${destination}/${base}`)
    ? `${destination}/${base}-${slugify(h.id)}`
    : `${destination}/${base}`;
  if (seen.has(key)) fail('hotel-urls', `two properties resolve to /hotels/${key} even after the id tiebreak`);
  if (!base) fail('hotel-urls', `${h.id} has no usable slug`);
  seen.set(key, h.id);
}
ok();
if (seen.size !== hotels.length) {
  fail('hotel-urls', `${hotels.length} properties produced ${seen.size} URLs`);
}

// ── 5. journey URLs are unique, and no itinerary page would be empty ────────
/*
 * The journey pages run the REAL adapters, so this check does too — compiled
 * through the same helper verify-adapters and verify-hotels use, rather than a
 * transcription of the grouping rule that would drift from the page the first
 * time either changed.
 *
 * What it is actually protecting: the grouping key. A page is one itinerary and
 * the departures are a table on it, because the cruise feed holds 3,662
 * sailings across 902 itineraries and "Exploring Galápagos" alone repeats 235
 * times. If the key ever stopped collapsing those — a supplier appending the
 * sail date to the title would do it — the tree would silently become 3,662
 * near-duplicate pages, which is the failure mode the design exists to avoid.
 * So the ratio is asserted, not assumed.
 */
const ADAPTERS = buildAdapters(repoRoot);
const adapterUrl = name => pathToFileURL(path.join(ADAPTERS, 'adapters', `${name}.js`)).href;

const { adaptCruise } = await import(adapterUrl('cruise'));
const { adaptWorldCruise } = await import(adapterUrl('worldcruise'));
const { adaptYacht } = await import(adapterUrl('yacht'));
const { adaptTrain } = await import(adapterUrl('train'));
const { adaptJet } = await import(adapterUrl('jet'));
const { adaptSafari } = await import(adapterUrl('safari'));

const JOURNEYS = {
  cruise: () =>
    adaptCruise(
      read('data/atlas/cruise/sailings.json'),
      read('data/atlas/cruise/atlas-meta.json'),
      read('public/maps/cruise/data/itinerary-routes.json'),
      read('data/atlas/cruise/region-overrides.json'),
    ),
  worldcruise: () => adaptWorldCruise(read('data/atlas/world/itinerary.json')),
  yacht: () => adaptYacht(read('data/atlas/yacht/itinerary.json')),
  train: () => adaptTrain(read('data/atlas/train/itinerary.json')),
  jet: () => adaptJet(read('data/atlas/jet/itinerary.json')),
  safari: () => adaptSafari(read('data/atlas/safari/itinerary.json')),
};

let journeyPages = 0;
let journeyDepartures = 0;
// Kept for the answer-link check below, which needs the real page slugs and
// the real cruise offerings rather than a second derivation of either.
const journeySlugs = new Map();
const journeyOperatorCounts = new Map();
let cruiseOfferings = [];
const artifactByCollection = new Map();
for (const row of journeyFacts.rows || []) {
  artifactByCollection.set(row.c, [...(artifactByCollection.get(row.c) || []), row]);
}

for (const [collection, adapt] of Object.entries(JOURNEYS)) {
  const offerings = adapt();
  if (collection === 'cruise') cruiseOfferings = offerings;
  // The SHARED grouping rule, not a transcription of it. This script used to
  // carry its own copy of the key and the slug tie-break, which is a verifier
  // that can pass while the thing it verifies is broken.
  const groups = groupItineraries(offerings);
  ok();
  journeyPages += groups.length;
  journeyDepartures += offerings.length;

  const taken = new Set();
  journeySlugs.set(collection, taken);
  const operatorCounts = new Map();
  for (const g of groups) {
    if (taken.has(g.slug)) {
      fail('journey-urls', `two itineraries resolve to /journeys/${collection}/${g.slug} after the id tiebreak`);
    }
    taken.add(g.slug);
    if (!g.slug) fail('journey-urls', `${collection} itinerary "${g.title}" has no usable slug`);
    if (g.operator) operatorCounts.set(g.operator, (operatorCounts.get(g.operator) || 0) + 1);
  }
  journeyOperatorCounts.set(collection, operatorCounts);

  // An itinerary page with neither a route nor a description is a page with a
  // heading and a date on it. Those are worth knowing about by count.
  const empty = groups.filter(
    g => !g.departures.some(o => (o.itinerary || []).length || (o.stops || []).length),
  );
  if (empty.length) {
    const share = empty.length / groups.length;
    if (share > 0.25) {
      fail(
        'journey-content',
        `${collection}: ${empty.length} of ${groups.length} itineraries have no route at all (${Math.round(share * 100)}%)`,
      );
    }
  }

  /*
   * The artifact must agree with the feeds it was generated from.
   *
   * journey-facts.json is committed, and the copy that ships is whatever was
   * last generated — so a sync that moves inventory leaves the answer copy
   * counting yesterday's itineraries while the pages serve today's. That is
   * the exact failure the fact tokens were introduced to end, reintroduced one
   * level up. `npm run verify:journey-facts` byte-compares; this asserts the
   * number, per collection, so the message names which one moved.
   */
  const fromArtifact = (artifactByCollection.get(collection) || []).length;
  ok();
  if (fromArtifact !== groups.length) {
    fail(
      'journey-facts',
      `${collection}: the artifact holds ${fromArtifact} itineraries, the feed now yields ${groups.length} — run npm run build:journey-facts`,
    );
  }
}

// The collapse itself. Departures per page below this and the grouping has
// stopped grouping; the measured value across the six collections is ~2.5.
ok();
if (journeyDepartures / journeyPages < 1.2) {
  fail(
    'journey-grouping',
    `${nfCheck.format(journeyDepartures)} departures collapsed to only ${nfCheck.format(journeyPages)} pages — ` +
      'the itinerary key has stopped collapsing repeats, and the tree is now near-duplicate pages',
  );
}

// ── 6. villa detail URLs are reachable from a hub ───────────────────────────
/*
 * 3,902 villa detail pages existed with 114 of them in the sitemap and nothing
 * linking to the rest. The hubs fix that, and this asserts the fix: every villa
 * must belong to a destination the hub tree actually renders.
 */
const villaFeed = read('data/villas-of-distinction.json');
const villaRows = villaFeed.villas ?? Object.values(villaFeed).find(Array.isArray) ?? [];
const villaDestinations = new Set(
  villaRows.map(v => v?.destination?.slug).filter(Boolean),
);
ok();
const orphanVillas = villaRows.filter(v => !v?.destination?.slug);
if (orphanVillas.length) {
  fail(
    'villa-hubs',
    `${orphanVillas.length} villas have no destination slug, so no hub page can link to them`,
  );
}

/*
 * Internal links the answers make into the entity trees must land somewhere.
 *
 * This started as a hotel-only check and was wrong to stay that way for even
 * one commit: the moment the answers gained /journeys and /villas links, an
 * unchecked href was an unchecked href. A link into a hub that renders no page
 * is a 404 published in a page built to be cited.
 */
const hotelDestinations = new Set([...seen.keys()].map(k => k.split('/')[0]));
const HUBS = [
  [/^\/hotels\/(?!brands$)([^/?#]+)$/, hotelDestinations, 'a country with no properties'],
  [/^\/journeys\/([^/?#]+)$/, new Set(Object.keys(JOURNEYS)), 'a collection that does not exist'],
  [/^\/villas\/([^/?#]+)$/, villaDestinations, 'a destination with no villas'],
];
for (const a of answers) {
  for (const r of a.related || []) {
    for (const [re, known, why] of HUBS) {
      const m = re.exec(r.href || '');
      if (m && !known.has(m[1])) fail(a.slug, `related link ${r.href} points at ${why}`);
    }
  }
}
ok();

/*
 * ...and every other related link too, not only the hubs.
 *
 * An /answers/<slug> typo, an itinerary page the feed has since dropped, or an
 * atlas filter naming a ship the feed spells differently all render as a
 * perfectly good link. The first two 404; the third is worse, because the
 * atlas opens fine and shows nothing — the deep-link parser drops values it
 * cannot resolve, and a ship it can resolve may still match no sailing. So
 * cruise atlas links are parsed with the atlas's own parser and run through
 * its own filter, and every value in them must survive the parse.
 */
const { parseDeepLink } = await import(pathToFileURL(path.join(ADAPTERS, 'adapters', 'params.js')).href);
const { matchesOffering } = await import(pathToFileURL(path.join(ADAPTERS, 'adapters', 'filter.js')).href);
const { CRUISE_DESCRIPTOR } = await import(adapterUrl('cruise'));
const cruiseCtx = {
  brands: [...new Set(cruiseOfferings.map(o => o.operator).filter(Boolean))].map(k => ({ key: k, short: k })),
  regions: [...new Set(cruiseOfferings.flatMap(o => o.regions))].map(k => ({ key: k, name: k })),
  stopNames: [...new Set(cruiseOfferings.flatMap(o => o.stops.map(st => st.name)))],
};
const today = new Date().toISOString().slice(0, 10);
const answerSlugs = new Set(answers.map(a => a.slug));
const atlasTypes = new Set(Object.keys(COLLECTION_SOURCES));
const STATIC_PAGES = new Set(['/', '/answers', '/hotels', '/hotels/brands', '/villas', '/journeys', '/bucket-list', '/atlas/villa']);
const listOf = v => String(v ?? '').split(',').map(x => x.trim()).filter(Boolean);

function relatedLinkProblem(href) {
  const [pathname, query = ''] = href.split('?');
  if (STATIC_PAGES.has(pathname)) return null;
  let m;
  if ((m = /^\/answers\/([^/]+)$/.exec(pathname))) {
    return answerSlugs.has(m[1]) ? null : 'an answer that does not exist';
  }
  if ((m = /^\/journeys\/([^/]+)\/([^/]+)$/.exec(pathname))) {
    return journeySlugs.get(m[1])?.has(m[2]) ? null : RETIRED_ITINERARY;
  }
  if ((m = /^\/hotels\/([^/]+)\/([^/]+)$/.exec(pathname))) {
    return seen.has(`${m[1]}/${m[2]}`) ? null : 'a hotel page that does not exist';
  }
  if (/^\/(hotels|journeys|villas)\/[^/]+$/.test(pathname)) return null; // the hub check above
  if ((m = /^\/atlas\/([^/]+)\/?$/.exec(pathname))) {
    if (!atlasTypes.has(m[1])) return 'an atlas that does not exist';
    if (m[1] !== 'cruise' || !query) return null;
    const params = new URLSearchParams(query);
    const { state } = parseDeepLink(params, CRUISE_DESCRIPTOR, cruiseCtx);
    const asked = {
      operator: listOf(params.get('operator')).length,
      regions: listOf(params.get('regions') || params.get('region')).length,
    };
    if (state.brands.size !== asked.operator) return 'an operator the cruise atlas does not recognise';
    if (state.regions.size !== asked.regions) return 'a region the cruise atlas does not recognise';
    for (const ship of state.vessels) {
      if (!cruiseOfferings.some(o => o.vessel === ship)) return `a ship ("${ship}") that matches no sailing`;
    }
    const n = cruiseOfferings.filter(o => matchesOffering(o, state, CRUISE_DESCRIPTOR, today)).length;
    return n ? null : 'an atlas view with no sailings in it';
  }
  return 'a route this check does not know — add it here if it is real';
}

for (const a of answers) {
  for (const r of a.related || []) {
    ok();
    const why = relatedLinkProblem(r.href || '');
    if (why) linkProblem(a.slug, `related link ${r.href} points at ${why}`, why);
  }
}

// In-copy page links (`{{page:/path|words}}`) are links like any other, so they
// get the same scrutiny. Property links (`{{hotel:…}}`) need none here: the
// token throws in check 1 when the name matches no single property.
for (const a of answers) {
  for (const [, arg] of JSON.stringify(a).matchAll(/\{\{page:([^}]+)\}\}/g)) {
    ok();
    let t;
    try {
      t = parseLinkToken('page', arg);
    } catch (err) {
      fail(a.slug, err.message);
      continue;
    }
    const hub = HUBS.find(([re, known]) => {
      const m = re.exec(t.path);
      return m && !known.has(m[1]);
    });
    const why = hub ? hub[2] : relatedLinkProblem(t.path);
    if (why) linkProblem(a.slug, `{{page:${arg}}} points at ${why}`, why);
  }
}

// ── 7. every answer's category can actually appear ──────────────────────────
/*
 * answersByCategory() renders `CATEGORY_ORDER.filter(c => groups.has(c))`, so a
 * category not in that array is dropped from /answers without a word. The
 * answer keeps its own page and its sitemap entry and loses the only thing
 * linking to it.
 *
 * That is not hypothetical: it is why writing the first safari answer needed
 * CATEGORY_ORDER edited too, and why nothing would have said so.
 */
const registryCategories = new Set(
  (registrySrc.match(/CATEGORY_ORDER = \[([^\]]*)\]/)?.[1] ?? '')
    .split(',')
    .map(part => part.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean),
);
ok();
if (!registryCategories.size) {
  fail('categories', 'could not parse CATEGORY_ORDER out of lib/answers.js');
}
for (const a of answers) {
  if (!registryCategories.has(a.category)) {
    fail(
      a.slug,
      `category "${a.category}" is not in CATEGORY_ORDER, so the answer never appears on /answers`,
    );
  }
}

// ── 8. nothing publishes a template ─────────────────────────────────────────
/*
 * The checks above prove the tokens CAN be resolved. They do not prove every
 * surface that renders answer prose actually resolves them, and that is a
 * distinct bug with no overlap: the detail page resolved its record, the
 * answers index and llms.txt did not, and both shipped
 * "{{hotels:program=Virtuoso}} Virtuoso properties" to the crawler in a link
 * summary while the page behind the link read correctly.
 *
 * Only the built output can answer that, so this check runs over .next when a
 * build is present and says so plainly when it is not — a skipped check that
 * announces itself is recoverable; one that quietly passes is the failure this
 * repository has paid for twice.
 */
const BUILT = path.join(repoRoot, '.next/server/app');
if (fs.existsSync(BUILT)) {
  const suspect = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!/\.(html|body|rsc)$/.test(entry.name)) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (/\{\{[a-z]+:/.test(text)) suspect.push(path.relative(repoRoot, full));
    }
  };
  walk(BUILT);
  ok();
  for (const file of suspect.slice(0, 10)) {
    fail('built-output', `${file} publishes an unresolved fact token`);
  }
  if (suspect.length > 10) {
    fail('built-output', `…and ${suspect.length - 10} more files`);
  }
} else {
  console.log('  (no .next build present — skipping the rendered-output scan)');
}

// ── 9. structured data cannot close its own <script> ────────────────────────
/*
 * Every JSON-LD block is written with dangerouslySetInnerHTML, and much of what
 * it carries is supplier text the nightly sync commits unread. JSON.stringify
 * does not escape "<", so a description holding "</script>" would end the block
 * early and the rest would be parsed as markup on our page. lib/seo/json-ld.js
 * escapes it. This holds the helper to doing that, and every page to using it.
 */
{
  const { jsonLd } = await import(pathToFileURL(path.join(repoRoot, 'lib/seo/json-ld.js')).href);
  ok();
  if (jsonLd({ d: '</script><script>alert(1)</script>' }).includes('</')) {
    fail('json-ld', 'lib/seo/json-ld.js lets "</" through');
  }

  const raw = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(full); continue; }
      if (!/\.(jsx?|tsx?)$/.test(entry.name)) continue;
      if (/__html:\s*JSON\.stringify\(/.test(fs.readFileSync(full, 'utf8'))) {
        raw.push(path.relative(repoRoot, full));
      }
    }
  };
  walk(path.join(repoRoot, 'app'));
  walk(path.join(repoRoot, 'components'));
  ok();
  for (const file of raw) {
    fail('json-ld', `${file} writes JSON.stringify straight into __html; use jsonLd() from lib/seo/json-ld.js`);
  }
}

// ── 10. Guide's take keys resolve, and the indexable set matches the sitemap ─
/*
 * Notes are keyed by path. A nightly rename or retirement leaves the note on
 * the old URL, which then 404s, and the live successor ships with no note and
 * drops out of the indexable set. The nine orphans cleaned up in December 2026
 * sat unnoticed for that reason. Every key must name a page the feed still
 * builds.
 *
 * The sitemap and the robots tags have to agree: a submitted URL that answers
 * noindex spends crawl budget to be told no, and an indexable detail page
 * missing from the sitemap is a page we asked Google to find and then hid.
 * The data-level reconstruction below runs on every verify. The built sitemap
 * and the rendered robots tags are checked when a .next build is present.
 */
const takes = read('data/notes/guide-takes.json');
const liveDetailPaths = new Set([
  ...[...seen.keys()].map((k) => `/hotels/${k}`),
  ...[...journeySlugs.entries()].flatMap(([collection, slugs]) =>
    [...slugs].map((slug) => `/journeys/${collection}/${slug}`),
  ),
]);
const hotelHubs = [...new Set([...seen.keys()].map((k) => k.split('/')[0]))];
const brandCounts = new Map();
for (const h of hotels) {
  if (!h.brand) continue;
  brandCounts.set(h.brand, (brandCounts.get(h.brand) || 0) + 1);
}
// Same floor as MIN_BRAND_HOTELS in lib/seo/suppliers.js: one property is a
// hotel page, not a brand page.
const brandPaths = [...brandCounts.entries()]
  .filter(([, n]) => n >= 2)
  .map(([name]) => `/hotels/brands/${slugify(name)}`);
// Operator slugs are assigned across every operator in the collection, then
// single-itinerary pages are left out of the sitemap. Same rule as
// lib/seo/suppliers.js, including the collision suffix.
const operatorPaths = [];
const allOperatorPaths = [];
for (const [collection, counts] of journeyOperatorCounts) {
  const taken = new Set();
  for (const name of [...counts.keys()].sort((a, b) => a.localeCompare(b))) {
    let slug = slugify(name) || 'operator';
    if (taken.has(slug)) slug = `${slug}-${taken.size}`;
    taken.add(slug);
    allOperatorPaths.push(`/journeys/${collection}/operators/${slug}`);
    if ((counts.get(name) || 0) >= 2) {
      operatorPaths.push(`/journeys/${collection}/operators/${slug}`);
    }
  }
}

const hubPaths = new Set([
  '/hotels',
  '/journeys',
  '/villas',
  '/hotels/brands',
  ...hotelHubs.map((d) => `/hotels/${d}`),
  ...Object.keys(JOURNEYS).map((c) => `/journeys/${c}`),
  ...[...villaDestinations].map((d) => `/villas/${d}`),
  ...brandPaths,
  ...operatorPaths,
]);

// No em dashes, no "bucket list", no "once in a lifetime", nothing that implies
// a discount (lib/guide-prompt.js).
const HOUSE_STYLE = /\u2014|bucket.list|once.in.a.lifetime|discount/i;
const liveTakes = [];
const otherTakes = [];
for (const key of Object.keys(takes)) {
  ok();
  const note = takes[key]?.note;
  if (typeof note !== 'string' || !note.trim()) {
    fail('guide-takes', `${key} has no note text`);
  }
  const banned = typeof note === 'string' && note.match(HOUSE_STYLE);
  if (banned) fail('guide-takes', `${key} uses "${banned[0]}", which the house voice does not`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(takes[key]?.written || '')) {
    fail('guide-takes', `${key} has no "written" date; the sitemap dates the page by it`);
  }
  if (liveDetailPaths.has(key)) {
    liveTakes.push(key);
  } else if (hubPaths.has(key) || answerSlugs.has(key.replace(/^\/answers\//, ''))) {
    // Indexable whether or not it has a note, so it is already in the set below.
    otherTakes.push(key);
  } else {
    linkProblem(
      'guide-takes',
      `${key} does not resolve to a live page`,
      /^\/journeys\/[^/]+\/[^/]+$/.test(key) ? RETIRED_ITINERARY : undefined,
    );
  }
}

const indexableDetails = new Set(liveTakes);
const ATLAS_PATHS = Object.keys(COLLECTION_SOURCES).map((t) => `/atlas/${t}`);
const expectedSitemapPaths = new Set([
  '/',
  '/answers',
  '/browse',
  ...answers.map((a) => `/answers/${a.slug}`),
  ...ATLAS_PATHS,
  ...hubPaths,
  ...indexableDetails,
]);
const expectedSitemapCount = expectedSitemapPaths.size;
ok();

const SITE = 'https://guide.expeditionbucketlist.com';
const configSrc = fs.readFileSync(path.join(repoRoot, 'next.config.ts'), 'utf8');
ok();
if (!/RETIRED_HOSTS/.test(configSrc) || !/has:\s*\[\{\s*type:\s*"host"/.test(configSrc)) {
  fail('redirects', 'next.config.ts is missing the host-level redirects from the retired domains');
}
const retiredHostBlock = configSrc.indexOf('RETIRED_HOSTS.map');
const pathRedirects = configSrc.indexOf('retired.redirects.map');
if (pathRedirects < 0) {
  fail('redirects', 'next.config.ts does not serve data/atlas/shared/redirects.json');
} else if (pathRedirects < retiredHostBlock) {
  fail('redirects', 'path redirects must sit after the host-level retired-domain redirects');
}

/*
 * The retired-page redirects, held to the four ways a redirect goes wrong: it
 * hides a live page, lands on a dead one, hops twice, or gives up and sends
 * everyone to the homepage. Sources are compared without case because that is
 * how Next matches them.
 */
const { redirects: retiredRedirects, villaDestinations: redirectedVillaHubs } = read('data/atlas/shared/redirects.json');
const livePages = new Set([
  ...hubPaths,
  ...liveDetailPaths,
  // Single-itinerary operator pages are live but noindex, so hubPaths omits them.
  ...allOperatorPaths,
]);
const liveVillaPages = new Set(
  loadVillas().villas.map((v) => `/atlas/villa/${v.destinationSlug}/${v.slug}`.toLowerCase()),
);
const livePagesFolded = new Set([...livePages].map((p) => p.toLowerCase()));
const sources = new Set();
for (const { from, to } of retiredRedirects) {
  ok();
  const key = from.toLowerCase();
  if (sources.has(key)) fail('redirects', `${from} is redirected twice`);
  sources.add(key);
  if (livePagesFolded.has(key) || liveVillaPages.has(key)) fail('redirects', `${from} is a live page hidden by its redirect — run npm run build:redirects`);
  if (to === '/') fail('redirects', `${from} redirects to the homepage`);
  else if (!livePages.has(to) && !liveVillaPages.has(to)) fail('redirects', `${from} redirects to ${to}, which is not a live page — run npm run build:redirects`);
}
for (const { from, to } of retiredRedirects) {
  if (sources.has(to.toLowerCase())) fail('redirects', `${from} redirects to ${to}, which redirects again`);
}
ok();
if ([...villaDestinations].sort().join() !== [...redirectedVillaHubs].sort().join()) {
  fail('redirects', 'the villa destinations in redirects.json are out of date — run npm run build:redirects');
}
for (const [from, to] of [
  ['/hotels/united-states/the-huntington-hotel-a-virtuoso-preview-property-san-francisco', '/hotels/united-states/the-huntington-hotel-san-francisco'],
  ['/journeys/cruise/aqua-expeditions-galapagos-west', '/journeys/cruise/aqua-expeditions-west-galapagos'],
  ['/hotels/qatar/harmony-hotel-waldorf-astoria-doha-west-bay-doha', '/hotels/qatar/waldorf-astoria-doha-west-bay-doha'],
]) {
  ok();
  // Only while the new address exists: the fallback takes over after that.
  if (livePages.has(to) && !retiredRedirects.some((r) => r.from === from && r.to === to)) {
    fail('redirects', `${from} no longer redirects to ${to}`);
  }
}

// ── 11. every sitemap date is the day the page changed ──────────────────────
/*
 * ~380 of 443 URLs used to carry the build time. Each feed-driven page now
 * needs a real date in page-dates.json; the built sitemap is checked below for
 * build stamps creeping back.
 */
const pageDates = read('data/atlas/shared/page-dates.json').pages;
for (const p of [...hubPaths, ...indexableDetails]) {
  ok();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pageDates[p]?.modified || '')) {
    fail('lastmod', `${p} has no date in page-dates.json — run npm run build:page-dates`);
  }
}

// ── 12. the atlas hubs introduce themselves ─────────────────────────────────
const atlasHubSrc = fs.readFileSync(path.join(repoRoot, 'lib/seo/atlas-hubs.js'), 'utf8')
  // The one "@/" import in a file that is otherwise plain data.
  .replace(/^import .*$/m, `const SITE_URL = ${JSON.stringify(SITE)};`);
const { ATLAS_HUBS } = await import(`data:text/javascript,${encodeURIComponent(atlasHubSrc)}`);
for (const field of ['title', 'description', 'heading']) {
  const values = Object.values(ATLAS_HUBS).map((h) => h[field]);
  ok();
  if (new Set(values).size !== values.length) fail('atlas-hubs', `two atlas hubs share a ${field}`);
}
for (const p of ATLAS_PATHS) {
  ok();
  const hub = ATLAS_HUBS[p.slice('/atlas/'.length)];
  if (!hub) { fail('atlas-hubs', `${p} has no introduction in lib/seo/atlas-hubs.js`); continue; }
  if (hub.title.length > 65) fail('atlas-hubs', `${p} has a ${hub.title.length}-character title; keep it to 65`);
  if (hub.description.length < 70 || hub.description.length > 165) {
    fail('atlas-hubs', `${p} has a ${hub.description.length}-character description; the band is 70-165`);
  }
  if (hub.paragraphs.join(' ').split(/\s+/).length < 80) fail('atlas-hubs', `${p} has an introduction too thin to index`);
  const banned = [hub.title, hub.description, hub.heading, ...hub.paragraphs].join(' ').match(HOUSE_STYLE);
  if (banned) fail('atlas-hubs', `${p} uses "${banned[0]}", which the house voice does not`);
  for (const [href] of hub.links) {
    const why = hubPaths.has(href) ? null : relatedLinkProblem(href);
    if (why) linkProblem('atlas-hubs', `${p} links to ${href}, ${why}`, why);
  }
}

const sitemapBodyCandidates = [
  path.join(repoRoot, '.next/server/app/sitemap.xml.body'),
  path.join(repoRoot, '.next/server/app/sitemap.xml'),
];
const sitemapBodyPath = sitemapBodyCandidates.find((p) => fs.existsSync(p));
if (sitemapBodyPath) {
  const sitemapXml = fs.readFileSync(sitemapBodyPath, 'utf8');
  const sitemapUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const sitemapPaths = sitemapUrls.map((u) => {
    try { return new URL(u).pathname.replace(/\/$/, '') || '/'; }
    catch { return u; }
  });
  ok();
  if (sitemapUrls.length !== expectedSitemapCount) {
    fail(
      'sitemap',
      `built sitemap has ${sitemapUrls.length} URLs; the high-signal core plus ${liveTakes.length} Guide's take pages is ${expectedSitemapCount}`,
    );
  }
  const sitemapPathSet = new Set(sitemapPaths);
  for (const p of expectedSitemapPaths) {
    if (!sitemapPathSet.has(p)) fail('sitemap', `${p} is indexable and missing from the sitemap`);
  }
  for (const p of sitemapPaths) {
    if (!expectedSitemapPaths.has(p)) {
      fail('sitemap', `${p} is submitted and is not in the high-signal indexable set`);
    }
    if (p.startsWith('/atlas/villa/')) {
      fail('sitemap', `${p} is a villa detail page and must not be submitted`);
    }
  }
  // A time of day in a lastmod means a build stamp got back in.
  const tomorrow = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  for (const [, entry] of sitemapXml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const lastmod = /<lastmod>([^<]+)</.exec(entry)?.[1];
    if (lastmod && (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod) || lastmod > tomorrow)) {
      fail('lastmod', `${/<loc>([^<]+)</.exec(entry)?.[1]} claims "${lastmod}", which is not the day a page changed`);
    }
  }
  for (const p of liveTakes) {
    if (!sitemapPathSet.has(p)) fail('sitemap', `indexable detail ${p} is missing from the sitemap`);
  }

  const htmlFor = (pathname) => {
    const rel = pathname === '/' ? 'index' : pathname.replace(/^\//, '');
    const candidates = [
      path.join(BUILT, `${rel}.html`),
      path.join(BUILT, rel, 'index.html'),
      path.join(BUILT, `${rel}.rsc`),
    ];
    return candidates.find((f) => fs.existsSync(f)) || null;
  };
  const robotsOf = (html) => {
    const m = html.match(/<meta[^>]+name=["']robots["'][^>]*>/i);
    return m ? m[0] : '';
  };
  for (const p of sitemapPaths) {
    ok();
    const file = htmlFor(p);
    if (!file) {
      fail('sitemap', `${p} is in the sitemap and has no built HTML page`);
      continue;
    }
    const html = fs.readFileSync(file, 'utf8');
    if (/noindex/i.test(robotsOf(html))) {
      fail('sitemap', `${p} is in the sitemap and answers noindex`);
    }
  }
  for (const p of ATLAS_PATHS) {
    ok();
    const file = htmlFor(p);
    if (!file) continue; // reported above
    const html = fs.readFileSync(file, 'utf8');
    const hub = ATLAS_HUBS[p.slice('/atlas/'.length)];
    if (!html.includes(`<link rel="canonical" href="${SITE}${p}"`)) fail('atlas-hubs', `${p} lost its self-canonical`);
    if (hub && !html.includes(hub.heading)) fail('atlas-hubs', `${p} does not render its introduction`);
  }
  for (const p of otherTakes) {
    ok();
    const file = htmlFor(p);
    if (file && !fs.readFileSync(file, 'utf8').includes('data-guide-take')) {
      fail('guide-takes', `${p} has a note its page does not render`);
    }
  }
  const sampleNoindex = [...liveDetailPaths].filter((p) => !indexableDetails.has(p)).slice(0, 8);
  for (const p of sampleNoindex) {
    ok();
    const file = htmlFor(p);
    if (!file) {
      fail('index-policy', `${p} is a live detail page with no built HTML`);
      continue;
    }
    const html = fs.readFileSync(file, 'utf8');
    const robots = robotsOf(html);
    if (!/noindex/i.test(robots) || !/follow/i.test(robots)) {
      fail('index-policy', `${p} has no Guide's take and must be noindex, follow`);
    }
    if (!html.includes(`rel="canonical"`) || !html.includes(`${SITE}${p}`)) {
      fail('index-policy', `${p} lost its self-canonical`);
    }
  }
  for (const p of liveTakes.slice(0, 8)) {
    ok();
    const file = htmlFor(p);
    if (!file) {
      fail('index-policy', `${p} has a Guide's take and no built HTML`);
      continue;
    }
    const html = fs.readFileSync(file, 'utf8');
    if (/noindex/i.test(robotsOf(html))) {
      fail('index-policy', `${p} has a Guide's take and must stay indexable`);
    }
  }
} else {
  console.log('  (no .next build present — skipping the sitemap and robots scan)');
}

// ── report ──────────────────────────────────────────────────────────────────
const nf = new Intl.NumberFormat('en-US');
console.log(
  `verify:seo — ${answers.length} answers, ${nf.format(hotels.length)} hotel URLs, ` +
  `${nf.format(journeyPages)} journey pages from ${nf.format(journeyDepartures)} departures, ` +
  `${nf.format(villaRows.length)} villas in ${villaDestinations.size} destinations, ` +
  `${liveTakes.length + otherTakes.length} live Guide's take pages (${liveTakes.length} of them details), sitemap target ${expectedSitemapCount}, ` +
  `${Object.keys(collections).length} collections, ${checks} checks run`,
);
if (notes.length) {
  console.log(`\n${notes.length} note${notes.length === 1 ? '' : 's'}:`);
  for (const n of notes) console.log(`  · ${n}`);
}
if (warnings.length) {
  // The "  ! " prefix is what the nightly workflow looks for.
  console.log(`\n${warnings.length} reference${warnings.length === 1 ? '' : 's'} to a retired itinerary (warning only, --nightly):`);
  for (const w of warnings) console.log(`  ! ${w}`);
}
if (failures.length) {
  console.error(`\n${failures.length} failure${failures.length === 1 ? '' : 's'}:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('all clear');
