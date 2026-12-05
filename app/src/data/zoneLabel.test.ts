import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zoneInWords, zoneLabel } from './zoneLabel';

const feats = JSON.parse(readFileSync(new URL('../../public/data/bkk-zoning-2556.geojson', import.meta.url), 'utf8')).features as { properties: { zone: string; category: string } }[];

describe('zoneLabel', () => {
  it('every zone code in the zoning file gets a plain-words label from its category', () => {
    for (const f of feats) expect(zoneLabel(f.properties.zone, f.properties.category)).toMatch(new RegExp(`^${f.properties.zone} · [a-z -]+$`));
    expect(zoneLabel('ย.9', 'residential_high')).toBe('ย.9 · high-density residential');
    expect(zoneInWords('พ.3', 'commercial')).toBe('พ.3 (commercial)');
  });
  it('an unknown category falls back to the code', () => {
    expect(zoneLabel('X.1', 'mystery')).toBe('X.1');
    expect(zoneLabel('X.1', null)).toBe('X.1');
  });
});
