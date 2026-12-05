// three.js drawn as a MapLibre custom 3D layer (shares MapLibre's depth buffer with fill-extrusion).
// Geometry is in the LocalFrame (metres, x east, y north, z up) and mapped to mercator by `model`.
// MapLibre's mainMatrix mirrors handedness (mercator y points south); the y-flip in `model` cancels
// it, so the combined projection keeps counter-clockwise front faces and three.js can cull back
// faces and light in plain local axes (world space = local metres; the view matrix is identity).
import * as THREE from 'three';
import type { CustomLayerInterface, CustomRenderMethodInput, Map as MlMap } from 'maplibre-gl';
import type { LocalFrame, Vec2 } from '../geo/projection';
import type { MeshData, Polys } from '../engine/geometry';
import { skyHeightAt, type SiteResult } from '../engine/types';
import type { DesignResult } from '../engine/designs';
import type { Verdict } from '../engine/verdict';
import { fmt } from '../engine/limits';
import { buildMassing, hatch, PALETTE_A, PALETTE_B } from './massing';

export interface SceneVisibility {
  low: boolean;
  high: boolean;
  sky: boolean;
  designA: boolean;
  designB: boolean;
  labels: boolean;
}

export interface DesignView {
  d: DesignResult;
  v: Verdict;
}

export interface SiteInfo {
  roadLabel: string;
  wEstimated: boolean;
}

/** Scene colours, shared with the map legend. */
export const SCENE_COLORS = {
  low: '#14a394', lowEdge: '#0b6b61',
  high: '#8b5cf6', highEdge: '#5b21b6',
  sky: '#4f8fcf', skyEdge: '#2a6aa8',
  fail: '#d62839', failEdge: '#b3121f',
  accent: '#ff8a00',
  designEdge: '#2e3238',
} as const;

/** The two drawing slots: 'A' holds the low-rise side, 'B' the high-rise side (or the compare design). */
type Slot = 'A' | 'B';
export type RevealKey = 'low' | 'high' | 'sky' | 'designA' | 'designB';
type Group = keyof SceneVisibility;

interface DesignMats {
  arch: THREE.MeshLambertMaterial;
  edge: THREE.LineBasicMaterial;
  mull: THREE.LineBasicMaterial;
  ghost: THREE.MeshLambertMaterial;
  ghostEdge: THREE.LineBasicMaterial;
  hatch: THREE.LineBasicMaterial;
  halo: THREE.LineBasicMaterial;
}

