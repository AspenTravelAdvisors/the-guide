#!/usr/bin/env node
/**
 * Build data/atlas/shared/page-dates.json: the day each sitemap page last
 * changed, which app/sitemap.js publishes as <lastmod>.
 *
 *   node --no-warnings scripts/build-page-dates.mjs           # write
 *   node --no-warnings scripts/build-page-dates.mjs --report  # list what moved, write nothing
 *
 * Runs last in build:atlas, so the nightly Virtuoso sync re-fingerprints every
 * page and commits the result with the feeds. A page whose content is the same
 * as last night keeps its date. What counts as content is lib/seo/page-content.js.
 *
 * Vercel's prebuild runs it too. A change merged without regenerating this file
 * is therefore dated by its deploy, and the next nightly sync makes that date
 * permanent, so forgetting to run it cannot publish a wrong "unchanged".
 *
 * The first dates were not guessed. They come from replaying this comparison
 * over every nightly data commit since the pages launched (August 2026).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SITE_ROOT } from './lib/site-modules.mjs';

const { pageContents } = await import('@/lib/seo/page-content');

const OUT = path.join(SITE_ROOT, 'data/atlas/shared/page-dates.json');
const REPORT = process.argv.includes('--report');
/** The day to stamp a change with. Set only when replaying history. */
const TODAY = process.env.PAGE_DATES_TODAY || new Date().toISOString().slice(0, 10);

const fingerprint = content =>
  crypto.createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 16);

/** True when the list of departures changed by more than the calendar moving on. */
function datesMoved(before = [], now = []) {
  const had = new Set(before);
  const has = new Set(now);
  return now.some(d => !had.has(d)) || before.some(d => d >= TODAY && !has.has(d));
}

let previous = {};
try { previous = JSON.parse(fs.readFileSync(OUT, 'utf8')).pages ?? {}; } catch { /* first run */ }

const pages = {};
const moved = [];
for (const { path: p, content, dates } of pageContents()) {
  const hash = fingerprint(content);
  const was = previous[p];
  const changed = !was || was.hash !== hash || (dates && datesMoved(was.dates, dates));
  if (changed) moved.push(p);
  pages[p] = { modified: changed ? TODAY : was.modified, hash, ...(dates && { dates }) };
}

console.log(`page-dates: ${Object.keys(pages).length} pages, ${moved.length} changed since the last run`);
if (REPORT) {
  for (const p of moved) console.log(`  ${p}`);
  process.exit(0);
}

const rows = Object.entries(pages)
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([p, v]) => `  ${JSON.stringify(p)}: ${JSON.stringify(v)}`);
fs.writeFileSync(
  OUT,
  `{\n "_meta": {"generator": "scripts/build-page-dates.mjs", "purpose": "The day each sitemap page last changed; app/sitemap.js publishes it as lastmod."},\n "pages": {\n${rows.join(',\n')}\n }\n}\n`,
);
