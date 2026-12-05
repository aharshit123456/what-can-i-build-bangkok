// Seeded plot generators shared by the fuzz and golden tests.
import { DEFAULT_OPTIONS, type EngineOptions } from './types';
import type { Vec2 } from '../geo/projection';

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export type Gen = (r: () => number) => Vec2[];
export const rect = (w: number, h: number, rot = 0): Vec2[] => {
  const c = Math.cos(rot), s = Math.sin(rot);
  return ([[0, 0], [w, 0], [w, h], [0, h]] as Vec2[]).map(([x, y]) => [x * c - y * s, x * s + y * c]);
};
export const GENS: Record<string, Gen> = {
  convex: (r) => { const n = 3 + Math.floor(r() * 9), R = 10 + r() * 120; const a = Array.from({ length: n }, () => r() * 2 * Math.PI).sort((x, y) => x - y); return a.map((t) => [R * Math.cos(t), R * Math.sin(t) * (0.3 + r())]); },
  star: (r) => { const n = 5 + Math.floor(r() * 20), R = 20 + r() * 100; return Array.from({ length: 2 * n }, (_, i) => { const t = (i / (2 * n)) * 2 * Math.PI, rr = i % 2 ? R * (0.3 + 0.5 * r()) : R; return [rr * Math.cos(t), rr * Math.sin(t)] as Vec2; }); },
  rect: (r) => rect(5 + r() * 200, 5 + r() * 200, r() * Math.PI),
  sliver: (r) => rect(100 + r() * 400, 0.5 + r() * 8, r() * Math.PI),
  tiny: (r) => rect(1 + r() * 10, 1 + r() * 10, r()),
  huge: (r) => rect(300 + r() * 400, 300 + r() * 400, r()),
  L: (r) => { const a = 30 + r() * 80, b = 30 + r() * 80, t = 8 + r() * 25; return [[0, 0], [a, 0], [a, t], [t, t], [t, b], [0, b]]; },
  U: (r) => { const a = 40 + r() * 80, b = 30 + r() * 80, t = 6 + r() * 15; return [[0, 0], [a, 0], [a, b], [a - t, b], [a - t, t], [t, t], [t, b], [0, b]]; },
  many: (r) => { const n = 60 + Math.floor(r() * 200), R = 30 + r() * 60; return Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 * Math.PI, rr = R * (1 + 0.08 * Math.sin(7 * t) + 0.02 * r()); return [rr * Math.cos(t), rr * Math.sin(t)] as Vec2; }); },
  collinear: (r) => { const w = 20 + r() * 60, h = 20 + r() * 60; return [[0, 0], [w / 3, 0], [(2 * w) / 3, 0], [w, 0], [w, h], [w / 2, h], [0, h]]; },
  duplicate: (r) => { const p = rect(20 + r() * 60, 20 + r() * 60, r()); return [p[0], p[0], p[1], p[2], p[2], p[3]]; },
  spike: (r) => { const w = 40 + r() * 40, h = 40 + r() * 40; return [[0, 0], [w, 0], [w, h], [w / 2 + 0.01, h], [w / 2, h + 80 + r() * 100], [w / 2 - 0.01, h], [0, h]]; },
  cw: (r) => rect(20 + r() * 60, 20 + r() * 60, r()).reverse(),
  triangle: (r) => [[0, 0], [20 + r() * 100, 0], [r() * 60, 20 + r() * 100]],
  farOrigin: (r) => rect(30 + r() * 40, 30 + r() * 40, r()).map(([x, y]) => [x + 4000, y - 3000] as Vec2),
};
export const WS = [0.1, 3, 6, 9.99, 10, 12, 17.99, 18, 20, 20.01, 30, 60, 200];
export const OPTS: EngineOptions[] = [
  DEFAULT_OPTIONS,
  { ...DEFAULT_OPTIONS, plantedBase: 'required' },
  { ...DEFAULT_OPTIONS, farBonus: 0.2, parkingCountsTowardFAR: false },
  { ...DEFAULT_OPTIONS, openSpaceBase: 'largestFloor', condoUnitInterpretation: 'all_units', areaBasis: 'gfa_excluding_parking' },
  { ...DEFAULT_OPTIONS, use: 'hotel' },
  { ...DEFAULT_OPTIONS, use: 'office', parkingCountsTowardFAR: false },
  { ...DEFAULT_OPTIONS, use: 'retail', nearStation: true },
  { ...DEFAULT_OPTIONS, use: 'mixed', plantedBase: 'required' },
  { ...DEFAULT_OPTIONS, use: 'apartment', farBonus: 0.2 },
];