function designMats(): DesignMats {
  return {
    arch: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    edge: new THREE.LineBasicMaterial({ color: SCENE_COLORS.designEdge, transparent: true, opacity: 0.55 }),
    mull: new THREE.LineBasicMaterial({ color: '#3d4a56', transparent: true, opacity: 0.35 }),
    // not permitted: translucent, red-multiplied (the material banding still reads), red wireframe on top
    ghost: new THREE.MeshLambertMaterial({ vertexColors: true, color: '#ff6b78', emissive: '#5a0010', transparent: true, opacity: 0.3, depthWrite: false }),
    ghostEdge: new THREE.LineBasicMaterial({ color: SCENE_COLORS.failEdge, transparent: true, opacity: 0.9 }),
    hatch: new THREE.LineBasicMaterial({ color: SCENE_COLORS.fail, transparent: true, opacity: 0.75 }),
    halo: new THREE.LineBasicMaterial({ color: SCENE_COLORS.accent }),
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * A verdict headline cut down for a label on the map: its first sentence, without a trailing rule citation;
 * still long → its first clause and "see the checklist". The full text stays in the panel.
 */
export function mapHeadline(headline: string, name: string): string {
  let s = headline.split(/(?<=\.)\s/)[0].replace(/\.$/, '').replace(/\s*\([^()]*\b[A-Z]\d[^()]*\)$/, '');
  if (name && s.startsWith(name + ' ')) s = s.slice(name.length + 1).replace(/^./, (c) => c.toUpperCase());
  if (s.length > 72) s = `${s.split(':')[0]}: see the checklist`;
  return s;
}

interface LabelSpec {
  key: string;
  pos: [number, number, number];
  html: string;
  cls: string;
  group: Group | null;
  /** higher wins when two labels overlap on screen (the loser is hidden) */
  priority: number;
}

/** HTML labels pinned to 3D points; positioned every frame from the layer's own projection. */
class Labels {
  readonly root: HTMLDivElement;
  /** labels of a group stay hidden while that group is being revealed (onboarding) */
  revealOf: (g: Group) => number = () => 1;
  private items = new Map<string, { el: HTMLDivElement; pos: THREE.Vector4; group: Group | null; html: string; cls: string; priority: number; w: number; h: number }>();
  private v = new THREE.Vector4();

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'scene-labels';
    container.appendChild(this.root);
  }

  setChannel(channel: string, specs: LabelSpec[]): void {
    const keep = new Set(specs.map((s) => `${channel}:${s.key}`));
    for (const [k, it] of this.items) {
      if (k.startsWith(channel + ':') && !keep.has(k)) { it.el.remove(); this.items.delete(k); }
    }
    for (const s of specs) {
      const k = `${channel}:${s.key}`;
      let it = this.items.get(k);
      if (!it) {
        const el = document.createElement('div');
        this.root.appendChild(el);
        it = { el, pos: new THREE.Vector4(), group: s.group, html: '', cls: '', priority: 0, w: 0, h: 0 };
        this.items.set(k, it);
      }
      it.pos.set(s.pos[0], s.pos[1], s.pos[2], 1);
      it.group = s.group;
      it.priority = s.priority;
      if (it.html !== s.html) { it.el.innerHTML = s.html; it.html = s.html; it.w = 0; }
      if (it.cls !== s.cls) { it.el.className = `scene-label ${s.cls}`; it.cls = s.cls; it.w = 0; }
    }
  }

  /** map controls and overlays (gallery button, zoom buttons, legend) that labels keep clear of; re-read every 30 frames */
  private obstacles: { x0: number; y0: number; x1: number; y1: number }[] = [];
  private obstacleAge = 0;

  private readObstacles(): void {
    // the gallery button is the app's, not the map's: look in the whole document (each of these exists once)
    const r0 = this.root.getBoundingClientRect();
    this.obstacles = [...this.root.ownerDocument.querySelectorAll('.gallery-fab, .maplibregl-ctrl-top-right .maplibregl-ctrl, .map-legend')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ x0: r.left - r0.left - 3, y0: r.top - r0.top - 3, x1: r.right - r0.left + 3, y1: r.bottom - r0.top + 3 }));
  }

  place(proj: THREE.Matrix4, w: number, h: number, vis: SceneVisibility): void {
    if (this.obstacleAge-- <= 0) { this.obstacleAge = 30; this.readObstacles(); }
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [...this.obstacles];
    const list = [...this.items.values()].sort((a, b) => b.priority - a.priority);
    // with designs on the plot, the envelope and sky plane labels keep only their title line (CSS), so the plot stays visible
    const compact = vis.designA || vis.designB;
    if (this.root.classList.contains('compact') !== compact) {
      this.root.classList.toggle('compact', compact);
      for (const it of list) it.w = 0;
    }
    for (const it of list) {
      const shown = vis.labels && (it.group === null || (vis[it.group] && this.revealOf(it.group) > 0.98));
      if (!shown) { it.el.style.display = 'none'; continue; }
      this.v.copy(it.pos).applyMatrix4(proj);
      if (this.v.w <= 0) { it.el.style.display = 'none'; continue; }
      const x = ((this.v.x / this.v.w + 1) / 2) * w;
      const y = ((1 - this.v.y / this.v.w) / 2) * h;
      if (x < -200 || x > w + 200 || y < -100 || y > h + 200) { it.el.style.display = 'none'; continue; }
      it.el.style.display = '';
      if (!it.w) { it.w = it.el.offsetWidth; it.h = it.el.offsetHeight; }
      // box as laid out by the CSS anchor (centred above the point; the frontage label sits below it),
      // then slid inside the map so a label near the edge is not cut off
      const below = it.cls.includes('frontage');
      const M = 4;
      const cx = it.w + 2 * M >= w ? w / 2 : Math.min(Math.max(x, it.w / 2 + M), w - it.w / 2 - M);
      const base = { x0: cx - it.w / 2, x1: cx + it.w / 2, y0: below ? y + 6 : y - 6 - it.h, y1: below ? y + 6 + it.h : y - 6 };
      const inside = (o: number) => base.y0 + o >= M && base.y1 + o <= h - M;
      // on a collision with a higher-priority label, try nudging up/down before giving up; stay inside the map;
      let dy: number | null = null;
      const clampY = base.y0 < M ? M - base.y0 : base.y1 > h - M ? h - M - base.y1 : 0;
      // upwards first: below a label is usually the plot itself
      for (const off of [0, -(it.h + 4), -2 * (it.h + 4), it.h + 4, 2 * (it.h + 4)].map((o) => o + clampY)) {
        if (!inside(off) && it.h + 2 * M < h) continue;
        if (!placed.some((q) => base.x0 < q.x1 && base.x1 > q.x0 && base.y0 + off < q.y1 && base.y1 + off > q.y0)) { dy = off; break; }
      }
      if (dy === null) { it.el.style.display = 'none'; continue; }
      placed.push({ ...base, y0: base.y0 + dy, y1: base.y1 + dy });
      it.el.style.transform = `translate(${cx.toFixed(1)}px, ${(y + dy).toFixed(1)}px)`;
    }
  }

  dispose(): void {
    this.root.remove();
    this.items.clear();
  }
}

