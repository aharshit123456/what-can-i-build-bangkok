// Hand the result to an architect: a GLB of the 3D shapes (plot, envelopes, designs, nearby context) and a
// CSV of every number on screen (site, envelopes, designs, checklists, open-space breakdown, assumptions).
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { FeatureCollection } from 'geojson';
import type { SiteResult } from '../engine/types';
import type { MeshData } from '../engine/geometry';
import { meshOfFloors } from '../engine/check';
import type { DesignView } from '../map/ThreeLayer';
import { SCENE_COLORS } from '../map/ThreeLayer';
import type { LocalFrame, LngLat, Vec2 } from '../geo/projection';
import { PROFILE } from '../rules/y10';
import { USES } from '../rules/uses';

/** Local metres (x east, y north, z up) → glTF (Y up, −Z north), origin moved to the plot centroid. */
let OX = 0, OY = 0;
const toGltf = (x: number, y: number, z: number): [number, number, number] => [x - OX, z, -(y - OY)];

function meshFrom(md: MeshData, name: string, color: string, opacity = 1): THREE.Mesh {
  const pos = new Float32Array(md.positions.length);
  for (let i = 0; i < md.positions.length; i += 3) {
    const [a, b, c] = toGltf(md.positions[i], md.positions[i + 1], md.positions[i + 2]);
    pos[i] = a; pos[i + 1] = b; pos[i + 2] = c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(md.indices, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.8, side: THREE.DoubleSide });
  m.name = name;
  const mesh = new THREE.Mesh(g, m);
  mesh.name = name;
  return mesh;
}

function prism(ring: Vec2[], z0: number, h: number, name: string, color: string, opacity = 1): THREE.Mesh {
  // ExtrudeGeometry works in a plane; build it in (x, y) and map to glTF axes afterwards.
  const shape = new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  g.translate(0, 0, z0);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const [a, b, c] = toGltf(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, a, b, c); }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color, transparent: opacity < 1, opacity, roughness: 0.9, side: THREE.DoubleSide });
  m.name = name;
  const mesh = new THREE.Mesh(g, m);
  mesh.name = name;
  return mesh;
}

export interface ExportInput {
  site: SiteResult;
  frame: LocalFrame;
  plot: LngLat[];
  designA: DesignView | null;
  designB: DesignView | null;
  buildings: FeatureCollection | null;
  hiddenBuildingIds: string[];
  /** context radius around the plot centroid, metres */
  contextRadius?: number;
}

