#!/usr/bin/env node
/**
 * Build data/atlas/shared/redirects.json: the permanent redirects next.config.ts
 * serves for pages the supplier feed has renamed or retired.
 *
 *   node --no-warnings scripts/build-redirects.mjs          # write
 *   node --no-warnings scripts/build-redirects.mjs --check  # fail if the file is out of date
 *
 * data/seo/retired-paths.json holds the judgement: for each address that used
 * to be a page, where a reader who wanted it should land, best answer first and
 * ending on a hub. This script holds the arithmetic. On every sync and build it
 * takes the first target the feed still builds, which is what keeps the rules
 * true as the feed keeps moving:
 *
 *   - A target that retires falls through to the next one, so a redirect never
 *     ends on a 404 and never passes through a second redirect.
 *   - An address that comes back to the feed drops out. Redirects run before
 *     pages, so a rule left on a live address would hide the page.
 *   - The homepage is never a target. An address with nothing relevant left to
 *     point at should stay a 404.
 *
 * To add one: append {"from", "to": [best, ..., hub], "why"} to
 * retired-paths.json and run `npm run build:redirects`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { SITE_ROOT } from './lib/site-modules.mjs';

const { livePaths } = await import('@/lib/seo/live-paths');
const { villaDestinations } = await import('@/lib/seo/villas');

const OUT = path.join(SITE_ROOT, 'data/atlas/shared/redirects.json');
const curated = JSON.parse(fs.readFileSync(path.join(SITE_ROOT, 'data/seo/retired-paths.json'), 'utf8'));

const live = livePaths();
// Next matches a redirect's source without regard to case, so a rule for
// /Banyan-house also catches /banyan-house.
const liveFolded = new Set([...live].map(p => p.toLowerCase()));

const redirects = [];
const problems = [];
const seen = new Set();
let returned = 0;
for (const { from, to } of curated) {
  const key = from.toLowerCase();
  if (seen.has(key)) problems.push(`${from} is listed twice`);
  seen.add(key);
  // ":", "(", "*" and friends are pattern syntax in a Next redirect source.
  if (!/^\/[\w/-]+$/.test(from)) problems.push(`${from} has characters a redirect source cannot carry literally`);
  if (to.includes('/')) problems.push(`${from} points at the homepage`);
  if (liveFolded.has(key)) { returned += 1; continue; }
  const target = to.find(p => live.has(p));
  if (!target) problems.push(`${from} has no live target; add a hub to the end of its list`);
  else redirects.push({ from, to: target });
}
if (problems.length) {
  console.error(`redirects: ${problems.length} problem(s) in data/seo/retired-paths.json`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}

const destinations = villaDestinations().map(d => d.destinationSlug).sort();
const body =
  `{\n "_meta": {"generator": "scripts/build-redirects.mjs", "source": "data/seo/retired-paths.json"},\n` +
  ` "villaDestinations": ${JSON.stringify(destinations)},\n "redirects": [\n` +
  redirects.map(r => `  ${JSON.stringify(r)}`).join(',\n') +
  `\n ]\n}\n`;

console.log(`redirects: ${redirects.length} retired addresses redirected, ${returned} back in the feed`);
if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== body) {
    console.error('data/atlas/shared/redirects.json is out of date; run npm run build:redirects');
    process.exit(1);
  }
} else {
  fs.writeFileSync(OUT, body);
}