export class ThreeLayer implements CustomLayerInterface {
  id = 'envelope-3d';
  type = 'custom' as const;
  renderingMode = '3d' as const;

  private map: MlMap | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private root = new THREE.Group();
  private camera = new THREE.Camera();
  private model: THREE.Matrix4;
  private groups: Record<'low' | 'high' | 'sky' | 'designA' | 'designB', THREE.Group>;
  private labels: Labels | null = null;
  private vis: SceneVisibility = { low: true, high: true, sky: true, designA: true, designB: true, labels: true };
  private site: SiteResult | null = null;
  private info: SiteInfo = { roadLabel: '', wEstimated: true };
  private views: Partial<Record<Slot, DesignView | null>> = {};
  /** selected design id (any library id), matched against the slots' designs */
  private selected: string | null = null;
  private raycaster = new THREE.Raycaster();
  private mats = {
    low: new THREE.MeshLambertMaterial({ color: SCENE_COLORS.low, transparent: true, opacity: 0.13, depthWrite: false }),
    high: new THREE.MeshLambertMaterial({ color: SCENE_COLORS.high, transparent: true, opacity: 0.1, depthWrite: false }),
    sky: new THREE.MeshBasicMaterial({ color: SCENE_COLORS.sky, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }),
    lowEdge: new THREE.LineBasicMaterial({ color: SCENE_COLORS.lowEdge, transparent: true, opacity: 0.9 }),
    highEdge: new THREE.LineBasicMaterial({ color: SCENE_COLORS.highEdge, transparent: true, opacity: 0.85 }),
    skyEdge: new THREE.LineBasicMaterial({ color: SCENE_COLORS.skyEdge, transparent: true, opacity: 0.8 }),
    skyContour: new THREE.LineBasicMaterial({ color: SCENE_COLORS.skyEdge, transparent: true, opacity: 0.25 }),
  };
  private dmats: Record<Slot, DesignMats> = { A: designMats(), B: designMats() };
  /** Onboarding reveal, 0..1 per group: groups grow upwards (sky plane sweeps in from the road) by clipping. */
  private reveal: Record<RevealKey, number> = { low: 1, high: 1, sky: 1, designA: 1, designB: 1 };
  private planes: Record<RevealKey, THREE.Plane> = {
    low: new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6), high: new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6),
    sky: new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6),
    designA: new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6), designB: new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6),
  };

  constructor(frame: LocalFrame) {
    // local metres → mercator: translate to origin, scale by metres→mercator (y flipped: north = −y mercator)
    this.model = new THREE.Matrix4().makeTranslation(frame.ox, frame.oy, 0).multiply(new THREE.Matrix4().makeScale(frame.s, -frame.s, frame.s));
    this.scene.add(this.root);
    this.groups = { low: new THREE.Group(), high: new THREE.Group(), sky: new THREE.Group(), designA: new THREE.Group(), designB: new THREE.Group() };
    for (const g of Object.values(this.groups)) this.root.add(g);
    this.groups.high.renderOrder = 2;
    this.groups.low.renderOrder = 3;
    this.groups.sky.renderOrder = 4;
    // soft daylight: sky/ground hemisphere + a high Bangkok sun (mid-morning, ESE, ~55° up), in local axes
    const hemi = new THREE.HemisphereLight('#eef4ff', '#b8ab98', 1.9);
    hemi.position.set(0, 0, 1); // three.js defaults to +y up; here z is up
    this.root.add(hemi);
    const sun = new THREE.DirectionalLight('#fff4e2', 2.1);
    const az = (115 * Math.PI) / 180, el = (55 * Math.PI) / 180;
    sun.position.set(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el));
    this.root.add(sun);
    this.root.add(new THREE.AmbientLight('#ffffff', 0.25));
    // one clipping plane per group, shared by that group's materials (world space = local metres here)
    const clip = (ms: THREE.Material[], k: RevealKey) => { for (const m of ms) m.clippingPlanes = [this.planes[k]]; };
    clip([this.mats.low, this.mats.lowEdge], 'low');
    clip([this.mats.high, this.mats.highEdge], 'high');
    clip([this.mats.sky, this.mats.skyEdge, this.mats.skyContour], 'sky');
    clip(Object.values(this.dmats.A), 'designA');
    clip(Object.values(this.dmats.B), 'designB');
  }

  /** Onboarding: set how much of each group is shown (1 = all, the normal state). Cheap: moves planes only. */
  setReveal(r: Partial<Record<RevealKey, number>>): void {
    Object.assign(this.reveal, r);
    this.updatePlanes();
    this.map?.triggerRepaint();
  }
  getReveal(): Record<RevealKey, number> { return { ...this.reveal }; }

  private updatePlanes(): void {
    const site = this.site;
    const up = (k: RevealKey, top: number) => {
      const r = Math.min(1, Math.max(0, this.reveal[k]));
      const pl = this.planes[k];
      pl.normal.set(0, 0, -1);
      pl.constant = r >= 0.999 ? 1e6 : -0.5 + r * (top + 1);
    };
    up('low', site?.low.topHeight ?? 23);
    up('high', site?.high.topHeight ?? 100);
    const dTop = (id: Slot) => { const d = this.views[id]?.d; return d && d.floors.length ? d.topHeight + 6 : 1.5; };
    up('designA', dTop('A'));
    up('designB', dTop('B'));
    // sky plane: sweep from the far road edge into the plot along u (keep u·(p − a) ≤ −W + r·span)
    const r = Math.min(1, Math.max(0, this.reveal.sky));
    const pl = this.planes.sky;
    if (!site || r >= 0.999) { pl.normal.set(0, 0, -1); pl.constant = 1e6; return; }
    const { a, u, W, dMax } = site.sky;
    const span = W + dMax + 10;
    pl.normal.set(-u[0], -u[1], 0);
    pl.constant = u[0] * a[0] + u[1] * a[1] - W + r * span - 0.5;
  }

  onAdd(map: MlMap, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl as WebGL2RenderingContext, antialias: true });
    this.renderer.autoClear = false;
    this.renderer.localClippingEnabled = true;
    // Shader checks query the GPU synchronously; keep them for development only.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.warmUpShaders();
    this.labels = new Labels(map.getContainer());
    this.labels.revealOf = (g) => (g in this.reveal ? this.reveal[g as RevealKey] : 1);
    this.rebuildSiteLabels();
    this.rebuildDesigns();
  }

  /**
   * Compile every material's shader program in the background as soon as the layer exists. Otherwise the
   * first frame that shows an envelope, a design or a failing (ghost) design blocks the main thread while
   * the GPU compiles (profiled 2026-12-05: 0.3–1 s stalls when the tour and the first designs appeared).
   * compile() keys programs on the real materials, lights and clipping planes, so stand-in objects that
   * share those materials produce exactly the programs the scene uses later. Not awaited: rendering goes on,
   * and a program that isn't ready yet is simply waited for as before.
   */
  private warmUpShaders(): void {
    const r = this.renderer;
    if (!r) return;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    tri.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
    const warm = new THREE.Group();
    const all: THREE.Material[] = [this.mats, this.dmats.A, this.dmats.B].flatMap((o) => Object.values(o) as THREE.Material[]);
    for (const m of all) warm.add((m as THREE.LineBasicMaterial).isLineBasicMaterial ? new THREE.LineSegments(tri, m) : new THREE.Mesh(tri, m));
    this.root.add(warm);
    try {
      // compile() runs synchronously inside compileAsync and collects the materials; the objects can go at once
      r.compileAsync(this.scene, this.camera).catch(() => {});
    } catch (e) {
      console.warn('shader warm-up skipped', e);
    } finally {
      this.root.remove(warm);
      tri.dispose();
    }
  }

  onRemove(): void {
    for (const g of Object.values(this.groups)) clearGroup(g);
    for (const m of Object.values(this.mats)) m.dispose();
    for (const dm of Object.values(this.dmats)) for (const m of Object.values(dm)) m.dispose();
    this.labels?.dispose();
    this.labels = null;
    this.renderer?.dispose();
    this.renderer = null;
  }

  render(_gl: WebGLRenderingContext | WebGL2RenderingContext, args: CustomRenderMethodInput): void {
    if (!this.renderer || !this.map) return;
    const m = new THREE.Matrix4().fromArray(args.defaultProjectionData.mainMatrix as unknown as number[]);
    this.camera.projectionMatrix = m.multiply(this.model);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    const c = this.map.getCanvas();
    this.labels?.place(this.camera.projectionMatrix, c.clientWidth, c.clientHeight, this.vis);
  }

  setVisibility(v: SceneVisibility): void {
    this.vis = v;
    for (const k of ['low', 'high', 'sky', 'designA', 'designB'] as const) this.groups[k].visible = v[k];
    this.map?.triggerRepaint();
  }

  /** Rebuild envelope + sky plane geometry (call only when the site result changes). */
  setSite(site: SiteResult | null, info: SiteInfo): void {
    this.site = site;
    this.info = info;
    clearGroup(this.groups.low);
    clearGroup(this.groups.high);
    clearGroup(this.groups.sky);
    if (site) {
      addSolid(this.groups.low, site.low.mesh, this.mats.low, this.mats.lowEdge);
      if (site.high.allowed) addSolid(this.groups.high, site.high.mesh, this.mats.high, this.mats.highEdge);
      this.buildSky(site);
    }
    this.rebuildSiteLabels();
    this.updatePlanes();
    this.map?.triggerRepaint();
  }

  setDesigns(a: DesignView | null, b: DesignView | null): void {
    this.views = { A: a, B: b };
    this.rebuildDesigns();
    this.updatePlanes();
    this.map?.triggerRepaint();
  }

  private isSel(slot: Slot): boolean {
    return this.selected !== null && this.views[slot]?.d.id === this.selected;
  }

  setSelected(id: string | null): void {
    this.selected = id;
    this.applySelection();
    this.rebuildDesignLabels();
    this.map?.triggerRepaint();
  }

  /** Which design (if any) is under a screen point (CSS px relative to the map canvas). */
  pick(px: number, py: number): string | null {
    if (!this.map) return null;
    const c = this.map.getCanvas();
    const x = (px / c.clientWidth) * 2 - 1, y = 1 - (py / c.clientHeight) * 2;
    const inv = this.camera.projectionMatrixInverse;
    const near = new THREE.Vector3(x, y, -1).applyMatrix4(inv);
    const far = new THREE.Vector3(x, y, 0.5).applyMatrix4(inv);
    if (![near.x, near.y, near.z, far.x, far.y, far.z].every(Number.isFinite)) return null;
    this.scene.updateMatrixWorld();
    this.raycaster.set(near, far.sub(near).normalize());
    const targets: THREE.Object3D[] = [];
    for (const [id, g] of [['A', this.groups.designA], ['B', this.groups.designB]] as const) {
      if (!g.visible) continue;
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.userData.design === id) targets.push(o); });
    }
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    const slot = hit?.object.userData.design as Slot | undefined;
    return slot ? this.views[slot]?.d.id ?? null : null;
  }

  // ---------------------------------------------------------------- designs
  private rebuildDesigns(): void {
    for (const id of ['A', 'B'] as const) {
      const g = id === 'A' ? this.groups.designA : this.groups.designB;
      clearGroup(g);
      const view = this.views[id];
      const site = this.site;
      if (!view || !site) continue;
      const { d, v } = view;
      const mats = this.dmats[id];
      const massing = buildMassing(d, site.sky, id === 'A' ? PALETTE_A : PALETTE_B);
      const failing = v.status === 'fail';
      if (massing) {
        const geom = new THREE.BufferGeometry();
        geom.setAttribute('position', new THREE.BufferAttribute(massing.positions, 3));
        geom.setAttribute('normal', new THREE.BufferAttribute(massing.normals, 3));
        geom.setAttribute('color', new THREE.BufferAttribute(massing.colors, 3));
        const mesh = new THREE.Mesh(geom, failing ? mats.ghost : mats.arch);
        mesh.userData.design = id;
        mesh.renderOrder = failing ? 1 : 0;
        g.add(mesh);
        g.add(lines(massing.edges, failing ? mats.ghostEdge : mats.edge, 1));
        if (!failing) g.add(lines(massing.mullions, mats.mull, 1));
        const halo = lines(ringSegments(massing.footprint, 0.25), mats.halo, 5);
        halo.userData.halo = true;
        g.add(halo);
        if (failing) g.add(lines(hatch(massing.footprint, 0.2, 1.6), mats.hatch, 1));
      } else {
        // not generated (e.g. H1 closes the HIGH regime): hatched red ghost of where it would stand
        const base = site.high.designBase.length ? site.high.designBase : [site.ring];
        g.add(lines(hatch(base, 0.2, 2.0), mats.hatch, 1));
        g.add(lines(ringSegments(base, 0.2), mats.ghostEdge, 1));
        const halo = lines(ringSegments(base, 0.3), mats.halo, 5);
        halo.userData.halo = true;
        g.add(halo);
      }
    }
    this.applySelection();
    this.rebuildDesignLabels();
  }

  private applySelection(): void {
    for (const id of ['A', 'B'] as const) {
      const sel = this.isSel(id);
      // the other design fades back while one is selected (A and B overlap on the same plot)
      const faded = this.selected !== null && !sel;
      const m = this.dmats[id];
      m.arch.emissive.set(sel ? '#2a1a00' : '#000000');
      if (m.arch.transparent !== faded) { m.arch.transparent = faded; m.arch.depthWrite = !faded; m.arch.needsUpdate = true; }
      m.arch.opacity = faded ? 0.22 : 1;
      m.edge.color.set(sel ? SCENE_COLORS.accent : SCENE_COLORS.designEdge);
      m.edge.opacity = sel ? 1 : faded ? 0.15 : 0.55;
      m.mull.opacity = faded ? 0.08 : 0.35;
      m.ghost.opacity = sel ? 0.45 : faded ? 0.06 : 0.3;
      m.ghostEdge.opacity = sel ? 1 : faded ? 0.25 : 0.8;
      m.hatch.opacity = sel ? 1 : faded ? 0.25 : 0.7;
      const g = id === 'A' ? this.groups.designA : this.groups.designB;
      g.traverse((o) => { if (o.userData.halo) o.visible = sel; });
    }
  }

  private rebuildDesignLabels(): void {
    if (!this.labels) return;
    const specs: LabelSpec[] = [];
    const site = this.site;
    for (const id of ['A', 'B'] as const) {
      const view = this.views[id];
      if (!view || !site) continue;
      const { d, v } = view;
      const sel = this.isSel(id) ? ' selected' : '';
      const group: Group = id === 'A' ? 'designA' : 'designB';
      if (!d.floors.length) {
        // at the rear of the plot, on the ground, so it does not cover design A
        const s = site.sky;
        const c: Vec2 = [s.a[0] + s.t[0] * (site.frontageLength / 2) + s.u[0] * s.dMax, s.a[1] + s.t[1] * (site.frontageLength / 2) + s.u[1] * s.dMax];
        specs.push({ key: id, pos: [c[0], c[1], 1], group, cls: `fail wide${sel}`, html: `<b>${esc(d.name)}</b><br>${esc(mapHeadline(v.headline, d.name))}`, priority: sel ? 100 : 90 });
        continue;
      }
      const top = d.floors[d.floors.length - 1];
      const c = centroidOf(top.polys);
      const storeys = d.stats.podiumFloors ? `${d.stats.podiumFloors} + ${d.stats.towerFloors} storeys` : `${d.floors.length} storeys`;
      const facts = `${storeys} · ${d.slabHeight.toFixed(1)} m · FAR ${d.stats.far.toFixed(1)}`;
      const cls = v.status === 'fail' ? 'fail' : v.status === 'conditional' ? 'cond' : 'pass';
      const head = v.status === 'pass' ? `<b>${esc(d.name)}</b>` : `<b>${esc(d.name)}</b><br>${esc(mapHeadline(v.headline, d.name))}`;
      specs.push({ key: id, pos: [c[0], c[1], d.topHeight + 3], group, cls: `${cls}${sel}`, html: `${head}<br><span>${esc(facts)}</span>`, priority: (sel ? 100 : 80) + (v.status === 'fail' ? 5 : 0) });
    }
    this.labels.setChannel('designs', specs);
  }

  // ---------------------------------------------------------------- envelopes, sky plane
  private rebuildSiteLabels(): void {
    if (!this.labels) return;
    const site = this.site;
    if (!site) { this.labels.setChannel('site', []); return; }
    const s = site.sky;
    const specs: LabelSpec[] = [];
    const at = (t: number, d: number): Vec2 => [s.a[0] + s.t[0] * t + s.u[0] * d, s.a[1] + s.t[1] * t + s.u[1] * d];
    const dOf = (p: Vec2) => (p[0] - s.a[0]) * s.u[0] + (p[1] - s.a[1]) * s.u[1];
    const est = this.info.wEstimated ? 'estimated' : 'user value';
    const fm = at(site.frontageLength / 2, -site.W / 2);
    specs.push({ key: 'frontage', priority: 70, group: null, cls: 'frontage', pos: [fm[0], fm[1], 0.5], html: `<b>Frontage</b> · ${esc(this.info.roadLabel)}<br><span>W ${site.W.toFixed(1)} m (${est})</span>` });
    const rear = (polys: Polys): Vec2 | null => {
      let best: Vec2 | null = null;
      for (const r of polys) for (const p of r) if (!best || dOf(p) > dOf(best) + 1e-6) best = p;
      return best;
    };
    const lowRear = rear(site.low.designBase);
    if (lowRear && site.low.mesh) {
      const z = Math.min(site.low.topHeight, skyHeightAt(s, dOf(lowRear)));
      specs.push({ key: 'low', priority: 50, group: 'low', cls: 'low', pos: [lowRear[0], lowRear[1], z], html: `<b>LOW envelope</b> · slab &lt; 23 m<br><span>top ${site.low.topHeight.toFixed(1)} m · ${fmt(site.low.bands[0].area)} m² footprint</span>` });
    }
    const highRear = rear(site.high.designBase);
    if (highRear && site.high.allowed && site.high.mesh) {
      const z = Math.min(site.high.topHeight, skyHeightAt(s, dOf(highRear)));
      specs.push({ key: 'high', priority: 50, group: 'high', cls: 'high', pos: [highRear[0], highRear[1], z], html: `<b>HIGH envelope</b> · 6 m from every boundary<br><span>up to ${site.high.topHeight.toFixed(1)} m at the rear</span>` });
    }
    const sp = at(s.tMin - 4, 0);
    specs.push({ key: 'sky', priority: 40, group: 'sky', cls: 'sky', pos: [sp[0], sp[1], skyHeightAt(s, 0)], html: `<b>Sky plane 2:1</b> from far road edge<br><span>H ≤ ${skyHeightAt(s, 0).toFixed(1)} m at the frontage · ${skyHeightAt(s, s.dMax).toFixed(1)} m at the rear</span>` });
    this.labels.setChannel('site', specs);
  }

  private buildSky(site: SiteResult): void {
    const s = site.sky;
    const t0 = s.tMin - 10, t1 = s.tMax + 10;
    const d0 = -s.W, d1 = s.dMax + 8;
    const P = (t: number, d: number): [number, number, number] => [
      s.a[0] + s.t[0] * t + s.u[0] * d,
      s.a[1] + s.t[1] * t + s.u[1] * d,
      Math.max(0, s.k * (s.W + d)),
    ];
    const v = [P(t0, d0), P(t1, d0), P(t1, d1), P(t0, d1)];
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
    geom.setIndex([0, 1, 2, 0, 2, 3]);
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(geom, this.mats.sky);
    mesh.renderOrder = 4;
    this.groups.sky.add(mesh);
    this.groups.sky.add(lines(new Float32Array([...v[0], ...v[1], ...v[1], ...v[2], ...v[2], ...v[3], ...v[3], ...v[0]]), this.mats.skyEdge, 4));
    // height contours every 10 m make the 2:1 slope readable
    const c: number[] = [];
    for (let z = 10; z < s.k * (s.W + d1); z += 10) {
      const d = z / s.k - s.W;
      if (d <= d0 || d >= d1) continue;
      c.push(...P(t0, d), ...P(t1, d));
    }
    if (c.length) this.groups.sky.add(lines(new Float32Array(c), this.mats.skyContour, 4));
  }
}

