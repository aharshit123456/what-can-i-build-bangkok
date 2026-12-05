import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../geo/projection';
import type { EditBand, EditDesign } from './editorState';
import { centroid, pivotOf, rotateBands, rotateRing, snapAngle, wrapDeg } from './transform';

const sq = (x0: number, y0: number, w: number, h: number): Vec2[] => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
const area = (r: Vec2[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
const close = (a: Vec2[], b: Vec2[]) => a.forEach((p, i) => { expect(p[0]).toBeCloseTo(b[i][0], 9); expect(p[1]).toBeCloseTo(b[i][1], 9); });
const band = (outline: Vec2[], z0: number, floors: number, holes?: Vec2[][]): EditBand => ({ name: 'b', outline, holes, z0, floors, floorHeight: 3, use: 'residential', auto: false });

describe('rotate', () => {
  it('360°, or 90° four times, gives the outline back; the area is unchanged', () => {
    const r = sq(3, 4, 20, 10), p: Vec2 = [7, 1];
    close(rotateRing(r, 360, p), r);
    let x = r;
    for (let k = 0; k < 4; k++) x = rotateRing(x, 90, p);
    close(x, r);
    expect(area(rotateRing(r, 37, p))).toBeCloseTo(area(r), 9);
  });

  it('90° is counter-clockwise', () => {
    close(rotateRing([[1, 0]], 90, [0, 0]), [[0, 1]]);
  });

  it('holes turn with the outline', () => {
    const d: EditDesign = { name: 'd', from: 'blank', unitSize: 45, basementParking: 'auto', bands: [band(sq(0, 0, 20, 20), 0, 2, [sq(5, 5, 4, 4).reverse()])] };
    const r = rotateBands(d, 0, 90);
    const c = centroid(d.bands[0].outline as Vec2[]);
    close(r.bands[0].holes![0] as Vec2[], rotateRing(d.bands[0].holes![0] as Vec2[], 90, c));
  });

  it('whole building: every band keeps its offset from the pivot, about the largest ground band', () => {
    const d: EditDesign = { name: 'd', from: 'blank', unitSize: 45, basementParking: 'auto', bands: [band(sq(0, 0, 40, 30), 0, 4), band(sq(10, 5, 10, 10), 12, 20)] };
    const p = pivotOf(d, 'all');
    expect(p[0]).toBeCloseTo(20); expect(p[1]).toBeCloseTo(15);
    const r = rotateBands(d, 'all', 30);
    d.bands.forEach((b, i) => close(r.bands[i].outline as Vec2[], rotateRing(b.outline as Vec2[], 30, p)));
    expect(r.bands[1].z0).toBe(12);
    // one band about its own centroid; the other untouched
    const one = rotateBands(d, 1, 45);
    expect(one.bands[0]).toBe(d.bands[0]);
    expect(centroid(one.bands[1].outline as Vec2[])[0]).toBeCloseTo(15);
  });

  it('snapAngle and wrapDeg', () => {
    expect(snapAngle(22)).toBe(15);
    expect(snapAngle(23)).toBe(30);
    expect(snapAngle(-7)).toBe(0);
    expect(snapAngle(-8)).toBe(-15);
    expect(wrapDeg(270)).toBe(-90);
    expect(wrapDeg(-180)).toBe(180);
    expect(wrapDeg(30)).toBe(30);
  });
});
