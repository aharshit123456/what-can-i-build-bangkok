import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre finds its worker with `new URL('./maplibre-gl-worker.mjs', import.meta.url)`.
// Vite's dependency pre-bundling moves maplibre-gl.mjs to node_modules/.vite/deps, where that
// sibling file doesn't exist, so the worker fails to load and the map stays black. The worker is a
// self-contained ES module, so let Vite emit it as an asset and point MapLibre at it explicitly.
// This works in both dev and build.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
maplibregl.setWorkerUrl(maplibreWorkerUrl);
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode, ValidateNotSelfIntersecting } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { FeatureCollection, Feature } from 'geojson';
import type { LngLat, LocalFrame, Vec2 } from '../geo/projection';
import { openRing, pointInRing } from '../geo/polygon';
import type { SiteResult } from '../engine/types';
import { RULE_COLORS } from '../rules/y10';
import { ThreeLayer, SCENE_COLORS, type DesignView, type SceneVisibility } from './ThreeLayer';
import { PALETTE_A, PALETTE_B } from './massing';
import type { RoadFeature, ZoneFeature } from '../data/site';
import type { MapApi } from '../onboarding/controls';
import { hasWebGL } from './webgl';

export const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

export type CameraPreset = 'top' | 'iso' | 'street' | 'fit';
/** Any library design id: 'A', 'B', a preset id, or a user design id. */
export type DesignId = string;

interface Props {
  frame: LocalFrame;
  center: LngLat;
  initialPlot: LngLat[];
  /** bump `token` to replace the drawn plot with `ring` (reset, import) */
  /** fit: false = put the ring back without moving the camera (undo/redo) */
  load: { ring: LngLat[]; token: number; fit?: boolean };
  drawToken: number;
  /** bump to re-frame the camera on the current plot ("Zoom to plot" button) */
  fitToken: number;
  /** the current plot ring (lng/lat), used to frame the camera */
  plot: LngLat[];
  onPlotChange: (ring: LngLat[], how?: 'edit' | 'drawn' | 'placed') => void;
  /** a corner drag (or other select-mode edit) ended: the next change is a new undo step */
  onPlotGestureEnd?: () => void;
  onPlotGestureStart?: () => void;
  onEdgeClick: (edge: number) => void;
  onDrawState: (s: string) => void;
  buildings: FeatureCollection | null;
  hiddenBuildingIds: string[];
  site: SiteResult | null;
  designA: DesignView | null;
  designB: DesignView | null;
  selected: DesignId | null;
  onSelectDesign: (id: DesignId) => void;
  governingRoad: RoadFeature | null;
  roadLabel: string;
  wEstimated: boolean;
  visibility: SceneVisibility;
  planView: boolean;
  /** turntable: spin the camera 360° around the plot until the user grabs the map */
  orbit: boolean;
  onOrbitStop: () => void;
  /** bump `token` to fly to a camera preset */
  camera: { preset: CameraPreset; token: number };
  /** filled with an imperative handle once the map is ready (onboarding tour, tests) */
  apiRef?: MutableRefObject<MapApi | null>;
  /** guided editor: while set, the drawing tool edits this band outline instead of the plot (the plot stays locked) */
  bandEdit?: { ring: LngLat[]; token: number } | null;
  onBandChange?: (ring: LngLat[]) => void;
  /** the editor is open: the plot can't be edited (terra-draw static) unless a band outline is being edited */
  plotLocked?: boolean;
  /** rotate mode (R in the editor): the overlay to draw (pivot, guide line, arc, turning outlines) and the angle label */
  rotate?: { overlay: FeatureCollection; label: string; labelAt: LngLat } | null;
  onRotatePointer?: (p: LngLat, shift: boolean) => void;
  /** confirm (left click) or cancel (right click) */
  onRotateEnd?: (confirm: boolean) => void;
  /** WebGL tested by the caller (App tests once and also uses it for the onboarding); tested here if left out */
  webgl?: boolean;
  /** zoning polygons; the "zone areas" layers draw the ones of `areasZone` (undo-bin-rotate spec §10.5) */
  zoning?: ZoneFeature[];
  areasZone?: string;
  showZoneAreas?: boolean;
}

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
/**
 * The plot, its edges and the ground lines change on every edit. MapLibre cuts a GeoJSON source into tiles in a
 * worker and re-cuts every visible tile on each setData; with the default maxzoom (18) that was ~16 tiles per call.
 * Tiles up to z17 are over-zoomed beyond it: about 3.6 cm per tile unit at this latitude (under a pixel up to
 * z22), and with no simplification (tolerance 0) the outline keeps every vertex. A small buffer keeps line joins
 * whole at tile edges (the widest line is 12 px).
 */
const EDIT_SOURCE = { maxzoom: 17, tolerance: 0, buffer: 16 } as const;
const DEFAULT_FOV = 36.87; // MapLibre's default vertical field of view
const STREET_FOV = 68;
const STREET_EYE = 1.7; // m above the road

/** Existing OSM buildings: neutral greys; height confidence by treatment (darker + solid = surer). */
const BUILDING_LAYERS = [
  { id: 'osm-bld-height', src: 'height', color: '#858c96', opacity: 0.97, label: 'height tag (known)' },
  { id: 'osm-bld-levels', src: 'levels', color: '#a9afb7', opacity: 0.82, label: 'from building:levels × 3.3 m' },
  { id: 'osm-bld-default', src: 'default', color: '#d2d5d9', opacity: 0.5, label: 'estimated by type' },
] as const;

const FRONTAGE_COLOR = '#e11d48';
const ACCENT = '#ff8a00';
const ZONE_AREA_LAYERS = ['zone-areas-fill', 'zone-areas-line'] as const;

