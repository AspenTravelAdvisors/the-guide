/**
 * Building footprints round many points at once, from Overture Maps.
 *
 * Overture publishes every mapped building on Earth — OpenStreetMap's, plus
 * the ones Microsoft, Google and others have traced where OSM has none — as a
 * monthly open dataset on public storage. No key, no rate limit, and unlike the
 * Overpass servers it replaced here, no queue to be turned away from.
 *
 * The dataset is ~280 GB, but it is sorted by place and each file says what
 * area each of its blocks ("row groups", ~4 MB of footprints) covers. So this
 * reads the blocks the points fall in and nothing else, each block once
 * however many points share it.
 */

import { zstdDecompressSync } from "node:zlib";
import { asyncBufferFromUrl, parquetMetadataAsync, parquetReadObjects } from "hyparquet";

const CATALOG = "https://stac.overturemaps.org";
const compressors = { ZSTD: (input) => zstdDecompressSync(input) };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Try a few times: over thousands of reads, some will drop. */
async function retry(what, fn) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === 4) throw new Error(`${what}: ${err.message}`);
      await sleep(1000 * attempt ** 2);
    }
  }
}

const getJson = (url) =>
  retry(url, async () => {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  });

/** A stalled read must end, or it would hold the whole run open. */
const timedFetch = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(90000) });

/** Run `fn` over `items`, at most `n` at a time. */
export async function pool(items, n, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]);
    }),
  );
}

const overlaps = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

/** The box [west, south, east, north] reaching `radius` metres from a point. */
function boxRound({ lat, lng }, radius) {
  const dy = radius / 110540;
  const dx = radius / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lng - dx, lat - dy, lng + dx, lat + dy];
}

/** The newest release's files of one type, each with the area it covers. */
async function files(release, type) {
  const base = `${CATALOG}/${release}/buildings/${type}`;
  const { links } = await getJson(`${base}/collection.json`);
  const out = [];
  await pool(links.filter((l) => l.rel === "item"), 24, async (link) => {
    const href = new URL(link.href, `${base}/`).href;
    const item = await getJson(href);
    const url = Object.values(item.assets)
      .flatMap((a) => [a.href, ...Object.values(a.alternate ?? {}).map((x) => x.href)])
      .find((u) => u?.startsWith("https://") && u.includes("amazonaws.com"));
    if (!url || !item.bbox) throw new Error(`${href}: no file address or area in the catalogue`);
    out.push({ type, url, bbox: item.bbox });
  });
  if (!out.length) throw new Error(`Overture ${release} lists no ${type} files`);
  return out;
}

/** The area a row group covers, from its column statistics. */
function groupBox(group) {
  const stat = (name, key) =>
    group.columns.find((c) => c.meta_data.path_in_schema.join(".") === `bbox.${name}`)?.meta_data.statistics?.[key];
  const box = [stat("xmin", "min_value"), stat("ymin", "min_value"), stat("xmax", "max_value"), stat("ymax", "max_value")];
  // Without statistics it could hold anything, so it has to be read.
  return box.every(Number.isFinite) ? box : [-180, -90, 180, 90];
}

/**
 * One Overture building in the shape lib/atlas/surroundings-core.ts reads.
 * A building in several pieces becomes one footprint each; courtyards are
 * left out, as a hole in a building blocks the view no less.
 */
function toWays(row, type) {
  if (row.is_underground) return [];
  const tags = type === "building_part" ? { "building:part": "yes" } : { building: "yes" };
  if (row.height > 0) tags.height = String(row.height);
  if (row.num_floors > 0) tags["building:levels"] = String(row.num_floors);
  const g = row.geometry;
  const polygons = g?.type === "Polygon" ? [g.coordinates] : g?.type === "MultiPolygon" ? g.coordinates : [];
  return polygons.map(([ring]) => ({ type: "way", tags, geometry: ring.map(([lon, lat]) => ({ lat, lon })) }));
}

/**
 * Find the footprints within `radius` of every point, calling `onPoint(point,
 * ways)` as each one's are complete — or with null when a block it needed
 * could not be read, since half the buildings would pass for open ground.
 * `stop()` is asked before each block; once true, the rest are left alone.
 */
export async function eachWithBuildings(points, radius, { onPoint, stop = () => false, log = () => {} }) {
  const { latest: release } = await getJson(`${CATALOG}/catalog.json`);
  if (!release) throw new Error("the Overture catalogue names no latest release");
  const wanted = points.map((point) => ({ point, box: boxRound(point, radius), ways: [], blocks: 0, broken: false }));

  const all = (await Promise.all([files(release, "building"), files(release, "building_part")])).flat();
  const blocks = [];
  await pool(all, 12, async (f) => {
    const near = wanted.filter((w) => overlaps(w.box, f.bbox));
    if (!near.length) return;
    const { file, metadata } = await retry(f.url, async () => {
      const file = await asyncBufferFromUrl({ url: f.url, fetch: timedFetch });
      return { file, metadata: await parquetMetadataAsync(file, { initialFetchSize: 2 ** 20 }) };
    });
    let rowStart = 0;
    for (const group of metadata.row_groups) {
      const rowEnd = rowStart + Number(group.num_rows);
      const box = groupBox(group);
      const here = near.filter((w) => overlaps(w.box, box));
      if (here.length) blocks.push({ type: f.type, url: f.url, file, metadata, rowStart, rowEnd, here });
      for (const w of here) w.blocks++;
      rowStart = rowEnd;
    }
  });
  log(`Overture ${release}: ${points.length} hotels fall in ${blocks.length} blocks`);

  // Neighbours together, so hotels finish as the run goes and not all at its end.
  blocks.sort((a, b) => a.url.localeCompare(b.url) || a.rowStart - b.rowStart);
  // Whole buildings before their parts. When a point falls beside a tower, its
  // outline and its podium can be equally near, and the first is taken as the
  // hotel: the Burj Khalifa must not come out 15 m tall.
  const isPart = (way) => (way.tags["building:part"] ? 1 : 0);
  const settle = (w) => onPoint(w.point, w.broken ? null : w.ways.sort((a, b) => isPart(a) - isPart(b)));
  for (const w of wanted) if (!w.blocks) await settle(w);

  await pool(blocks, 6, async (b) => {
    if (stop()) return;
    try {
      const found = await retry(b.url, async () => {
        const read = (columns, rowStart, rowEnd) =>
          parquetReadObjects({ file: b.file, metadata: b.metadata, columns, rowStart, rowEnd, compressors });
        const boxes = await read(["bbox"], b.rowStart, b.rowEnd);
        const hits = b.here.map((w) => {
          const rows = [];
          boxes.forEach(({ bbox: x }, i) => {
            if (overlaps(w.box, [x.xmin, x.ymin, x.xmax, x.ymax])) rows.push(i);
          });
          return rows;
        });
        if (!hits.some((rows) => rows.length)) return hits;
        const rows = await read(["geometry", "height", "num_floors", "is_underground"], b.rowStart, b.rowEnd);
        return hits.map((is) => is.flatMap((i) => toWays(rows[i], b.type)));
      });
      b.here.forEach((w, i) => w.ways.push(...found[i]));
    } catch (err) {
      log(`  ✗ ${err.message}`);
      for (const w of b.here) w.broken = true;
    }
    for (const w of b.here) if (--w.blocks === 0) await settle(w);
  });
}