export async function exportGLB(inp: ExportInput): Promise<Blob> {
  const { site, frame } = inp;
  const scene = new THREE.Scene();
  scene.name = 'what-can-i-build-here';
  OX = site.ring.reduce((s, p) => s + p[0], 0) / site.ring.length;
  OY = site.ring.reduce((s, p) => s + p[1], 0) / site.ring.length;
  scene.userData = {
    units: 'metres', axes: 'glTF Y-up; +X east, −Z north', originLngLat: frame.toLngLat([OX, OY]),
    note: 'Origin = centre of the plot corners (WGS 84 lng/lat above), ground level. Concept massing for discussion, not a permit drawing.',
    zone: PROFILE.zone, plan: PROFILE.planName,
  };
  const plotMesh = prism(site.ring, 0, 0.05, 'plot', '#f2c14e');
  plotMesh.userData = { areaM2: Math.round(site.plotArea), frontageEdge: site.frontEdge, roadWidthM: site.W };
  scene.add(plotMesh);
  const env = new THREE.Group(); env.name = 'envelopes';
  if (site.low.mesh) { const m = meshFrom(site.low.mesh, 'envelope LOW (< 23 m, < 10,000 m²)', SCENE_COLORS.low, 0.25); m.userData = { topM: site.low.topHeight }; env.add(m); }
  if (site.high.allowed && site.high.mesh) { const m = meshFrom(site.high.mesh, 'envelope HIGH', SCENE_COLORS.high, 0.2); m.userData = { topM: site.high.topHeight }; env.add(m); }
  scene.add(env);
  const des = new THREE.Group(); des.name = 'designs';
  for (const dv of [inp.designA, inp.designB]) {
    const mesh = dv ? dv.d.mesh ?? meshOfFloors(dv.d.floors) : null;
    if (!dv || !mesh) continue;
    const ok = dv.v.status !== 'fail';
    const m = meshFrom(mesh, `${dv.d.name} [${dv.v.status.toUpperCase()}]`, ok ? (dv.d.id === 'A' ? '#c9d3dc' : '#b9c6d6') : SCENE_COLORS.fail, ok ? 1 : 0.6);
    m.userData = { verdict: dv.v.status, headline: dv.v.headline, storeys: dv.d.floors.length, slabHeightM: dv.d.slabHeight, topHeightM: dv.d.topHeight, countedGfaM2: Math.round(dv.d.countedGfa) };
    des.add(m);
  }
  scene.add(des);
  // existing buildings near the plot (OSM footprints, estimated heights)
  if (inp.buildings) {
    const ctx = new THREE.Group(); ctx.name = 'context (OSM, heights estimated)';
    const R = inp.contextRadius ?? 200;
    const cx = site.ring.reduce((s, p) => s + p[0], 0) / site.ring.length, cy = site.ring.reduce((s, p) => s + p[1], 0) / site.ring.length;
    const hidden = new Set(inp.hiddenBuildingIds);
    for (const f of inp.buildings.features) {
      if (hidden.has(String(f.properties?.id))) continue;
      const g = f.geometry;
      const outer = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null;
      if (!outer || outer.length < 4) continue;
      const ring = outer.slice(0, -1).map((c) => frame.toLocal([c[0], c[1]]));
      const bx = ring.reduce((s, p) => s + p[0], 0) / ring.length, by = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      if (Math.hypot(bx - cx, by - cy) > R) continue;
      const h = Number(f.properties?.h) || 10;
      const m = prism(ring, 0, h, `osm ${f.properties?.id ?? ''}`, '#9aa1aa');
      m.userData = { heightM: h, heightSource: f.properties?.hsrc ?? 'unknown' };
      ctx.add(m);
    }
    scene.add(ctx);
  }
  const out = await new GLTFExporter().parseAsync(scene, { binary: true });
  scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  return new Blob([out as ArrayBuffer], { type: 'model/gltf-binary' });
}

const q = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export interface CsvInput extends Omit<ExportInput, 'buildings' | 'hiddenBuildingIds' | 'frame'> {
  zone: string | null;
  roadName: string | null;
  wSource: string;
  computed: Record<string, string>;
  shareUrl: string;
  /** where each design came from: preset, editor, import:json, import:dxf, agent */
  sources?: Record<string, string>;
}