export function MapView(p: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  const bandModeRef = useRef(false);
  const rotatingRef = useRef(false);
  const rotLabel = useRef<maplibregl.Marker | null>(null);
  const layerRef = useRef<ThreeLayer | null>(null);
  const readyRef = useRef(false);
  /** last data sent to each overlay source (and the hidden-buildings filter): unchanged data is not sent again */
  const sent = useRef(new Map<string, string>());
  const groundFrame = useRef(0);
  const cb = useRef(p);
  cb.current = p;
  // no WebGL: no map at all, a message in its place; the panel works from the plot alone (spec §10.4)
  const [webgl, setWebgl] = useState(() => p.webgl ?? hasWebGL());
  // the graphics context was lost during use (driver reset, GPU memory pressure): the 3D view has stopped
  const [lost, setLost] = useState(false);

  // ---- map + draw setup (once)
  useEffect(() => {
    if (!el.current || !webgl) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el.current,
        style: STYLE_URL,
        center: p.center,
        zoom: 17.2,
        pitch: 60,
        bearing: -20,
        // the street-level preset uses 87°
        maxPitch: 89,
        maxZoom: 24,
        canvasContextAttributes: { antialias: true },
      });
    } catch (e) {
      // the test passed but MapLibre still couldn't get a context: same message as no WebGL
      console.warn('map not created:', e);
      setWebgl(false);
      return;
    }
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    // small maps: MapLibre's compact attribution starts open and wraps over the map; fold it to its (i) button
    map.once('idle', () => { if (map.getCanvasContainer().offsetWidth <= 640) map.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'); });
    const canvas = map.getCanvas();
    const onLost = () => setLost(true);
    canvas.addEventListener('webglcontextlost', onLost);

    map.on('load', () => {
      // hide the basemap's own building extrusions (we draw OSM buildings with our height chain)
      for (const l of map.getStyle().layers ?? []) {
        if (l.type === 'fill-extrusion' || (('source-layer' in l) && (l as { 'source-layer'?: string })['source-layer'] === 'building')) {
          map.setLayoutProperty(l.id, 'visibility', 'none');
        }
      }
      // where the supported zone is (spec §10.5): a faint fill and a dashed accent outline, under everything else.
      // No zone labels: the basemap's fonts may lack Thai glyphs.
      map.addSource('zoning', { type: 'geojson', data: EMPTY });
      const inZone: maplibregl.FilterSpecification = ['==', ['get', 'zone'], cb.current.areasZone ?? ''];
      map.addLayer({ id: 'zone-areas-fill', type: 'fill', source: 'zoning', filter: inZone, layout: { visibility: 'none' }, paint: { 'fill-color': ACCENT, 'fill-opacity': 0.08 } });
      map.addLayer({ id: 'zone-areas-line', type: 'line', source: 'zoning', filter: inZone, layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': ACCENT, 'line-width': 2, 'line-dasharray': [3, 2] } });
      map.addSource('osm-buildings', { type: 'geojson', data: EMPTY, attribution: '© OpenStreetMap contributors' });
      // fill-extrusion opacity is per layer, so one layer per height source
      for (const b of BUILDING_LAYERS) {
        map.addLayer({
          id: b.id,
          type: 'fill-extrusion',
          source: 'osm-buildings',
          filter: ['==', ['get', 'hsrc'], b.src],
          paint: {
            'fill-extrusion-color': b.color,
            'fill-extrusion-height': ['get', 'h'],
            'fill-extrusion-opacity': b.opacity,
            'fill-extrusion-vertical-gradient': true,
          },
        });
      }
      map.addSource('ground', { type: 'geojson', data: EMPTY, ...EDIT_SOURCE });
      map.addSource('gov-road', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'gov-road', type: 'line', source: 'gov-road', paint: { 'line-color': FRONTAGE_COLOR, 'line-width': 5, 'line-opacity': 0.28 } });
      map.addLayer({ id: 'ground-fill', type: 'fill', source: 'ground', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['get', 'opacity'] } });
      map.addLayer({
        id: 'ground-line', type: 'line', source: 'ground', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['!=', ['get', 'dash'], true]],
        paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'] },
      });
      map.addLayer({
        id: 'ground-dash', type: 'line', source: 'ground', filter: ['all', ['==', ['geometry-type'], 'LineString'], ['==', ['get', 'dash'], true]],
        paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-dasharray': [3, 2] },
      });
      // the plot: subtle fill, cased outline, and a heavier frontage edge
      map.addSource('plot', { type: 'geojson', data: EMPTY, ...EDIT_SOURCE });
      map.addLayer({ id: 'plot-fill', type: 'fill', source: 'plot', filter: ['==', ['get', 'kind'], 'fill'], paint: { 'fill-color': '#ffcf56', 'fill-opacity': 0.2 } });
      map.addLayer({ id: 'plot-casing', type: 'line', source: 'plot', filter: ['==', ['get', 'kind'], 'edge'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.95 } });
      map.addLayer({ id: 'plot-line', type: 'line', source: 'plot', filter: ['==', ['get', 'kind'], 'edge'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#15181c', 'line-width': 3 } });
      map.addLayer({ id: 'frontage-casing', type: 'line', source: 'plot', filter: ['==', ['get', 'kind'], 'frontage'], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 12 } });
      map.addLayer({ id: 'frontage-line', type: 'line', source: 'plot', filter: ['==', ['get', 'kind'], 'frontage'], layout: { 'line-cap': 'round' }, paint: { 'line-color': FRONTAGE_COLOR, 'line-width': 7 } });
      // onboarding: an accent line that traces the plot outline
      map.addSource('onb-trace', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'onb-trace-glow', type: 'line', source: 'onb-trace', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ff8a00', 'line-width': 14, 'line-opacity': 0.25, 'line-blur': 4 } });
      map.addLayer({ id: 'onb-trace', type: 'line', source: 'onb-trace', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ff8a00', 'line-width': 5 } });
      map.addSource('rotate-ov', { type: 'geojson', data: EMPTY });
      map.addLayer({ id: 'rotate-ov-shape', type: 'line', source: 'rotate-ov', filter: ['==', ['get', 'kind'], 'outline'], layout: { 'line-join': 'round' }, paint: { 'line-color': '#ff8a00', 'line-width': 3 } });
      map.addLayer({ id: 'rotate-ov-guide', type: 'line', source: 'rotate-ov', filter: ['==', ['get', 'kind'], 'guide'], paint: { 'line-color': '#1f2933', 'line-width': 1.5, 'line-dasharray': [2, 2] } });
      map.addLayer({ id: 'rotate-ov-arc', type: 'line', source: 'rotate-ov', filter: ['==', ['get', 'kind'], 'arc'], paint: { 'line-color': '#ff8a00', 'line-width': 2.5 } });
      map.addLayer({ id: 'rotate-ov-pivot', type: 'circle', source: 'rotate-ov', filter: ['==', ['geometry-type'], 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#ff8a00', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } });
      map.addSource('plot-edges', { type: 'geojson', data: EMPTY, ...EDIT_SOURCE });
      map.addLayer({ id: 'plot-edges-hit', type: 'line', source: 'plot-edges', paint: { 'line-color': '#000', 'line-width': 16, 'line-opacity': 0.01 } });
      map.on('click', 'plot-edges-hit', (e) => {
        if (!e.originalEvent.altKey || rotatingRef.current) return; // alt/option-click an edge to make it the frontage
        const f = e.features?.[0];
        if (f) cb.current.onEdgeClick(Number(f.properties?.edge));
      });

      const layer = new ThreeLayer(p.frame);
      layerRef.current = layer;
      map.addLayer(layer);

      // click a design (3D ray hit, else its ground footprint) to select it
      map.on('click', (e) => {
        if (rotatingRef.current) { cb.current.onRotateEnd?.(true); return; }
        if (e.originalEvent.altKey || drawRef.current?.getMode() === 'polygon') return;
        const id = layer.pick(e.point.x, e.point.y) ?? footprintHit(e.lngLat);
        if (id) cb.current.onSelectDesign(id);
      });
      let hover = false;
      map.on('contextmenu', (e) => {
        if (!rotatingRef.current) return;
        e.preventDefault();
        cb.current.onRotateEnd?.(false);
      });
      map.on('mousemove', (e) => {
        if (rotatingRef.current) { cb.current.onRotatePointer?.([e.lngLat.lng, e.lngLat.lat], e.originalEvent.shiftKey); return; }
        if (drawRef.current?.getMode() === 'polygon') return;
        const h = !!layer.pick(e.point.x, e.point.y);
        if (h !== hover) {
          hover = h;
          map.getCanvas().style.cursor = h ? 'pointer' : '';
        }
      });

      const draw = new TerraDraw({
        adapter: new TerraDrawMapLibreGLAdapter({ map }),
        modes: [
          new TerraDrawPolygonMode({
            validation: (f) => ValidateNotSelfIntersecting(f),
            styles: { fillColor: '#ffbe0b', fillOpacity: 0.15, outlineColor: '#111111', outlineWidth: 2 },
          }),
          new TerraDrawSelectMode({
            // its own rotate/scale keys are off: Ctrl+R would also reload the page; the editor has its own R tool
            keyEvents: { deselect: 'Escape', delete: null, rotate: null, scale: null },
            flags: {
              polygon: {
                feature: {
                  draggable: false,
                  validation: (f) => ValidateNotSelfIntersecting(f),
                  coordinates: { midpoints: true, draggable: true, deletable: true },
                },
              },
            },
            styles: {
              selectedPolygonColor: '#ffbe0b', selectedPolygonFillOpacity: 0.05, selectedPolygonOutlineColor: '#111111', selectedPolygonOutlineWidth: 1,
              selectionPointColor: '#111111', selectionPointWidth: 5, midPointColor: '#888888', midPointWidth: 3,
            },
          }),
        ],
      });
      draw.start();
      drawRef.current = draw;

      let raf = 0;
      const emit = (how: 'edit' | 'drawn' = 'edit') => {
        raf = 0;
        const f = draw.getSnapshot().find((x) => x.geometry.type === 'Polygon');
        if (!f) return;
        const ring = openRing((f.geometry.coordinates as number[][][])[0]) as LngLat[];
        if (ring.length < 3) return;
        if (bandModeRef.current) cb.current.onBandChange?.(ring);
        else cb.current.onPlotChange(ring, how);
      };
      // one drag = one undo step: the gesture lasts while a pointer is down on the map; on release the pending frame
      // is flushed first, so the drag's last position stays in its step
      map.getCanvasContainer().addEventListener('pointerdown', () => cb.current.onPlotGestureStart?.(), true);
      const release = () => { if (raf) { cancelAnimationFrame(raf); emit(); } cb.current.onPlotGestureEnd?.(); };
      window.addEventListener('pointerup', release, true);
      window.addEventListener('pointercancel', release, true);
      draw.on('change', () => {
        // ignore the half-drawn polygon while in polygon mode; 'finish' emits the closed one
        if (draw.getMode() !== 'select') return;
        if (!raf) raf = requestAnimationFrame(() => emit());
      });
      draw.on('finish', (id, ctx) => {
        if (ctx.mode === 'select') {
          // flush the last frame of the drag, then close the gesture
          if (raf) { cancelAnimationFrame(raf); emit(); }
          cb.current.onPlotGestureEnd?.();
        }
        if (ctx.mode === 'polygon') {
          const others = draw.getSnapshot().filter((x) => x.id !== id).map((x) => x.id!);
          if (others.length) draw.removeFeatures(others);
          draw.setMode('select');
          draw.selectFeature(id);
          cb.current.onDrawState('edit');
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          emit('drawn');
          const f = draw.getSnapshot().find((x) => x.id === id);
          if (f && f.geometry.type === 'Polygon') fitPlot(openRing((f.geometry.coordinates as number[][][])[0]) as LngLat[]);
        }
      });
      readyRef.current = true;
      if (p.apiRef) p.apiRef.current = makeApi(map, layer);
      // the plot as it is now, not as it was at start: an import, reset or move made before the map finished
      // loading must not be replaced by the start plot (placing the current plot again is a no-op for the history)
      placePlot(draw, cb.current.plot?.length >= 3 ? cb.current.plot : cb.current.initialPlot, 0);
      syncAll();
      // a preset requested before the map was ready (e.g. ?cam=street)
      if (cb.current.camera.token > 0) setTimeout(() => applyPreset(cb.current.camera.preset, 0), 50);
    });

    return () => {
      // map.remove() loses the context on purpose: that is not a reset
      canvas.removeEventListener('webglcontextlost', onLost);
      readyRef.current = false;
      sent.current.clear(); // a new map starts with empty sources
      drawRef.current?.stop();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Ground hit-test fallback: the click point inside a visible design's footprint. */
  function footprintHit(ll: maplibregl.LngLat): DesignId | null {
    const { frame, designA, designB, visibility, site } = cb.current;
    const q = frame.toLocal([ll.lng, ll.lat]);
    for (const [id, view, vis] of [['A', designA, visibility.designA], ['B', designB, visibility.designB]] as const) {
      if (!view || !vis) continue;
      const polys = view.d.floors.length ? view.d.floors.flatMap((f) => f.polys) : site?.high.designBase ?? [];
      if (polys.some((r) => pointInRing(q, r))) return view.d.id || id;
    }
    return null;
  }

  function setFov(fov: number) {
    const map = mapRef.current;
    if (map && Math.abs(map.getVerticalFieldOfView() - fov) > 0.01) map.setVerticalFieldOfView(fov);
  }

  /** Imperative handle for the onboarding tour and test scripts. */
  function makeApi(map: maplibregl.Map, layer: ThreeLayer): MapApi {
    const settled = (duration: number) => new Promise<void>((res) => {
      let done = false;
      const end = () => { if (!done) { done = true; map.off('moveend', end); res(); } };
      map.once('moveend', end);
      setTimeout(end, duration + 400); // a move that changes nothing fires no moveend
    });
    let pulse = 0;
    return {
      flyTo: (o) => { const w = settled(o.duration); setFov(DEFAULT_FOV); map.flyTo({ ...o, essential: true }); return w; },
      preset: (kind, duration = 1200) => { const w = settled(duration); applyPreset(kind, duration); return w; },
      setReveal: (r) => layer.setReveal(r),
      project: (q) => { const pt = map.project(q); return [pt.x, pt.y]; },
      drawn: () => (drawRef.current?.getSnapshot() ?? []).filter((f) => f.geometry.type === 'Polygon').map((f) => ({ id: String(f.id), selected: !!f.properties?.selected, ring: (f.geometry.coordinates as [number, number][][])[0] })),
      getReveal: () => layer.getReveal(),
      trace: (t) => {
        const src = map.getSource('onb-trace') as maplibregl.GeoJSONSource | undefined;
        const site = cb.current.site;
        if (!src) return;
        if (t === null || !site) { src.setData(EMPTY); return; }
        src.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: partialRing(site.ring, t).map((v) => cb.current.frame.toLngLat(v)) } }] });
      },
      pulseFrontage: (on) => {
        cancelAnimationFrame(pulse);
        if (!on) { map.setPaintProperty('frontage-line', 'line-width', 7); map.setPaintProperty('frontage-casing', 'line-width', 12); return; }
        const t0 = performance.now();
        const step = (now: number) => {
          const k = 0.5 + 0.5 * Math.sin(((now - t0) / 1000) * Math.PI * 2 * 0.9);
          map.setPaintProperty('frontage-line', 'line-width', 7 + 7 * k);
          map.setPaintProperty('frontage-casing', 'line-width', 12 + 9 * k);
          pulse = requestAnimationFrame(step);
        };
        pulse = requestAnimationFrame(step);
      },
      setGroundOpacity: (t) => {
        const k = Math.max(0, Math.min(1, t));
        map.setPaintProperty('ground-fill', 'fill-opacity', k >= 1 ? ['get', 'opacity'] : ['*', ['get', 'opacity'], k]);
        map.setPaintProperty('ground-line', 'line-opacity', k);
        map.setPaintProperty('ground-dash', 'line-opacity', k);
      },
      setPlotOpacity: (t) => {
        const k = Math.max(0, Math.min(1, t));
        map.setPaintProperty('plot-fill', 'fill-opacity', 0.2 * k);
        map.setPaintProperty('plot-casing', 'line-opacity', 0.95 * k);
        map.setPaintProperty('plot-line', 'line-opacity', k);
        map.setPaintProperty('frontage-casing', 'line-opacity', k);
        map.setPaintProperty('frontage-line', 'line-opacity', k);
      },
      plotCenter: () => centreOf(cb.current.plot),
      stopCamera: () => map.stop(),
      layerShown: (id) => !!map.getLayer(id) && map.getLayoutProperty(id, 'visibility') !== 'none',
      onUserInteract: (f) => {
        const evs = ['mousedown', 'touchstart', 'wheel'] as const;
        for (const e of evs) map.on(e, f);
        return () => { for (const e of evs) map.off(e, f); };
      },
    };
  }

  /** Camera padding scaled to the map size: fixed pixel padding wider than a phone-sized map makes
   *  MapLibre refuse to fit at all (cameraForBounds → undefined). Tuned at a ~1100 × 1000 map. */
  function pad(n: number): number {
    const c = mapRef.current?.getContainer();
    const s = c ? Math.min(1, c.clientWidth / 1100, c.clientHeight / 1000) : 1;
    return Math.round(n * s);
  }

  /** Frame the camera on a plot, keeping the current pitch and bearing. */
  function fitPlot(ring: LngLat[], duration = 800) {
    const map = mapRef.current;
    if (!map || ring.length < 3) return;
    setFov(DEFAULT_FOV);
    const pitch = Math.min(map.getPitch(), 75);
    map.fitBounds(boundsOf(ring), {
      padding: { top: pad(140), bottom: pad(140), left: pad(140), right: pad(140) },
      maxZoom: 18.2,
      pitch,
      bearing: map.getBearing(),
      duration,
    });
  }

  /** Highest visible proposed massing (falls back to the 23 m LOW cap). */
  function visibleTop(): number {
    const { designA, designB, visibility, site } = cb.current;
    return Math.max(
      visibility.designA && designA?.d.floors.length ? designA.d.topHeight : 0,
      visibility.designB && designB?.d.floors.length ? designB.d.topHeight : 0,
      site?.low.topHeight ?? 23,
    );
  }

  /** Camera presets. All of them leave the orbit and plan-view toggles usable afterwards. */
  function applyPreset(kind: CameraPreset, duration = 1000) {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const { site, plot, frame } = cb.current;
    map.stop();
    if (kind === 'fit' || !site) { fitPlot(plot, duration); return; }
    const s = site.sky;
    const facing = bearingOf(s.u); // looking from the road into the plot
    if (kind === 'top') {
      setFov(DEFAULT_FOV);
      map.fitBounds(boundsOf(plot), { pitch: 0, bearing: facing, padding: pad(170), maxZoom: 19.6, duration });
    } else if (kind === 'iso') {
      setFov(DEFAULT_FOV);
      // pull back for tall massing so the top stays in frame
      const H = visibleTop();
      const [[x0, y0], [x1, y1]] = boundsOf(plot);
      const diag = Math.max(10, Math.hypot((x1 - x0) * 111320 * Math.cos((y0 * Math.PI) / 180), (y1 - y0) * 110540));
      const cam = map.cameraForBounds(boundsOf(plot), { pitch: 58, bearing: facing - 35, padding: { top: pad(300), bottom: pad(120), left: pad(200), right: pad(200) }, maxZoom: 19.2 });
      if (cam) map.easeTo({ ...cam, zoom: (cam.zoom ?? 18) - Math.log2((diag + 0.9 * H) / (diag + 0.9 * 23)) * (H > 23 ? 1 : 0), pitch: 58, bearing: facing - 35, duration });
    } else {
      // street level: stand on the governing road near its far edge, a little ahead of the plot, and
      // look at the frontage from eye height. Pitch stays below 90° (the view ray must meet the ground,
      // or MapLibre re-clamps the centre and moves the camera); the wide street FOV shows the facade.
      const at = (t: number, d: number): Vec2 => [s.a[0] + s.t[0] * t + s.u[0] * d, s.a[1] + s.t[1] * t + s.u[1] * d];
      const L = site.frontageLength;
      const eye = at(-(0.6 * L + 6), -Math.max(0.6, s.W - 0.8));
      const target = at(0.55 * L, site.b1 + 6);
      const dx = target[0] - eye[0], dy = target[1] - eye[1];
      const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
      const pitch = 88;
      setFov(STREET_FOV);
      const opts = map.calculateCameraOptionsFromCameraLngLatAltRotation(frame.toLngLat(eye), STREET_EYE, bearing, pitch);
      map.easeTo({ ...opts, duration });
    }
  }

  function placePlot(draw: TerraDraw, ring: LngLat[], duration = 800, fit = true) {
    draw.clear();
    draw.setMode('select');
    const id = crypto.randomUUID();
    const res = draw.addFeatures([{ id, type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }, properties: { mode: 'polygon' } }]);
    if (res[0]?.valid) draw.selectFeature(id);
    cb.current.onPlotChange(ring, 'placed');
    if (fit) fitPlot(ring, duration);
  }

  // ---- editor: the plot is locked (static) unless a band outline is being edited
  const lockPlot = () => {
    const d = drawRef.current;
    if (!d || bandModeRef.current || d.getMode() === 'polygon') return;
    const want = p.plotLocked || rotatingRef.current ? 'static' : 'select';
    if (d.getMode() === want) return;
    d.setMode(want);
    if (want === 'select') { const f = d.getSnapshot().find((x) => x.geometry.type === 'Polygon'); if (f) d.selectFeature(f.id!); }
  };
  useEffect(() => { if (readyRef.current) lockPlot(); }, [p.plotLocked]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- rotate mode: overlay, angle label at the cursor, map panning and rotation paused
  const rotating = !!p.rotate;
  useEffect(() => {
    const map = mapRef.current, d = drawRef.current;
    if (!readyRef.current || !map) return;
    rotatingRef.current = rotating;
    if (rotating) {
      map.dragPan.disable(); map.dragRotate.disable();
      if (d && d.getMode() === 'select') d.setMode('static');
      map.getCanvas().style.cursor = 'crosshair';
    } else {
      map.dragPan.enable(); map.dragRotate.enable();
      (map.getSource('rotate-ov') as maplibregl.GeoJSONSource | undefined)?.setData(EMPTY);
      rotLabel.current?.remove();
      rotLabel.current = null;
      map.getCanvas().style.cursor = '';
      if (d && d.getMode() === 'static') {
        if (bandModeRef.current) { d.setMode('select'); const f = d.getSnapshot().find((x) => x.geometry.type === 'Polygon'); if (f) d.selectFeature(f.id!); }
        else lockPlot();
      }
    }
  }, [rotating]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const map = mapRef.current;
    if (!readyRef.current || !map || !p.rotate) return;
    (map.getSource('rotate-ov') as maplibregl.GeoJSONSource | undefined)?.setData(p.rotate.overlay);
    if (!rotLabel.current) {
      const el = document.createElement('div');
      el.className = 'rotate-label';
      rotLabel.current = new maplibregl.Marker({ element: el, anchor: 'bottom-left', offset: [12, -8] }).setLngLat(p.rotate.labelAt).addTo(map);
    }
    rotLabel.current.setLngLat(p.rotate.labelAt);
    rotLabel.current.getElement().textContent = p.rotate.label;
  }, [p.rotate]);

  // ---- guided editor: the drawing tool holds the selected band's outline; the plot comes back when editing ends
  useEffect(() => {
    const d = drawRef.current;
    if (!readyRef.current || !d) return;
    const showRing = (ring0: LngLat[]) => {
      // terra-draw refuses coordinates with more than 9 decimals (lng/lat converted back from metres have ~15)
      const ring = ring0.map(([x, y]) => [Math.round(x * 1e8) / 1e8, Math.round(y * 1e8) / 1e8] as LngLat);
      d.clear();
      d.setMode('select');
      const id = crypto.randomUUID();
      const res = d.addFeatures([{ id, type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] }, properties: { mode: 'polygon' } }]);
      if (res[0]?.valid) d.selectFeature(id);
      else console.warn('band outline not editable on the map:', res[0]?.reason);
    };
    if (p.bandEdit && p.bandEdit.ring.length >= 3) {
      bandModeRef.current = true;
      showRing(p.bandEdit.ring);
    } else if (bandModeRef.current) {
      bandModeRef.current = false;
      showRing(cb.current.plot);
      lockPlot();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.bandEdit?.token, !!p.bandEdit]);

  // ---- "Zoom to plot"
  useEffect(() => {
    if (readyRef.current && p.fitToken > 0) fitPlot(cb.current.plot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.fitToken]);

  // ---- reset / draw-new requests
  useEffect(() => {
    if (readyRef.current && drawRef.current && p.load.token > 0) {
      placePlot(drawRef.current, p.load.ring, 800, p.load.fit !== false);
      cb.current.onDrawState('edit');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.load.token]);
  useEffect(() => {
    const d = drawRef.current;
    if (readyRef.current && d && p.drawToken > 0) {
      d.clear();
      d.setMode('polygon');
      cb.current.onDrawState('drawing');
    }
  }, [p.drawToken]);

  // ---- data sync
  function syncAll() {
    syncZoning();
    syncZoneAreas();
    syncBuildings();
    syncHidden();
    syncGroundNow();
    syncRoad();
    layerRef.current?.setSite(cb.current.site, siteInfo());
    layerRef.current?.setDesigns(cb.current.designA, cb.current.designB);
    layerRef.current?.setSelected(cb.current.selected);
    layerRef.current?.setVisibility(cb.current.visibility);
  }
  function siteInfo() {
    return { roadLabel: cb.current.roadLabel, wEstimated: cb.current.wEstimated };
  }
  function syncZoning() {
    const map = mapRef.current;
    if (!readyRef.current || !map) return;
    (map.getSource('zoning') as maplibregl.GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: (cb.current.zoning ?? []) as unknown as Feature[] });
  }
  function syncZoneAreas() {
    const map = mapRef.current;
    if (!readyRef.current || !map) return;
    for (const id of ZONE_AREA_LAYERS) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', cb.current.showZoneAreas ? 'visible' : 'none');
  }
  function syncBuildings() {
    const map = mapRef.current;
    if (!readyRef.current || !map) return;
    (map.getSource('osm-buildings') as maplibregl.GeoJSONSource)?.setData(cb.current.buildings ?? EMPTY);
  }
  function syncHidden() {
    const map = mapRef.current;
    if (!readyRef.current || !map) return;
    const ids = cb.current.hiddenBuildingIds;
    // a dragged corner gives a new list on every move, almost always with the same buildings: a filter change
    // re-lays out every building tile, so only a different list is sent
    const key = ids.join('\u0001');
    if (sent.current.get('hidden-filter') === key) return;
    sent.current.set('hidden-filter', key);
    for (const b of BUILDING_LAYERS) {
      const bySrc: maplibregl.FilterSpecification = ['==', ['get', 'hsrc'], b.src];
      map.setFilter(b.id, ids.length ? ['all', bySrc, ['!', ['in', ['get', 'id'], ['literal', ids]]]] : bySrc);
    }
  }
  function syncRoad() {
    const map = mapRef.current;
    if (!readyRef.current || !map) return;
    const r = cb.current.governingRoad;
    (map.getSource('gov-road') as maplibregl.GeoJSONSource)?.setData(r ? { type: 'FeatureCollection', features: [r as unknown as Feature] } : EMPTY);
  }
  // the ground, plot and edge overlays: written at most once per frame, and only the sources whose data changed
  function syncGround() {
    if (!readyRef.current || !mapRef.current || groundFrame.current) return;
    groundFrame.current = requestAnimationFrame(() => { groundFrame.current = 0; syncGroundNow(); });
  }
  function setIfChanged(map: maplibregl.Map, id: string, data: FeatureCollection) {
    const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const key = JSON.stringify(data);
    if (sent.current.get(id) === key) return;
    sent.current.set(id, key);
    src.setData(data);
  }
  function syncGroundNow() {
    const map = mapRef.current;
    if (!readyRef.current || !map) return;
    if (groundFrame.current) { cancelAnimationFrame(groundFrame.current); groundFrame.current = 0; }
    const { site, frame, visibility } = cb.current;
    setIfChanged(map, 'ground', site ? groundFeatures(site, frame, visibility) : EMPTY);
    setIfChanged(map, 'plot', site ? plotFeatures(site, frame) : EMPTY);
    const edges: Feature[] = site
      ? site.ring.map((a, i) => ({ type: 'Feature', properties: { edge: i }, geometry: { type: 'LineString', coordinates: [frame.toLngLat(a), frame.toLngLat(site.ring[(i + 1) % site.ring.length])] } }))
      : [];
    setIfChanged(map, 'plot-edges', { type: 'FeatureCollection', features: edges });
  }

  useEffect(syncZoning, [p.zoning]);
  useEffect(syncZoneAreas, [p.showZoneAreas]);
  useEffect(syncBuildings, [p.buildings]);
  useEffect(syncHidden, [p.hiddenBuildingIds]);
  useEffect(syncRoad, [p.governingRoad]);
  useEffect(() => {
    syncGround();
    // designs depend on the site, so the designs effect below rebuilds them in the same commit
    layerRef.current?.setSite(p.site, siteInfo());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.site, p.roadLabel, p.wEstimated]);
  useEffect(() => {
    layerRef.current?.setDesigns(p.designA, p.designB);
  }, [p.designA, p.designB]);
  useEffect(() => {
    layerRef.current?.setSelected(p.selected);
  }, [p.selected]);
  useEffect(() => {
    syncGround();
    layerRef.current?.setVisibility(p.visibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.visibility]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    setFov(DEFAULT_FOV);
    // coming back from a street-level view: also step back out to a site-scale zoom
    map.easeTo({ pitch: p.planView ? 0 : 60, ...(map.getZoom() > 19.5 ? { zoom: 18.2, center: centreOf(cb.current.plot) } : {}), duration: 600 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.planView]);

  // ---- camera presets (declared after the plan-view effect so a preset wins when both change)
  useEffect(() => {
    if (p.camera.token > 0) applyPreset(p.camera.preset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.camera.token]);

  // ---- 360° orbit around the plot centroid
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !p.orbit) return;
    const centre = centreOf(cb.current.plot);
    setFov(DEFAULT_FOV);
    if (map.getPitch() < 45 || map.getPitch() > 80) map.setPitch(60);
    map.jumpTo({ center: centre, ...(map.getZoom() > 19.5 ? { zoom: 18.2 } : {}) });

    const DEG_PER_SEC = 360 / 30; // one full turn every 30 s
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); // clamp after a hidden tab
      last = now;
      map.setBearing((map.getBearing() + DEG_PER_SEC * dt) % 360);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    // any direct manipulation hands control back to the user
    const stop = () => cb.current.onOrbitStop();
    const events = ['mousedown', 'touchstart', 'wheel', 'dragstart'] as const;
    for (const ev of events) map.on(ev, stop);
    return () => {
      cancelAnimationFrame(raf);
      for (const ev of events) map.off(ev, stop);
    };
  }, [p.orbit]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { height: 0, levels: 0, default: 0 };
    for (const f of p.buildings?.features ?? []) c[String(f.properties?.hsrc)] = (c[String(f.properties?.hsrc)] ?? 0) + 1;
    return c;
  }, [p.buildings]);

  if (!webgl) {
    return (
      <div className="map-wrap no-map">
        <div className="map-msg" role="status">
          <b>This browser can’t show the 3D map</b> (WebGL is turned off or not supported). The rules, numbers and checklists on the right still work.
          Try another browser, or turn on hardware acceleration.
        </div>
      </div>
    );
  }
  return (
    <div className="map-wrap">
      <div ref={el} className="map" />
      {lost && (
        <div className="map-msg map-lost" role="alert">
          The 3D view stopped (the graphics card reset it).
          <button className="primary" onClick={() => location.reload()}>Reload the view</button>
        </div>
      )}
      <MapLegend counts={counts} zoneAreas={p.showZoneAreas ? p.areasZone ?? null : null} />
    </div>
  );
}

function MapLegend({ counts, zoneAreas }: { counts: Record<string, number>; zoneAreas: string | null }) {
  const sw = (bg: string, opacity = 1, border?: string) => <i style={{ background: bg, opacity, borderColor: border ?? 'rgba(0,0,0,.15)' }} />;
  return (
    <div className="map-legend">
      <div className="lg-h">Existing (OSM) · height confidence</div>
      {BUILDING_LAYERS.map((b) => (
        <div key={b.id}>{sw(b.color, b.opacity)}{b.label} <span className="n">{counts[b.src] ?? 0}</span></div>
      ))}
      <div className="lg-h">Proposed</div>
      <div><i className="split"><b style={{ background: PALETTE_A.spandrel }} /><b style={{ background: PALETTE_A.glass }} /><b style={{ background: PALETTE_A.slab }} /></i>low-rise design (first card)</div>
      <div><i className="split"><b style={{ background: PALETTE_B.podium }} /><b style={{ background: PALETTE_B.glass }} /><b style={{ background: PALETTE_B.slab }} /></i>high-rise design (second card)</div>
      <div><i className="hatch" />fails a check: not permitted</div>
      <div className="lg-h">Site</div>
      <div><i style={{ background: '#ffcf56', borderColor: '#15181c' }} />plot · <span style={{ color: FRONTAGE_COLOR, fontWeight: 700 }}>━</span> frontage</div>
      <div>{sw(SCENE_COLORS.low, 0.45, SCENE_COLORS.lowEdge)}LOW envelope{sw(SCENE_COLORS.high, 0.4, SCENE_COLORS.highEdge)}HIGH</div>
      <div>{sw(SCENE_COLORS.sky, 0.3, SCENE_COLORS.skyEdge)}sky plane 2:1</div>
      {zoneAreas && <div className="lg-zone"><i className="zone-area" />{zoneAreas} areas (2013 plan, unofficial digitisation)</div>}
    </div>
  );
}

function boundsOf(ring: LngLat[]): [[number, number], [number, number]] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ring) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [[x0, y0], [x1, y1]];
}

