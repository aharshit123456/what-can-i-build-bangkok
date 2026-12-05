// Small axonometric drawing of a design on its plot, as SVG (for the gallery). All thumbnails of one plot share a
// projection and scale, so heights compare honestly. Painter's order: bands bottom-up, far before near; faces far first.
import type { DesignResult, Floor } from '../engine/check';
import type { SiteResult } from '../engine/types';
import type { Vec2 } from '../geo/projection';
import { bandsFromFloors, type LocalBand } from '../design/presets';

const BETA = (28 * Math.PI) / 180; // plan rotation for a three-quarter view from the road
const ELEV_Y = 0.5; // plan depth foreshortening
const ELEV_Z = 0.87; // height foreshortening

export interface ThumbProjection {
  /** plan point + height → screen (before fit) */
  p: (q: Vec2, z: number) => [number, number];
  depth: (q: Vec2) => number;
  /** fit transform to the box */
  fit: { s: number; dx: number; dy: number };
  w: number;
  h: number;
}

/** One projection for every thumbnail of this site: the plot plus the tallest design fit the box. */
export function thumbProjection(site: SiteResult, maxTop: number, w = 240, h = 200, pad = 6): ThumbProjection {
  const { a, t, u } = site.sky;
  const c = Math.cos(BETA), s = Math.sin(BETA);
  const plan = (q: Vec2): [number, number] => {
    const tt = (q[0] - a[0]) * t[0] + (q[1] - a[1]) * t[1];
    const uu = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1];
    return [tt * c + uu * s, -tt * s + uu * c];
  };
  const p = (q: Vec2, z: number): [number, number] => { const [x, y] = plan(q); return [x, -(y * ELEV_Y + z * ELEV_Z)]; };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const q of site.ring) for (const z of [0, Math.max(3, maxTop)]) {
    const [x, y] = p(q, z);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const sc = Math.min((w - 2 * pad) / Math.max(1e-6, x1 - x0), (h - 2 * pad) / Math.max(1e-6, y1 - y0));
  return { p, depth: (q) => plan(q)[1], fit: { s: sc, dx: pad - x0 * sc + ((w - 2 * pad) - (x1 - x0) * sc) / 2, dy: pad - y0 * sc + ((h - 2 * pad) - (y1 - y0) * sc) / 2 }, w, h };
}

const USE_COL: Record<Floor['use'], [number, number, number]> = {
  residential: [222, 229, 237],
  parking: [176, 183, 192],
  retail: [240, 214, 160],
};
const FAIL_COL: [number, number, number] = [244, 190, 198];

function shade([r, g, b]: [number, number, number], k: number): string {
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}
const signed = (r: Vec2[]) => { let A = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; };

interface Face { depth: number; d: string; fill: string; stroke: string; lines?: string }

function prismFaces(b: LocalBand, P: ThumbProjection, failing: boolean): Face[] {
  const tf = ([x, y]: [number, number]) => `${(x * P.fit.s + P.fit.dx).toFixed(1)},${(y * P.fit.s + P.fit.dy).toFixed(1)}`;
  const z0 = b.z0, z1 = b.z0 + b.floors * b.floorHeight;
  const base = failing ? FAIL_COL : USE_COL[b.use];
  const edge = failing ? '#b4232f' : '#5b6673';
  const faces: Face[] = [];
  const stride = Math.max(1, Math.ceil(b.floors / 24));
  for (const ring of b.polys) {
    const hole = signed(ring) < 0;
    for (let i = 0; i < ring.length; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
      // outward normal (outer rings are CCW, holes CW: the right-hand normal points out of the solid either way)
      const ex = p1[0] - p0[0], ey = p1[1] - p0[1];
      const L = Math.hypot(ex, ey) || 1;
      const nx = ey / L, ny = -ex / L;
      // facing the viewer if the normal points towards the road side of the rotated plan (smaller depth)
      const mid: Vec2 = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2];
      const toward = P.depth([mid[0] + nx, mid[1] + ny]) < P.depth(mid);
      if (!toward) continue; // back faces are always covered by the front faces and the top
      const light = 0.62 + 0.3 * Math.max(0, nx * -0.6 + ny * -0.8);
      let lines = '';
      if (b.floors > 1) for (let k = stride; k < b.floors; k += stride) { const z = z0 + k * b.floorHeight; lines += `M${tf(P.p(p0, z))}L${tf(P.p(p1, z))}`; }
      faces.push({
        depth: P.depth(mid) + (hole ? 0 : 0),
        d: `M${tf(P.p(p0, z0))}L${tf(P.p(p1, z0))}L${tf(P.p(p1, z1))}L${tf(P.p(p0, z1))}Z`,
        fill: shade(base, light), stroke: edge, lines,
      });
    }
  }
  faces.sort((x, y) => y.depth - x.depth);
  // top: all rings in one path (even-odd keeps courtyards open)
  const top = b.polys.map((r) => 'M' + r.map((q) => tf(P.p(q, z1))).join('L') + 'Z').join('');
  faces.push({ depth: -Infinity, d: top, fill: shade(base, 1.04), stroke: edge });
  return faces;
}

export function DesignThumb({ d, site, P, failing, selected }: { d: DesignResult | null; site: SiteResult; P: ThumbProjection; failing: boolean; selected?: boolean }) {
  const tf = ([x, y]: [number, number]) => `${(x * P.fit.s + P.fit.dx).toFixed(1)},${(y * P.fit.s + P.fit.dy).toFixed(1)}`;
  const plot = 'M' + site.ring.map((q) => tf(P.p(q, 0))).join('L') + 'Z';
  const fe = site.frontEdge, r = site.ring;
  const front = `M${tf(P.p(r[fe], 0))}L${tf(P.p(r[(fe + 1) % r.length], 0))}`;
  const bands = d?.floors.length ? bandsFromFloors(d.floors, (f) => f.band ?? f.use) : [];
  // bottom-up; at one level, far before near
  const minDepth = (b: LocalBand) => Math.min(...b.polys.flat().map((q) => P.depth(q)));
  bands.sort((x, y) => x.z0 - y.z0 || minDepth(y) - minDepth(x));
  return (
    <svg className={`thumb${selected ? ' sel' : ''}`} viewBox={`0 0 ${P.w} ${P.h}`} role="img" aria-label={d ? `${d.name}, ${d.floors.length} storeys` : 'not buildable here'}>
      <path d={plot} fill="#fbe7a1" stroke="#15181c" strokeWidth={0.8} />
      <path d={front} stroke="#e11d48" strokeWidth={2} />
      {bands.map((b, i) => (
        <g key={i}>
          {prismFaces(b, P, failing).map((f, j) => (
            <g key={j}>
              <path d={f.d} fill={f.fill} stroke={f.stroke} strokeWidth={0.5} fillRule="evenodd" strokeLinejoin="round" />
              {f.lines && <path d={f.lines} stroke={f.stroke} strokeOpacity={0.35} strokeWidth={0.35} fill="none" />}
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