function lines(pts: Float32Array, mat: THREE.LineBasicMaterial, order: number): THREE.LineSegments {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(geom, mat);
  l.renderOrder = order;
  return l;
}

function ringSegments(polys: Polys, z: number): Float32Array {
  const out: number[] = [];
  for (const r of polys) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    out.push(p[0], p[1], z, q[0], q[1], z);
  }
  return new Float32Array(out);
}

function centroidOf(polys: Polys): Vec2 {
  let ax = 0, ay = 0, A = 0;
  for (const r of polys) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    const c = p[0] * q[1] - q[0] * p[1];
    A += c; ax += (p[0] + q[0]) * c; ay += (p[1] + q[1]) * c;
  }
  if (Math.abs(A) < 1e-9) return polys[0]?.[0] ?? [0, 0];
  return [ax / (3 * A), ay / (3 * A)];
}

function addSolid(g: THREE.Group, mesh: MeshData | null, mat: THREE.Material, edgeMat: THREE.LineBasicMaterial, thresholdDeg = 20): void {
  if (!mesh) return;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  geom.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geom.computeVertexNormals();
  const m = new THREE.Mesh(geom, mat);
  m.renderOrder = g.renderOrder;
  g.add(m);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom, thresholdDeg), edgeMat);
  edges.renderOrder = g.renderOrder;
  g.add(edges);
}

/** Remove children and dispose their geometries (materials are shared and owned by the layer). */
function clearGroup(g: THREE.Group): void {
  for (const c of [...g.children]) {
    g.remove(c);
    (c as THREE.Mesh).geometry?.dispose();
  }
}
