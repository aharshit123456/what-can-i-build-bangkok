// "My designs" (spec §4): edited and imported designs, kept in localStorage per plot, checked like any preset.
import { evaluateDesign, type DesignResult } from '../engine/check';
import type { SiteResult } from '../engine/types';
import type { LngLat, LocalFrame } from '../geo/projection';
import { USES } from '../rules/uses';
import { toLocalBands } from './convert';
import { floorsOfBands } from './bands';
import { validateDesignFile, type DesignFile } from './format';

export const MINE_KEY = 'bkk-designs-v1';

export interface MyDesign {
  /** stable id, also used in share links: `my-<n>` */
  id: string;
  /** which plot it belongs to (rounded plot hash) */
  plot: string;
  file: DesignFile;
  added: string;
  /** ISO time it was deleted: set = in the bin (undo-bin-rotate spec §3) */
  deletedAt?: string;
}

/**
 * Plot identity for "My designs": centroid (≈ 10 m) and area (≈ 20 m²), so it ignores vertex order, the closing point
 * and float noise, but a different plot gets a different key.
 */
export function plotHashOf(plot: LngLat[]): string {
  const r = plot.length > 1 && plot[0][0] === plot[plot.length - 1][0] && plot[0][1] === plot[plot.length - 1][1] ? plot.slice(0, -1) : plot;
  if (r.length < 3) return 'none';
  const lat0 = (r.reduce((s, p) => s + p[1], 0) / r.length) * (Math.PI / 180);
  const kx = 111320 * Math.cos(lat0), ky = 110540;
  let a = 0, cx = 0, cy = 0;
  const [ox, oy] = r[0]; // relative to the first vertex: no cancellation on 100°/13° coordinates
  for (let i = 0; i < r.length; i++) {
    const x0 = r[i][0] - ox, y0 = r[i][1] - oy, x1 = r[(i + 1) % r.length][0] - ox, y1 = r[(i + 1) % r.length][1] - oy;
    const c = x0 * y1 - x1 * y0;
    a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
  }
  if (Math.abs(a) < 1e-14) return 'none';
  cx = ox + cx / (3 * a); cy = oy + cy / (3 * a);
  const m2 = Math.abs(a / 2) * kx * ky;
  return `${cx.toFixed(4)},${cy.toFixed(4)},${Math.round(m2 / 20)}`;
}

/** Everything stored (all plots). Corrupt or invalid entries are dropped, never fatal. */
export function loadAll(storage: Pick<Storage, 'getItem'> | null = safeStorage()): MyDesign[] {
  try {
    const raw = storage?.getItem(MINE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((d): d is MyDesign => !!d && typeof d.id === 'string' && typeof d.plot === 'string' && validateDesignFile(d.file).ok);
  } catch {
    return [];
  }
}

export function saveAll(all: MyDesign[], storage: Pick<Storage, 'setItem'> | null = safeStorage()): boolean {
  try { storage?.setItem(MINE_KEY, JSON.stringify(all)); return !!storage; } catch { return false; }
}

export function nextId(all: MyDesign[]): string {
  let n = 1;
  const used = new Set(all.map((d) => d.id));
  while (used.has(`my-${n}`)) n++;
  return `my-${n}`;
}

function safeStorage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

/** Check a design file on the current site. The app's building type is used; a different `use` in the file is noted. */
export function evaluateFile(site: SiteResult, frame: LocalFrame, id: string, file: DesignFile, unitSizeDefault: number): { d: DesignResult; note: string } {
  const { bands } = toLocalBands(file, frame);
  const floors = floorsOfBands(bands);
  const d = evaluateDesign(site, {
    id, name: file.name, floors, unitSize: file.unitSize ?? unitSizeDefault,
    basementParking: file.basementParking, withMesh: false,
  });
  const notes: string[] = [];
  if (file.use && file.use !== site.options.use) notes.push(`The file is for ${USES[file.use].label.toLowerCase()}; it is checked as ${USES[site.options.use].label.toLowerCase()}, the building type selected now.`);
  if (file.notes) notes.push(file.notes);
  return { d, note: notes.join(' ') };
}

// ---------------------------------------------------------------------------------------------------- the bin (spec §3)

export const BIN_DAYS = 30;
export const inBin = (d: MyDesign) => !!d.deletedAt;
export const trashDesign = (all: MyDesign[], id: string, now = new Date()): MyDesign[] => all.map((d) => (d.id === id && !d.deletedAt ? { ...d, deletedAt: now.toISOString() } : d));
export const untrashDesign = (all: MyDesign[], id: string): MyDesign[] => all.map((d) => {
  if (d.id !== id || !d.deletedAt) return d;
  const { deletedAt: _x, ...rest } = d;
  return rest;
});
/** only a design that is in the bin can be deleted for good */
export const deleteForever = (all: MyDesign[], id: string): MyDesign[] => all.filter((d) => !(d.id === id && d.deletedAt));
export const emptyBin = (all: MyDesign[]): MyDesign[] => all.filter((d) => !d.deletedAt);
/** drop designs that have been in the bin for more than 30 days (run on load) */
export function purgeBin(all: MyDesign[], now = new Date()): MyDesign[] {
  const cut = now.getTime() - BIN_DAYS * 864e5;
  const out = all.filter((d) => !d.deletedAt || !(Date.parse(d.deletedAt) < cut));
  return out.length === all.length ? all : out;
}

// ------------------------------------------------------------------- designs for an earlier shape of the plot (spec §10.2)

/** a plot hash parsed back: centroid lng/lat (to 4 decimals) and area in m² (to 20 m²); null for 'none' or junk */
export function parsePlotHash(h: string): { lng: number; lat: number; area: number } | null {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+)$/.exec(h);
  return m ? { lng: +m[1], lat: +m[2], area: +m[3] * 20 } : null;
}

/**
 * Designs saved for an earlier shape of this plot: not in the bin, not filed under `plotHash`, and with a plot centroid
 * within `maxDistM` of the current one. The hash keeps the centroid to about 10 m, so the distance is that coarse too.
 */
export function nearbyDesigns(all: MyDesign[], plotHash: string, maxDistM = 50): MyDesign[] {
  const here = parsePlotHash(plotHash);
  if (!here) return [];
  const kx = 111320 * Math.cos((here.lat * Math.PI) / 180), ky = 110540;
  return all.filter((d) => {
    if (inBin(d) || d.plot === plotHash) return false;
    const p = parsePlotHash(d.plot);
    return !!p && Math.hypot((p.lng - here.lng) * kx, (p.lat - here.lat) * ky) <= maxDistM;
  });
}

/** file a design under another plot; only `plot` changes */
export const refileDesign = (all: MyDesign[], id: string, plotHash: string): MyDesign[] => all.map((d) => (d.id === id ? { ...d, plot: plotHash } : d));