/** One table, long format: section, design, id, item, value, limit, status. Opens in Excel / Sheets (UTF-8 BOM for Thai). */
export function exportCSV(inp: CsvInput): Blob {
  const { site } = inp;
  const rows: unknown[][] = [['section', 'design_id', 'id', 'item', 'value', 'limit', 'status']];
  const add = (...r: unknown[]) => rows.push(r);
  add('meta', '', '', 'generated', new Date().toISOString());
  add('meta', '', '', 'tool', `What can I build here? · ${PROFILE.planName} · zone ${PROFILE.zone} · ${USES[inp.site.options.use].label}`);
  add('meta', '', '', 'link to this exact plot and settings', inp.shareUrl);
  add('meta', '', '', 'caveat', 'Concept-stage check against the encoded rules; not a permit review. Values marked estimated need confirming.');
  add('site', '', '', 'plot corners (lng lat)', inp.plot.map(([x, y]) => `${x.toFixed(7)} ${y.toFixed(7)}`).join('; '));
  add('site', '', '', 'plot area m²', site.plotArea.toFixed(1));
  add('site', '', '', 'perimeter m', site.perimeter.toFixed(1));
  add('site', '', '', 'zone (centroid)', inp.zone ?? 'outside zoning data');
  add('site', '', '', 'governing road', inp.roadName ?? 'none found');
  add('site', '', '', 'road right-of-way W m', site.W.toFixed(2), '', inp.wSource);
  add('site', '', '', 'frontage length m', site.frontageLength.toFixed(2));
  add('site', '', 'B1', 'road setback m', site.b1.toFixed(2), '', site.b1Case);
  add('site', '', 'Z1', 'plan GFA cap m²', site.gfaMaxPlan.toFixed(0));
  for (const r of [site.low, site.high]) {
    add('envelope', r.regime, '', 'allowed', r.allowed ? 'yes' : 'no', '', r.reason ?? '');
    if (!r.allowed) continue;
    add('envelope', r.regime, r.limits.gfaCapBy, 'GFA cap m²', r.limits.gfaCap.toFixed(0), '', r.limits.gfaCapNote);
    add('envelope', r.regime, '', 'top height m', r.topHeight.toFixed(2));
    add('envelope', r.regime, r.limits.coverageBinding, 'max coverage m²', r.limits.coverageEffective.toFixed(0));
    add('envelope', r.regime, r.limits.openBinding, 'required open space m²', r.limits.openReq.toFixed(0));
  }
  for (const dv of [inp.designA, inp.designB]) {
    if (!dv) continue;
    const { d, v } = dv, st = d.stats, id = d.id;
    add('design', id, '', 'name', d.name);
    add('design', id, '', 'source', inp.sources?.[id] ?? 'preset');
    add('design', id, '', 'verdict', v.status.toUpperCase(), '', v.headline);
    add('design', id, d.bindingRule, 'binding rule', d.bindingNote);
    add('design', id, '', 'storeys', d.floors.length, '', st.podiumFloors ? `${st.podiumFloors} podium + ${st.towerFloors} tower` : '');
    add('design', id, '', 'slab height m', d.slabHeight.toFixed(2));
    add('design', id, '', 'top height m (incl. parapet)', d.topHeight.toFixed(2));
    add('design', id, '', 'footprint m²', d.coverage.toFixed(0));
    add('design', id, '', 'residential GFA m²', d.residential.toFixed(0));
    add('design', id, '', 'parking area m²', st.parkingArea.toFixed(0), '', st.parkingNote);
    add('design', id, '', 'total floor area m²', d.totalFloorArea.toFixed(0));
    add('design', id, '', 'GFA counted for FAR m²', d.countedGfa.toFixed(0));
    add('design', id, '', 'FAR', st.far.toFixed(2));
    add('design', id, '', 'units (uniform size)', st.units);
    add('design', id, '', 'parking stalls required / provided', `${st.parkingRequired} / ${st.parkingProvided}`);
    for (const r of v.rows) add('check', id, r.id, r.label, r.actual, r.limit, r.status + (r.binding ? ' (binding)' : ''));
    const o = d.openSpace;
    if (o) {
      add('open space', id, 'Z3/B3', 'required open space m²', o.openRequired.toFixed(0), '', `${o.openBinding} binds`);
      add('open space', id, '', 'open space provided m²', o.openProvided.toFixed(0));
      add('open space', id, 'H4', 'of which paved fire road m²', o.paved.toFixed(0));
      add('open space', id, 'Z4', 'required planted / permeable m²', o.plantedRequired.toFixed(0), '', `50% of ${o.plantedBase === 'provided' ? 'open space provided' : 'required open space'}`);
      add('open space', id, 'Z4', 'planted / permeable provided m²', o.permeable.toFixed(0));
      add('open space', id, 'Z4', 'shortfall m²', o.shortfall.toFixed(0), '', o.passes ? 'pass' : 'fail');
      if (!o.passes) {
        add('open space', id, 'Z4', 'fix: more landscaping', o.fixLandscaping.resolves ? 'yes' : 'no', '', o.fixLandscaping.note);
        add('open space', id, 'Z4', 'fix: smaller footprint', o.fixFootprint.resolves ? 'yes' : 'no', '', o.fixFootprint.note);
      }
    }
  }
  for (const [k, v] of Object.entries(site.options)) add('assumption', '', '', k, v);
  for (const [k, v] of Object.entries(inp.computed)) add('rule', '', k, 'computed for this plot', v);
  const csv = '﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