function centreOf(ring: LngLat[]): [number, number] {
  let cx = 0, cy = 0;
  for (const [x, y] of ring) { cx += x; cy += y; }
  return [cx / ring.length, cy / ring.length];
}

/** MapLibre bearing (degrees clockwise from north) of a local direction (x east, y north). */
function bearingOf(v: Vec2): number {
  return (Math.atan2(v[0], v[1]) * 180) / Math.PI;
}

/** The first fraction t of a closed ring's perimeter, as an open polyline. */
function partialRing(ring: Vec2[], t: number): Vec2[] {
  const n = ring.length;
  const segs = ring.map((a, i) => { const b = ring[(i + 1) % n]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
  const total = segs.reduce((s, g) => s + g.len, 0);
  let left = Math.max(0, Math.min(1, t)) * total;
  const out: Vec2[] = [ring[0]];
  for (const g of segs) {
    if (left <= 0) break;
    if (left >= g.len) { out.push(g.b); left -= g.len; continue; }
    const k = left / g.len;
    out.push([g.a[0] + (g.b[0] - g.a[0]) * k, g.a[1] + (g.b[1] - g.a[1]) * k]);
    left = 0;
  }
  return out.length > 1 ? out : [ring[0], ring[0]];
}

function plotFeatures(site: SiteResult, frame: LocalFrame): FeatureCollection {
  const ll = (v: Vec2) => frame.toLngLat(v);
  const n = site.ring.length;
  const F: Feature[] = [
    { type: 'Feature', properties: { kind: 'fill' }, geometry: { type: 'Polygon', coordinates: [[...site.ring, site.ring[0]].map(ll)] } },
  ];
  for (let i = 0; i < n; i++) {
    if (i === site.frontEdge) continue;
    F.push({ type: 'Feature', properties: { kind: 'edge' }, geometry: { type: 'LineString', coordinates: [ll(site.ring[i]), ll(site.ring[(i + 1) % n])] } });
  }
  F.push({ type: 'Feature', properties: { kind: 'frontage' }, geometry: { type: 'LineString', coordinates: [ll(site.ring[site.frontEdge]), ll(site.ring[(site.frontEdge + 1) % n])] } });
  return { type: 'FeatureCollection', features: F };
}

function groundFeatures(site: SiteResult, frame: LocalFrame, vis: SceneVisibility): FeatureCollection {
  const F: Feature[] = [];
  const ll = (v: Vec2) => frame.toLngLat(v);
  const line = (pts: Vec2[], color: string, width: number, dash = false, kind = '') =>
    F.push({ type: 'Feature', properties: { color, width, dash, kind }, geometry: { type: 'LineString', coordinates: pts.map(ll) } });
  const poly = (rings: Vec2[][], color: string, opacity: number) =>
    F.push({ type: 'Feature', properties: { color, opacity }, geometry: { type: 'Polygon', coordinates: rings.map((r) => [...r, r[0]].map(ll)) } });

  const s = site.sky;
  const a = site.ring[site.frontEdge], b = site.ring[(site.frontEdge + 1) % site.ring.length];
  // road reserve strip: frontage → far road boundary (neutral: it is the road, not a rule)
  poly([[a, b, s.farEdge[1], s.farEdge[0]]], '#7d8a9c', 0.16);
  // far road boundary, extended a little
  const ext = 15;
  const f0: Vec2 = [s.farEdge[0][0] - s.t[0] * ext, s.farEdge[0][1] - s.t[1] * ext];
  const f1: Vec2 = [s.farEdge[1][0] + s.t[0] * ext, s.farEdge[1][1] + s.t[1] * ext];
  line([f0, f1], RULE_COLORS.far, 2.5, true, 'far');

  const segs = (list: { a: Vec2; b: Vec2; rule: string }[]) => {
    for (const sg of list) line([sg.a, sg.b], RULE_COLORS[sg.rule] ?? '#666', 2);
  };
  if (vis.low) segs(site.low.outline);
  if (vis.high) {
    segs(site.high.outline);
    if (site.high.corridor?.length) poly(site.high.corridor, RULE_COLORS.H2, 0.22);
  }
  return { type: 'FeatureCollection', features: F };
}
