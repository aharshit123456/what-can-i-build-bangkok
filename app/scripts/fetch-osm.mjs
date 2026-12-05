#!/usr/bin/env node
// Pre-bake OSM buildings + roads for the Thong Lo / Ekkamai demo area into static GeoJSON.
//
//   node scripts/fetch-osm.mjs
//
// Overpass responses are treated strictly as DATA: we JSON.parse them, keep a whitelist of
// tags (coerced to short strings), and never evaluate or follow anything inside them.
// Output: public/data/buildings.geojson, public/data/roads.geojson, public/data/osm-meta.json

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = join(HERE, '..', 'public', 'data');

// ~1.6 x 1.6 km box covering Sukhumvit 55 (Thong Lo) to Sukhumvit 63 (Ekkamai).
const BBOX = { s: 13.7170, w: 100.5710, n: 13.7315, e: 100.5870 };
const bboxStr = `${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e}`;

const MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.osm.jp/api/interpreter',
];
const UA = 'bkk-envelope-tool/0.1 (research prototype; static pre-bake)';

const BUILDING_TAGS = ['building', 'height', 'building:levels', 'name', 'name:en', 'min_height', 'building:min_level', 'roof:levels'];
const ROAD_TAGS = ['highway', 'name', 'name:en', 'width', 'lanes', 'oneway', 'ref'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query, label) {
  const attempts = 3;
  let lastErr;
  for (let round = 0; round < attempts; round++) {
    for (const url of MIRRORS) {
      const t0 = Date.now();
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 200_000);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ data: query }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        const text = await res.text();
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        let json;
        try {
          json = JSON.parse(text); // data only
        } catch {
          throw new Error('non-JSON response (probably an HTML error page)');
        }
        if (!json || !Array.isArray(json.elements)) throw new Error('JSON without elements[]');
        if (json.remark && /error/i.test(String(json.remark))) throw new Error('remark: ' + String(json.remark).slice(0, 120));
        console.log(`[${label}] ${url} OK in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${json.elements.length} elements`);
        return json;
      } catch (err) {
        lastErr = err;
        console.warn(`[${label}] ${url} failed after ${((Date.now() - t0) / 1000).toFixed(1)} s: ${err.message}`);
      }
    }
    const wait = 5000 * (round + 1);
    console.warn(`[${label}] all mirrors failed (round ${round + 1}/${attempts}); retrying in ${wait / 1000} s`);
    await sleep(wait);
  }
  throw lastErr ?? new Error('Overpass failed');
}

function pickTags(tags, allow) {
  const out = {};
  if (!tags || typeof tags !== 'object') return out;
  for (const k of allow) {
    const v = tags[k];
    if (typeof v === 'string' || typeof v === 'number') out[k] = String(v).slice(0, 120);
  }
  return out;
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
function toRing(geom) {
  if (!Array.isArray(geom)) return null;
  const ring = [];
  for (const p of geom) if (p && isNum(p.lon) && isNum(p.lat)) ring.push([+p.lon.toFixed(7), +p.lat.toFixed(7)]);
  return ring;
}
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

// Join open member ways of a multipolygon relation into closed rings.
function joinRings(lines) {
  const pending = lines.filter((l) => l && l.length >= 2).map((l) => l.slice());
  const rings = [];
  while (pending.length) {
    let cur = pending.shift();
    let guard = 0;
    while (!same(cur[0], cur[cur.length - 1]) && guard++ < 1000) {
      const end = cur[cur.length - 1];
      const i = pending.findIndex((l) => same(l[0], end) || same(l[l.length - 1], end));
      if (i < 0) break;
      const next = pending.splice(i, 1)[0];
      cur = cur.concat(same(next[0], end) ? next.slice(1) : next.reverse().slice(1));
    }
    if (cur.length >= 4 && same(cur[0], cur[cur.length - 1])) rings.push(cur);
  }
  return rings;
}

function buildingsToGeoJSON(json) {
  const features = [];
  for (const el of json.elements) {
    if (!el || typeof el !== 'object') continue;
    const tags = pickTags(el.tags, BUILDING_TAGS);
    if (!tags.building) continue;
    if (el.type === 'way') {
      const ring = toRing(el.geometry);
      if (!ring || ring.length < 4 || !same(ring[0], ring[ring.length - 1])) continue;
      features.push({ type: 'Feature', id: `w${el.id}`, properties: { id: `w${el.id}`, ...tags }, geometry: { type: 'Polygon', coordinates: [ring] } });
    } else if (el.type === 'relation' && Array.isArray(el.members)) {
      const outers = joinRings(el.members.filter((m) => m && m.type === 'way' && m.role !== 'inner').map((m) => toRing(m.geometry)));
      const inners = joinRings(el.members.filter((m) => m && m.type === 'way' && m.role === 'inner').map((m) => toRing(m.geometry)));
      if (!outers.length) continue;
      // Simple assignment: all inners go with the first outer (good enough for context extrusion).
      const polys = outers.map((o, i) => (i === 0 ? [o, ...inners] : [o]));
      features.push({ type: 'Feature', id: `r${el.id}`, properties: { id: `r${el.id}`, ...tags }, geometry: { type: 'MultiPolygon', coordinates: polys } });
    }
  }
  return { type: 'FeatureCollection', features };
}

function roadsToGeoJSON(json) {
  const features = [];
  for (const el of json.elements) {
    if (!el || el.type !== 'way') continue;
    const tags = pickTags(el.tags, ROAD_TAGS);
    if (!tags.highway) continue;
    const line = toRing(el.geometry);
    if (!line || line.length < 2) continue;
    features.push({ type: 'Feature', id: `w${el.id}`, properties: { id: `w${el.id}`, ...tags }, geometry: { type: 'LineString', coordinates: line } });
  }
  return { type: 'FeatureCollection', features };
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  const roadsQ = `[out:json][timeout:180];
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|road)(_link)?$"](${bboxStr});
out tags geom;`;
  const roads = roadsToGeoJSON(await overpass(roadsQ, 'roads'));
  await writeFile(join(OUT_DIR, 'roads.geojson'), JSON.stringify(roads));
  console.log(`roads: ${roads.features.length} features`);

  const bQ = `[out:json][timeout:180];
(way["building"](${bboxStr});relation["building"](${bboxStr}););
out tags geom;`;
  const buildings = buildingsToGeoJSON(await overpass(bQ, 'buildings'));
  await writeFile(join(OUT_DIR, 'buildings.geojson'), JSON.stringify(buildings));
  const withH = buildings.features.filter((f) => f.properties.height).length;
  const withL = buildings.features.filter((f) => f.properties['building:levels']).length;
  console.log(`buildings: ${buildings.features.length} features (height ${withH}, levels ${withL})`);

  await writeFile(
    join(OUT_DIR, 'osm-meta.json'),
    JSON.stringify({ bbox: BBOX, fetchedAt: new Date().toISOString(), attribution: '© OpenStreetMap contributors (ODbL)', roads: roads.features.length, buildings: buildings.features.length }, null, 2),
  );
}

main().catch((e) => {
  console.error('fetch-osm failed:', e.message);
  process.exit(1);
});
