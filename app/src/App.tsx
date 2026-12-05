import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useAfterPaint } from './useAfterPaint';
import type { Feature, FeatureCollection } from 'geojson';
import { MapView, type CameraPreset, type DesignId } from './map/MapView';
import { Panel } from './ui/Panel';
import { LocalFrame, type LngLat, type Vec2 } from './geo/projection';
import { isSelfIntersecting, pointInRing, signedArea } from './geo/polygon';
import { computeSite } from './engine/envelope';
import { designA, designB, type DesignParams } from './engine/designs';
import { sameRing, useWorkHistory, type PlotHow, type RoadOf } from './history/useWorkHistory';
import { routeKey } from './history/routeKey';
import { Toast, useToast } from './ui/Toast';
import { USES } from './rules/uses';
import { runPresetsSliced, bandsFromFloors, type PresetResult } from './design/presets';
import { loadAll, saveAll, nextId, plotHashOf, evaluateFile, inBin, purgeBin, trashDesign, untrashDesign, deleteForever, nearbyDesigns, refileDesign, type MyDesign } from './design/mine';
import { Bin } from './ui/Bin';
import { EarlierShape } from './ui/EarlierShape';
import { validateDesignFile, designFileName, type DesignFile } from './design/format';
import { fromLocalBands, lngLatOf, toLocalBands } from './design/convert';
import { Editor } from './editor/Editor';
import { selectionOf, useEditor } from './editor/useEditor';
import { bearingOf, pivotOf, rotateBands } from './editor/transform';
import { angleLabel, angleOf, rotateReducer, ROTATE_IDLE } from './editor/useRotate';
import { blankDesign, editBandsOf, editDesignOf, evaluateEdit, updateBand, validOutline, type EditDesign } from './editor/editorState';
import { toBandSpecs } from './design/bands';
import { presetEntries, pinnedPair, rankEntries, type LibEntry } from './design/library';
import { explainRules } from './engine/explain';
import { designVerdict, type SiteContext } from './engine/verdict';
import type { EngineOptions, SiteResult } from './engine/types';
import {
  autoFrontage, buildingHeight, checkZone, estimateFrontWidth, projectRoads, rankFrontage,
  type RoadFeature, type ZoneFeature,
} from './data/site';
import { placeInZone } from './data/placeInZone';
import { zoneLabel } from './data/zoneLabel';
import type { DesignView, SceneVisibility } from './map/ThreeLayer';
import { DEFAULT_PLOT } from './defaultPlot';
import { decodeShare, encodeShare, isLocalOnly, type ViewMode } from './share';
import { MAX_VERTICES, parsePlotFile, validatePlot } from './geo/importPlot';
import { Gallery } from './ui/Gallery';
import { GuideProvider, RuleGuide, type GuideState, type GuideTab } from './ui/RuleGuide';
import { buildIndex } from './guide/model';
import { DEFAULT_JURISDICTION } from './jurisdictions';
import { CONCEPTS } from './regulation/concepts';
import { OPEN_QUESTIONS } from './regulation/openQuestions';

const GUIDE_INDEX = buildIndex(DEFAULT_JURISDICTION, CONCEPTS, OPEN_QUESTIONS);
import { PlotImport, ShareExport, importMessage, type ImportMsg, type DesignMsg } from './ui/ImportExport';
import type { DesignResult } from './engine/check';
import { exportCSV, exportGLB, download } from './export/exporters';
import type { Controls, MapApi } from './onboarding/controls';
import { nextFrames } from './onboarding/controls';
import { Onboarding, HelpMenu, useOnboarding } from './onboarding/Onboarding';
import { hasWebGL } from './map/webgl';
import { plotKeyOf, type Watch } from './onboarding/guideSteps';
import './App.css';

// Thong Lo / Ekkamai. The map opens on the default plot (≈ 450 m north of 13.7242, 100.5785).
const ORIGIN: LngLat = [100.5785, 13.7242];
const CENTER: LngLat = [100.5795, 13.7279];

export type { ViewMode } from './share';

/** State from the URL (shareable links, see share.ts). */
const URL0 = decodeShare(typeof location !== 'undefined' ? location.search : '');

/** "import:json" → "imported JSON", "agent:…" → "from an agent", "editor" → "edited" */
function sourceLabel(src: string): string {
  if (src.startsWith('import:dxf')) return 'imported DXF';
  if (src.startsWith('import')) return 'imported JSON';
  if (src.startsWith('agent')) return `from an agent${src.length > 6 ? `: ${src.slice(6, 60)}` : ''}`;
  if (src.startsWith('editor')) return 'edited';
  if (src.startsWith('preset:')) return `copy of ${src.slice(7)}`;
  return src || 'imported';
}

const fmtW = (x: number) => String(Math.round(x * 100) / 100);
const changedKey = <T extends object>(a: T, b: T): string | null => (Object.keys(b) as (keyof T)[]).find((k) => a[k] !== b[k]) as string ?? null;
const DP_LABEL: Record<keyof DesignParams, string> = {
  ftfLow: 'Floor height (low-rise)', podiumFloors: 'Podium floors', ftfPodium: 'Floor height (podium)', ftfTower: 'Floor height (tower)', towerPlate: 'Tower floor plate', unitSize: 'Unit size',
};
const MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD_KEY = MAC ? '⌘' : 'Ctrl+';

export default function App() {
  const frame = useMemo(() => new LocalFrame(ORIGIN), []);
  const initialPlot = URL0.plot ?? DEFAULT_PLOT;
  // the plot and settings live in one undoable state (undo-bin-rotate spec §2)
  const roadOfRef = useRef<RoadOf>(() => null);
  const work = useWorkHistory(
    { plot: initialPlot, edgeOverride: URL0.edge, wOverride: URL0.w, options: URL0.options, dp: URL0.dp },
    useCallback<RoadOf>((pl, e) => roadOfRef.current(pl, e), []),
  );
  const { plot, edgeOverride, wOverride, options, dp } = work.state;
  const toast = useToast();
  const workLive = useRef(work);
  workLive.current = work;
  const [plotError, setPlotError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(URL0.plotError);
  const [importMsg, setImportMsg] = useState<ImportMsg | null>(null);
  const [load, setLoad] = useState<{ ring: LngLat[]; token: number; fit?: boolean }>({ ring: initialPlot, token: 0 });
  const [view, setView] = useState<ViewMode>(URL0.view);
  const [showSky, setShowSky] = useState(true);
  const [showDesigns, setShowDesigns] = useState(URL0.designs);
  const [showLabels, setShowLabels] = useState(true);
  const [selected, setSelected] = useState<DesignId | null>(URL0.sel);
  const [compare, setCompare] = useState<DesignId | null>(null);
  const [mine, setMine] = useState<MyDesign[]>(() => purgeBin(loadAll())); // designs 30 days in the bin go on load
  const [designMsg, setDesignMsg] = useState<DesignMsg | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [guide, setGuide] = useState<GuideState>({ open: false, entry: null, tab: 'concepts', nonce: 0 });
  const openGuide = useCallback((entry: string | null = null, tab?: GuideTab) => {
    setGalleryOpen(false);
    setGuide((g) => ({ open: true, entry, nonce: g.nonce + 1, tab: tab ?? (entry ? (/^(OQ\s+)?R\d/i.test(entry) ? 'az' : 'concepts') : g.tab) }));
  }, []);
  const closeGuide = useCallback(() => setGuide((g) => ({ ...g, open: false })), []);
  const [camera, setCamera] = useState<{ preset: CameraPreset; token: number }>({ preset: URL0.cam ?? 'fit', token: URL0.cam ? 1 : 0 });
  const [planView, setPlanView] = useState(false);
  const [orbit, setOrbit] = useState(false);
  const [drawToken, setDrawToken] = useState(0);
  const [fitToken, setFitToken] = useState(0);
  const [dataBbox, setDataBbox] = useState<{ s: number; w: number; n: number; e: number } | null>(null);
  const [drawState, setDrawState] = useState('edit');

  const [roads, setRoads] = useState<RoadFeature[]>([]);
  const [buildings, setBuildings] = useState<FeatureCollection | null>(null);
  const [zoning, setZoning] = useState<ZoneFeature[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const get = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${u}: HTTP ${r.status}`))));
    const D = `${import.meta.env.BASE_URL}data/`; // '/' in dev, '/<repo>/' on GitHub Pages
    Promise.all([get(`${D}roads.geojson`), get(`${D}buildings.geojson`), get(`${D}bkk-zoning-2556.geojson`)])
      .then(([r, b, z]) => {
        setRoads(r.features);
        for (const f of b.features) {
          const { h, src } = buildingHeight(f.properties);
          f.properties.h = h;
          f.properties.hsrc = src;
        }
        setBuildings(b);
        setZoning(z.features);
      })
      .catch((e) => setLoadError(String(e.message ?? e)));
    get(`${D}osm-meta.json`).then((m) => setDataBbox(m.bbox)).catch(() => {});
  }, []);

  const roadsLocal = useMemo(() => projectRoads(roads, frame), [roads, frame]);

  const onPlotChange = useCallback((ring: LngLat[], how: PlotHow = 'edit') => {
    if (ring.length > MAX_VERTICES) {
      setPlotError(`Plot has ${ring.length} vertices; the limit is ${MAX_VERTICES}. Keeping the last valid plot (the map may still show your edit; delete vertices or reset).`);
      return;
    }
    if (isSelfIntersecting(ring as [number, number][])) {
      setPlotError('Self-intersecting polygon rejected; keeping the last valid plot.');
      return;
    }
    // the same area limits as an imported plot (20 m² to 1 km²)
    const A = Math.abs(signedArea(ring.map((q) => frame.toLocal(q))));
    if (A < 20 || A > 1_000_000) {
      setPlotError(A < 20 ? `The plot is only ${A.toFixed(1)} m²; keeping the last valid plot.` : `The plot is ${(A / 1e6).toFixed(2)} km², not a single building plot; keeping the last valid plot.`);
      return;
    }
    setPlotError(null);
    work.plotFromMap(ring, how); // a vertex-count change clears the frontage choice in the same step
  }, [work.plotFromMap]); // eslint-disable-line react-hooks/exhaustive-deps

  const plotLocal = useMemo(() => plot.map((p) => frame.toLocal(p)), [plot, frame]);
  const candidates = useMemo(() => rankFrontage(plotLocal, roadsLocal), [plotLocal, roadsLocal]);
  // automatic frontage: the nearest road, or on a corner plot the wider road (MR 55 ข้อ 46)
  const autoFront = useMemo(() => autoFrontage(plotLocal, candidates, roadsLocal), [plotLocal, candidates, roadsLocal]);
  const frontEdge = edgeOverride !== null && edgeOverride < plot.length ? edgeOverride : autoFront?.edge ?? 0;
  const frontCand = candidates.find((c) => c.edge === frontEdge) ?? null;
  const estimate = useMemo(() => {
    if (!frontCand) return null;
    const a = plotLocal[frontCand.edge], b = plotLocal[(frontCand.edge + 1) % plotLocal.length];
    return estimateFrontWidth(frontCand.road, roadsLocal, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); // a dual carriageway counts whole
  }, [frontCand, plotLocal, roadsLocal]);
  const W = wOverride ?? estimate?.W ?? 6;

  // A typed W is cleared when the governing road changes. That happens inside the plot / frontage action
  // (history/useWorkHistory.ts settle), not in an effect, so an undo restores the width it recorded.
  roadOfRef.current = (pl, e) => {
    const loc = pl.map((q) => frame.toLocal(q)), c = rankFrontage(loc, roadsLocal);
    const edge = e !== null && e < pl.length ? e : autoFrontage(loc, c, roadsLocal)?.edge ?? 0;
    return c.find((x) => x.edge === edge)?.road.props.id ?? null;
  };

  // ---- the settings as labelled, undoable actions
  const setEdgeOverride = useCallback((e: number | null) => work.set((s) => ({ ...s, edgeOverride: e }), e === null ? 'Frontage: auto' : `Frontage: edge ${e + 1}`), [work.set]); // eslint-disable-line react-hooks/exhaustive-deps
  const wShown = useRef(6);
  const setWOverride = useCallback((w: number | null) => work.set((s) => ({ ...s, wOverride: w }), w === null ? 'Road width: estimate' : `Road width ${fmtW(wShown.current)} → ${fmtW(w)} m`, { coalesceKey: w === null ? undefined : 'w' }), [work.set]); // eslint-disable-line react-hooks/exhaustive-deps
  const setOptions = useCallback((o: EngineOptions) => work.set((s) => {
    // a new building type brings its default unit size in the same step
    const u = o.use !== s.options.use ? USES[o.use].unit : null;
    return { ...s, options: o, dp: u ? { ...s.dp, unitSize: u.defaultSize } : s.dp };
  }, (prev, next) => (next.options.use !== prev.options.use ? `Building type: ${USES[next.options.use].label.toLowerCase()}` : `Rule option: ${changedKey(prev.options, next.options) ?? 'changed'}`)), [work.set]); // eslint-disable-line react-hooks/exhaustive-deps
  const setDp = useCallback((d: DesignParams) => work.set((s) => ({ ...s, dp: d }), (prev) => {
    const k = changedKey(prev.dp, d) as keyof DesignParams | null;
    return k ? `${DP_LABEL[k]} ${fmtW(prev.dp[k])} → ${fmtW(d[k])}${k === 'unitSize' || k === 'towerPlate' ? ' m²' : k === 'podiumFloors' ? '' : ' m'}` : 'Design parameters';
  }, { coalesceKey: `dp.${changedKey(dp, d) ?? ''}` }), [work.set, dp]); // eslint-disable-line react-hooks/exhaustive-deps
  const silently = work.setSilently;

  // The site, the designs and the library follow the inputs one frame late: a slider, a select or a dragged corner
  // paints first, then the heavy recompute runs, at most once per frame (useAfterPaint). When the input stops they
  // are computed from the latest values, exactly as before.
  const heavyIn = useMemo(() => ({ plotLocal, frontEdge, W, options, dp }), [plotLocal, frontEdge, W, options, dp]);
  const lag = useAfterPaint(heavyIn);
  const site: SiteResult | null = useMemo(() => {
    try {
      return computeSite({ plot: lag.plotLocal, frontEdge: lag.frontEdge, roadWidth: lag.W, options: lag.options });
    } catch (e) {
      console.error(e);
      return null;
    }
  }, [lag.plotLocal, lag.frontEdge, lag.W, lag.options]);
  const siteDp = lag.dp; // the design parameters the site's designs are built with

  // A design that throws must not take the page down: the card shows the error instead.
  const [designError, setDesignError] = useState<string | null>(null);
  const safe = (f: () => ReturnType<typeof designA>) => { try { return f(); } catch (e) { console.error(e); return null; } };
  const dA = useMemo(() => (site ? safe(() => designA(site, siteDp)) : null), [site, siteDp]);
  const dB = useMemo(() => (site ? safe(() => designB(site, siteDp)) : null), [site, siteDp]);
  useEffect(() => {
    setDesignError(site && (!dA || !dB) ? `The ${!dA ? 'low-rise' : 'high-rise'} starter design could not be computed for this plot (engine error). Try simplifying the plot.` : null);
  }, [site, dA, dB]);
  const wEstimated = wOverride === null;
  wShown.current = W;
  const zone = useMemo(() => (zoning.length ? checkZone(plot, zoning) : null), [plot, zoning]);
  // a new object only when a value changes: a dragged corner gives a new zone check on every move, almost always
  // with the same answer, and a new ctx would re-judge both designs and rebuild their 3D massing
  const ctxKey = zone ? JSON.stringify([zone.zone, zone.category, zone.crossesBoundary, zone.otherZones, !!frontCand]) : '';
  const ctx: SiteContext | undefined = useMemo(
    () => (zone ? { zone: zone.zone, category: zone.category, supportedZone: DEFAULT_JURISDICTION.zone, crossesBoundary: zone.crossesBoundary, otherZones: zone.otherZones, roadFound: !!frontCand } : undefined),
    [ctxKey], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const viewA: DesignView | null = useMemo(() => (site && dA ? { d: dA, v: designVerdict(dA, site, wEstimated, ctx) } : null), [site, dA, wEstimated, ctx]);
  const viewB: DesignView | null = useMemo(() => (site && dB ? { d: dB, v: designVerdict(dB, site, wEstimated, ctx) } : null), [site, dB, wEstimated, ctx]);
  const computed = useMemo(() => (site ? explainRules(site, { A: dA ?? undefined, B: dB ?? undefined }) : {}), [site, dA, dB]);

  // ---- my designs (spec §4): stored per plot in localStorage, checked like presets
  useEffect(() => { saveAll(mine); }, [mine]);
  const plotHash = useMemo(() => plotHashOf(plot), [plot]);
  const mineChecked = useMemo(() => {
    if (!site) return [];
    return mine.filter((m) => m.plot === plotHash && !inBin(m)).map((m) => {
      try { const { d, note } = evaluateFile(site, frame, m.id, m.file, siteDp.unitSize); return { m, d: d as DesignResult | null, note, error: undefined as string | undefined }; }
      catch (e) { console.error(e); return { m, d: null, note: '', error: `could not be checked: ${(e as Error).message ?? e}` }; }
    });
  }, [site, frame, mine, plotHash, siteDp.unitSize]);

  // ---- starter library (spec §3): all presets checked without meshes, debounced 150 ms after an edit.
  // A and B come from the live designs above, so the pinned/tour designs are never stale.
  // While a pointer is held on the map (a plot corner being dragged), the re-check waits: it starts on release.
  const [presetRes, setPresetRes] = useState<{ site: SiteResult; dp: DesignParams; res: PresetResult[] } | null>(null);
  const mapHeld = useRef(false);
  const presetWaiting = useRef(false);
  const [presetKick, setPresetKick] = useState(0);
  const presetLive = useRef(presetRes);
  presetLive.current = presetRes;
  useEffect(() => {
    if (!site) { setPresetRes(null); return; }
    const done = presetLive.current;
    if (done && done.site === site && done.dp === siteDp) return; // already checked (a release after a pan)
    if (mapHeld.current) { presetWaiting.current = true; return; }
    let cancel = () => {};
    const t = setTimeout(() => {
      try { cancel = runPresetsSliced(site, siteDp, (res) => setPresetRes({ site, dp: siteDp, res }), undefined, undefined, () => mapHeld.current); } catch (e) { console.error(e); }
    }, 150);
    return () => { clearTimeout(t); cancel(); };
  }, [site, siteDp, presetKick]);
  const onMapGestureStart = useCallback(() => { mapHeld.current = true; work.gestureStart(); }, [work.gestureStart]); // eslint-disable-line react-hooks/exhaustive-deps
  const onMapGestureEnd = useCallback(() => {
    mapHeld.current = false;
    work.gestureEnd();
    if (presetWaiting.current) { presetWaiting.current = false; setPresetKick((k) => k + 1); }
  }, [work.gestureEnd]); // eslint-disable-line react-hooks/exhaustive-deps
  const library: LibEntry[] = useMemo(() => {
    if (!site) return [];
    const res = presetRes && presetRes.site === site && presetRes.dp === siteDp ? presetRes.res : [];
    const live = res.map((r) => (r.id === 'A' && dA ? { ...r, design: dA } : r.id === 'B' && dB ? { ...r, design: dB } : r));
    if (!live.length) {
      // before the first library run: just A and B, so the cards never flash empty
      for (const [id, d] of [['A', dA], ['B', dB]] as const) if (d) live.push({ id, name: d.name, family: id === 'A' ? 'low' : 'high', intent: '', design: d, bands: [], notes: '' });
    }
    const verdict = (d: DesignResult) => designVerdict(d, site, wEstimated, ctx);
    const mineEntries: LibEntry[] = mineChecked.map(({ m, d, note, error }) => ({
      id: m.id, name: m.file.name, family: d?.regime === 'HIGH' ? 'high' : 'low', source: 'mine',
      intent: `Your design (${sourceLabel(m.file.source)})`, notes: note, view: d ? { d, v: verdict(d) } : null, error,
    }));
    return rankEntries([...mineEntries, ...presetEntries(live, verdict)]);
  }, [site, siteDp, presetRes, dA, dB, wEstimated, ctx, mineChecked]);
  const pinned = useMemo(() => (site ? pinnedPair(library, site) : { low: null, high: null, highNote: null }), [library, site]);
  const byId = useCallback((id: string | null) => (id ? library.find((e) => e.id === id) ?? null : null), [library]);
  const selView = byId(selected)?.view ?? (selected === 'A' ? viewA : selected === 'B' ? viewB : null);
  const cmpView = compare && compare !== selected ? byId(compare)?.view ?? null : null;
  // The two drawing slots: slot A holds the low-rise side, slot B the high-rise side.
  const [slotA, slotB] = useMemo((): [DesignView | null, DesignView | null] => {
    const defLow = pinned.low?.view ?? viewA;
    const defHigh = pinned.highNote ? viewB : pinned.high?.view ?? viewB; // no tower passes: keep B's hatched ghost explaining why
    if (!selView) return [defLow, defHigh];
    let other = cmpView ?? (selView.d.id === 'A' ? viewB : selView.d.id === 'B' ? viewA : selView.d.regime === 'LOW' ? defHigh : defLow);
    if (other && other.d.id === selView.d.id) other = null;
    const selLow = selView.d.id === 'A' || (selView.d.id !== 'B' && selView.d.regime === 'LOW');
    if (cmpView) return selLow || cmpView.d.regime === 'HIGH' ? [selView, other] : [other, selView];
    return selLow ? [selView, other] : [other, selView];
  }, [selView, cmpView, pinned, viewA, viewB]);
  // ---- guided editor (design-library spec §5)
  const editor = useEditor();
  const [editorNotice, setEditorNotice] = useState<string | null>(null);
  const editView: DesignView | null = useMemo(() => {
    if (!site || !editor.design) return null;
    try { const d = evaluateEdit(site, editor.design, true); return { d, v: designVerdict(d, site, wEstimated, ctx) }; } catch (e) { console.error(e); return null; }
  }, [site, editor.design, wEstimated, ctx]);
  const [drawA, drawB] = editView ? (editView.d.regime === 'HIGH' ? [null, editView] : [editView, null]) : [slotA, slotB];
  // OSM buildings/roads are pre-fetched for one bbox only (scripts/fetch-osm.mjs). Warn if the plot leaves it.
  const outsideData = useMemo(
    () => !!dataBbox && plot.some(([x, y]) => x < dataBbox.w || x > dataBbox.e || y < dataBbox.s || y > dataBbox.n),
    [plot, dataBbox],
  );

  // ---- plots outside ย.10 or outside the mapped area (undo-bin-rotate spec §10.5)
  const Y10 = DEFAULT_JURISDICTION.zone;
  const outsideZone = !!zone && (zone.zone !== Y10 || zone.crossesBoundary);
  // "Show ย.10 areas": on by itself while the plot is outside ย.10 (unless switched off there); the user's own choice otherwise
  const [areasChoice, setAreasChoice] = useState(false);
  const [areasOutside, setAreasOutside] = useState<boolean | null>(null);
  useEffect(() => { if (!outsideZone) setAreasOutside(null); }, [outsideZone]);
  const showZoneAreas = outsideZone ? areasOutside ?? true : areasChoice;
  const onShowZoneAreas = useCallback((b: boolean) => (outsideZone ? setAreasOutside(b) : setAreasChoice(b)), [outsideZone]);
  const moveKind: 'zone' | 'data' | null = !zone || !zoning.length || !dataBbox ? null : outsideZone ? 'zone' : outsideData ? 'data' : null;

  const hiddenBuildingIds = useMemo(() => {
    if (!buildings) return [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of plot) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const ids: string[] = [];
    for (const f of buildings.features) {
      const g = f.geometry;
      const ring = g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null;
      if (!ring) continue;
      let cx = 0, cy = 0;
      for (const c of ring) { cx += c[0]; cy += c[1]; }
      cx /= ring.length; cy /= ring.length;
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
      if (pointInRing([cx, cy], plot)) ids.push(String(f.properties?.id));
    }
    return ids;
  }, [buildings, plot]);

  const governingRoad = useMemo(() => {
    if (!frontCand) return null;
    return roads.find((r) => r.properties.id === frontCand.road.props.id) ?? null;
  }, [frontCand, roads]);

  const visibility: SceneVisibility = useMemo(
    () => {
      const shown = (d: DesignView | null, slotRegime: 'LOW' | 'HIGH') => showDesigns && (view === 'both' || (d?.d.floors.length ? d.d.regime : slotRegime) === view);
      return { low: view !== 'HIGH', high: view !== 'LOW', sky: showSky, designA: shown(slotA, 'LOW'), designB: shown(slotB, 'HIGH'), labels: showLabels };
    },
    [view, showSky, showDesigns, showLabels, slotA, slotB],
  );
  const roadLabel = frontCand ? (frontCand.road.props['name:en'] || frontCand.road.props.name || `unnamed ${frontCand.road.props.highway}`) : null;

  const preset = useCallback((p: CameraPreset) => {
    setOrbit(false);
    if (p === 'top') setPlanView(true);
    else if (p !== 'fit') setPlanView(false);
    setCamera((c) => ({ preset: p, token: c.token + 1 }));
  }, []);
  const selectDesign = useCallback((id: DesignId | null) => {
    setSelected(id);
    setCompare((c) => (c === id ? null : c));
    if (id) setShowDesigns(true);
  }, []);
  const compareDesign = useCallback((id: DesignId | null) => { setCompare(id); if (id) setShowDesigns(true); }, []);

  // ---- import a plot (paste / file / drop): replaces the drawn plot; frontage and W go back to auto
  const placeImported = useCallback((ring: LngLat[], label = 'Import plot') => {
    setLinkError(null);
    work.set((s) => ({ ...s, plot: ring, edgeOverride: null, wOverride: null }), label);
    setLoad((l) => ({ ring, token: l.token + 1, fit: true }));
  }, [work.set]); // eslint-disable-line react-hooks/exhaustive-deps
  // the result of the last move, shown while the plot is still the one it applies to
  const [moveNote, setMoveNote] = useState<{ kind: 'moved' | 'tooLarge'; plot: LngLat[]; text: string } | null>(null);
  const moveIntoZone = useCallback(() => {
    if (!dataBbox || !zoning.length || !moveKind) return;
    const moved = placeInZone(plot, zoning, Y10, dataBbox);
    if (!moved) { setMoveNote({ kind: 'tooLarge', plot, text: `This plot is too large to fit inside a ${Y10} area here.` }); return; }
    // terra-draw refuses coordinates with more than 9 decimals: round to ~1 mm
    const ring = moved.map(([x, y]) => [Math.round(x * 1e8) / 1e8, Math.round(y * 1e8) / 1e8] as LngLat);
    const c = (r: LngLat[]) => r.map((q) => frame.toLocal(q)).reduce((a, q) => [a[0] + q[0] / r.length, a[1] + q[1] / r.length], [0, 0]);
    const [a, b] = [c(plot), c(ring)];
    const dist = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10) * 10;
    setImportMsg(null);
    placeImported(ring, moveKind === 'data' ? 'Move plot into the mapped area' : `Move plot into ${Y10}`);
    setMoveNote({ kind: 'moved', plot: ring, text: `Moved the plot about ${dist} m into ${moveKind === 'data' ? `the mapped area (${Y10})` : Y10}. Its frontage and road width are estimated again: check them.` });
  }, [dataBbox, zoning, moveKind, plot, Y10, frame, placeImported]);
  const move = { kind: moveKind, note: moveNote && sameRing(moveNote.plot, plot) ? moveNote : null, run: moveIntoZone };
  // ---- design files: import (JSON) and export (spec §6.1, §1 "Export")
  const importDesign = useCallback((file: DesignFile, loadPlot: boolean, from: string) => {
    let target = plot;
    let loaded = false;
    let plotProblem: string | null = null;
    if (loadPlot && file.plot) {
      const ll = lngLatOf(file);
      // the design's plot goes through the same checks as an imported plot (Bangkok bounds, 20 m²–1 km², edges)
      const v = validatePlot(file.plot.map((p) => ll(p as [number, number])));
      if (!v.ring) plotProblem = v.error;
      // the same plot as now: keep it (re-placing it would reset the frontage and road width)
      else if (plotHashOf(v.ring) !== plotHashOf(plot)) { target = v.ring; loaded = true; setImportMsg(null); placeImported(v.ring); }
    }
    const id = nextId(mine);
    setMine((all) => [...all, { id, plot: plotHashOf(target), file: { ...file, source: file.source || 'import:json' }, added: new Date().toISOString() }]);
    setSelected(id);
    setShowDesigns(true);
    setDesignMsg(plotProblem
      ? { ok: false, text: `${from}: “${file.name}” added to My designs, but its plot was not loaded (${plotProblem}). It is checked on the current plot below.` }
      : { ok: true, text: `${from}: “${file.name}” added to My designs${loaded ? ' and its plot loaded (frontage and road width are estimated again: check them)' : ''}. It is checked below.` });
  }, [plot, mine, placeImported]);
  const importDesignText = useCallback((text: string, from: string, loadPlot: boolean) => {
    let json: unknown;
    try { json = JSON.parse(text); } catch (e) { setDesignMsg({ ok: false, text: `${from}: not valid JSON (${(e as Error).message})` }); return; }
    const r = validateDesignFile(json);
    if (!r.ok) { setDesignMsg({ ok: false, text: `${from}: this design file has ${r.errors.length} problem${r.errors.length > 1 ? 's' : ''}:`, errors: r.errors }); return; }
    importDesign(r.file, loadPlot, from);
  }, [importDesign]);
  const designFileOf = useCallback((id: string): DesignFile | null => {
    const e = library.find((x) => x.id === id);
    if (!e?.view || !site) return null;
    const m = mine.find((x) => x.id === id);
    const bands = toBandSpecs(bandsFromFloors(e.view.d.floors, (f) => f.band ?? f.use));
    return fromLocalBands(bands, plotLocal, frame, {
      name: e.name, source: m ? m.file.source : `preset:${e.id}`, use: options.use,
      unitSize: m?.file.unitSize ?? dp.unitSize, basementParking: e.view.d.basementSpec, notes: (m ? m.file.notes : e.intent) || undefined,
    });
  }, [library, site, mine, plotLocal, frame, options.use, dp.unitSize]);
  const downloadDesign = useCallback((id: string) => {
    const f = designFileOf(id);
    if (f) download(new Blob([JSON.stringify(f, null, 1)], { type: 'application/json' }), designFileName(f.name));
  }, [designFileOf]);
  const renameMine = useCallback((id: string, name: string) => {
    const n = name.trim().slice(0, 120);
    if (n) setMine((all) => all.map((m) => (m.id === id ? { ...m, file: { ...m.file, name: n } } : m)));
  }, []);
  // delete = move to the bin (undo-bin-rotate spec §3): a toast offers Undo; the bin restores it
  const deleteMine = useCallback((id: string) => {
    const name = mine.find((m) => m.id === id)?.file.name ?? 'the design';
    setMine((all) => trashDesign(all, id));
    setSelected((s) => (s === id ? null : s));
    setCompare((c) => (c === id ? null : c));
    toast.show(`Moved “${name}” to the bin.`, { label: 'Undo', run: () => setMine((all) => untrashDesign(all, id)) });
  }, [mine, toast]);
  const binItems = useMemo(() => mine.filter((m) => inBin(m) && m.plot === plotHash).sort((a, b) => b.deletedAt!.localeCompare(a.deletedAt!)), [mine, plotHash]);
  // designs saved for an earlier shape of this plot (undo-bin-rotate spec §10.2): file one here, or load its own plot back
  const earlierItems = useMemo(() => nearbyDesigns(mine, plotHash), [mine, plotHash]);
  const checkHere = useCallback((id: string) => {
    const m = mine.find((x) => x.id === id);
    if (!m) return;
    const name = m.file.name, was = m.plot, here = plotHash;
    setMine((all) => refileDesign(all, id, here));
    toast.show(`Moved ‘${name}’ to this plot.`, { label: 'Undo', run: () => {
      setMine((all) => refileDesign(all, id, was));
      setSelected((s) => (s === id ? null : s));
      setCompare((c) => (c === id ? null : c));
    } });
  }, [mine, plotHash, toast]);
  const openPlotOf = useCallback((id: string) => {
    const m = mine.find((x) => x.id === id);
    if (!m?.file.plot || m.file.plot.length < 3) return;
    try {
      const ll = lngLatOf(m.file);
      const v = validatePlot(m.file.plot.map((p) => ll(p as [number, number])));
      if (!v.ring) { toast.show(`Could not load the plot of ‘${m.file.name}’: ${v.error}`); return; }
      placeImported(v.ring, `Load plot of ‘${m.file.name}’`);
    } catch (e) {
      toast.show(`Could not load the plot of ‘${m.file.name}’: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, [mine, placeImported, toast]);

  // ---- guided editor: open, start from, import, save, close; the selected band's outline is edited on the map
  const editDesignFor = useCallback((id: string): EditDesign | null => {
    const e = byId(id);
    const m = mine.find((x) => x.id === id);
    if (m) return { ...editDesignOf(m.file.name, `mine:${id}`, [], m.file.unitSize ?? dp.unitSize, m.file.basementParking), bands: editBandsOf(toLocalBands(m.file, frame).bands) };
    if (!e?.view || !e.view.d.floors.length) return null;
    return editDesignOf(`${e.name} (my copy)`, `preset:${e.id}`, bandsFromFloors(e.view.d.floors, (f) => f.band ?? f.use), dp.unitSize, e.view.d.basementSpec);
  }, [byId, mine, dp.unitSize, frame]);
  const openEditor = useCallback((id: string | null) => {
    if (!site) return;
    const d = id ? editDesignFor(id) : blankDesign(site, dp.ftfLow, dp.unitSize);
    if (!d) return;
    setGalleryOpen(false);
    setCompare(null);
    setShowDesigns(true);
    editor.open(d, id ? 2 : 1);
    if (id && mine.some((m) => m.id === id)) editor.markSaved(id);
  }, [site, editDesignFor, dp.ftfLow, dp.unitSize, editor, mine]);
  const editorImport = useCallback((text: string, from: string) => {
    let json: unknown;
    try { json = JSON.parse(text); } catch (e) { setEditorNotice(`${from}: not valid JSON (${(e as Error).message})`); return; }
    const r = validateDesignFile(json);
    if (!r.ok) { setEditorNotice(`${from}: ${r.errors.slice(0, 3).join('; ')}`); return; }
    setEditorNotice(null);
    editor.set({ ...editDesignOf(r.file.name, 'import', [], r.file.unitSize ?? dp.unitSize, r.file.basementParking), bands: editBandsOf(toLocalBands(r.file, frame).bands) }, `Import ${r.file.name}`);
  }, [editor, dp.unitSize, frame]);
  const saveEdit = useCallback(() => {
    const d = editor.design, sess = editor.session;
    if (!d || !sess) return;
    const file = fromLocalBands(d.bands.map(({ auto: _a, ...b }) => b), plotLocal, frame, {
      name: d.name.trim() || 'My design', source: d.from.startsWith('preset:') ? `editor (from ${d.from})` : 'editor', use: options.use, unitSize: d.unitSize, basementParking: d.basementParking,
    });
    const existing = sess.savedId && mine.some((m) => m.id === sess.savedId) ? sess.savedId : null;
    const id = existing ?? nextId(mine);
    setMine((all) => (existing ? all.map((m) => (m.id === id ? { ...m, file } : m)) : [...all, { id, plot: plotHashOf(plot), file, added: new Date().toISOString() }]));
    editor.markSaved(id);
  }, [editor, plotLocal, frame, options.use, mine, plot]);
  const closeEditor = useCallback(() => {
    const id = editor.session?.savedId ?? null;
    editor.close();
    if (id) { setSelected(id); setShowDesigns(true); }
  }, [editor]);
  // the selected band's outline on the map: re-placed when the band or its outline changes from the panel, not from a drag
  const edBand = editor.session && editor.session.step === 2 && editor.session.band !== null ? editor.design?.bands[editor.session.band] ?? null : null;
  const fromMap = useRef<unknown>(null);
  const [bandTok, setBandTok] = useState(0);
  useEffect(() => { if (edBand && edBand.outline !== fromMap.current) setBandTok((t) => t + 1); }, [edBand?.outline, editor.session?.band]); // eslint-disable-line react-hooks/exhaustive-deps
  const bandEdit = useMemo(() => (edBand ? { ring: edBand.outline.map((p) => frame.toLngLat(p as [number, number])), token: bandTok } : null), [bandTok, edBand?.outline]); // eslint-disable-line react-hooks/exhaustive-deps
  // (the ring always follows the band, so the map never gets a stale outline; the token says when to reload it)
  const edRef = useRef(editor);
  edRef.current = editor;
  const edLive = useRef<{ fails: string[]; status: string } | null>(null);
  edLive.current = editView ? { fails: editView.d.checklist.filter((r) => r.status === 'fail').map((r) => r.id), status: editView.v.status } : null;
  const dragAt = useRef(0);
  const pendingRing = useRef<LngLat[] | null>(null);
  const onBandChange = useCallback((ring: LngLat[]) => {
    pendingRing.current = ring;
    const flush = () => {
      const ed = edRef.current, r = pendingRing.current;
      pendingRing.current = null;
      if (!r || !ed.design || ed.session?.band == null) return;
      const local = r.map((p) => frame.toLocal(p)) as [number, number][];
      if (validOutline(local)) return; // terra-draw already refuses self-crossing edits
      // the map echoes an outline it was given (rounded to ~1 mm): that is not an edit
      const cur = ed.design.bands[ed.session.band]?.outline;
      if (cur && cur.length === local.length && cur.every((q, i) => Math.abs(q[0] - local[i][0]) < 0.01 && Math.abs(q[1] - local[i][1]) < 0.01)) return;
      fromMap.current = local;
      const now = performance.now();
      const merge = now - dragAt.current < 600; // one undo step per drag
      dragAt.current = now;
      ed.set(updateBand(ed.design, ed.session.band, { outline: local }), { label: `Edit outline of ${ed.design.bands[ed.session.band]?.name ?? 'band'}`, merge });
    };
    // at most every 100 ms while dragging, plus the last position
    if (performance.now() - dragAt.current > 100) flush();
    else setTimeout(() => { if (pendingRing.current) flush(); }, 110);
  }, [frame]);

  // ---- rotate tool (undo-bin-rotate spec §4): R in the editor turns the selection about its pivot, live; Enter/click
  // confirms (one undo step), Esc/right-click puts it back (no step)
  const [rot, dispatchRot] = useReducer(rotateReducer, ROTATE_IDLE);
  const rotBase = useRef<{ d: EditDesign; sel: number | 'all'; pivot: Vec2 } | null>(null);
  const rotCursor = useRef<Vec2 | null>(null);
  const startRotate = useCallback(() => {
    const ed = edRef.current;
    if (!ed.session || !ed.design?.bands.length || rot.mode === 'rotating') return;
    const sel = selectionOf(ed.session);
    const pivot = pivotOf(ed.design, sel);
    rotBase.current = { d: ed.design, sel, pivot };
    dispatchRot({ type: 'start', sel, bearing: rotCursor.current ? bearingOf(rotCursor.current, pivot) : null });
  }, [rot.mode]);
  const onRotatePointer = useCallback((p: LngLat, shift: boolean) => {
    const b = rotBase.current;
    const q = frame.toLocal(p) as Vec2;
    rotCursor.current = q;
    if (!b) return;
    dispatchRot({ type: 'pointer', bearing: bearingOf(q, b.pivot) });
    dispatchRot({ type: 'shift', on: shift });
  }, [frame]);
  const rotAngle = rot.mode === 'rotating' ? angleOf(rot) : 0;
  // live preview: replace the present step (no new step), at most every 100 ms
  const rotLast = useRef(0);
  useEffect(() => {
    const b = rotBase.current, ed = edRef.current;
    if (!b || !ed.session) return;
    if (rot.mode === 'rotating') {
      const now = performance.now();
      const apply = () => { rotLast.current = performance.now(); edRef.current.set(rotateBands(b.d, b.sel, angleOf(rotLive.current), b.pivot), { merge: true }); };
      if (now - rotLast.current >= 100) apply();
      else { const t = setTimeout(() => { if (rotLive.current.mode === 'rotating') apply(); }, 100 - (now - rotLast.current)); return () => clearTimeout(t); }
    } else if (rot.mode === 'confirmed') {
      const a = angleOf(rot);
      const turned = rotateBands(b.d, b.sel, a, b.pivot);
      const bad = turned.bands.map((x) => validOutline(x.outline as Vec2[])).find(Boolean);
      ed.set(b.d, { merge: true });
      if (a && !bad) ed.set(turned, `Rotate ${b.sel === 'all' ? 'building' : b.d.bands[b.sel]?.name ?? 'band'} ${angleLabel(a)}`);
      else if (bad) toast.show(`Rotation not applied: ${bad}`);
      rotBase.current = null;
      dispatchRot({ type: 'reset' });
    }
  }, [rot]); // eslint-disable-line react-hooks/exhaustive-deps
  const cancelRotate = useCallback(() => {
    const b = rotBase.current;
    if (b) edRef.current.set(b.d, { merge: true });
    rotBase.current = null;
    dispatchRot({ type: 'cancel' });
  }, []);
  const rotLive = useRef(rot);
  rotLive.current = rot;
  // leaving the editor ends a rotation (cancelled)
  useEffect(() => { if (!editor.session && rotLive.current.mode === 'rotating') { rotBase.current = null; dispatchRot({ type: 'reset' }); } }, [editor.session]);
  const rotateOverlay = useMemo(() => {
    const b = rotBase.current;
    if (rot.mode !== 'rotating' || !b) return null;
    const ll = (q: Vec2) => frame.toLngLat(q);
    const turned = rotateBands(b.d, b.sel, rotAngle, b.pivot);
    const feats: Feature[] = turned.bands.filter((_, i) => b.sel === 'all' || b.sel === i)
      .map((x) => ({ type: 'Feature', properties: { kind: 'outline' }, geometry: { type: 'LineString', coordinates: [...x.outline, x.outline[0]].map((q) => ll(q as Vec2)) } }));
    feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: ll(b.pivot) } });
    const cur = rotCursor.current;
    const r = cur ? Math.max(4, Math.hypot(cur[0] - b.pivot[0], cur[1] - b.pivot[1])) : 12;
    const a0 = rot.start ?? 0;
    if (cur) feats.push({ type: 'Feature', properties: { kind: 'guide' }, geometry: { type: 'LineString', coordinates: [ll(b.pivot), ll(cur)] } });
    const n = Math.max(2, Math.ceil(Math.abs(rotAngle) / 3));
    const arc: LngLat[] = [];
    for (let k = 0; k <= n; k++) { const t = ((a0 + (rotAngle * k) / n) * Math.PI) / 180; arc.push(ll([b.pivot[0] + r * 0.6 * Math.cos(t), b.pivot[1] + r * 0.6 * Math.sin(t)])); }
    feats.push({ type: 'Feature', properties: { kind: 'arc' }, geometry: { type: 'LineString', coordinates: arc } });
    return { overlay: { type: 'FeatureCollection', features: feats } as FeatureCollection, label: angleLabel(rotAngle), labelAt: ll(cur ?? b.pivot) };
  }, [rot, rotAngle, frame]);

  // ---- undo / redo: the editor's history while it is open, the plot and settings otherwise (spec §2.4)
  const undoWork = useCallback((dir: 'undo' | 'redo') => {
    const label = dir === 'undo' ? work.undoLabel : work.redoLabel;
    const before = work.state.plot;
    const s = dir === 'undo' ? work.undo() : work.redo();
    if (!s) return;
    // put the plot back on the map without moving the camera; the map's echo is ignored (same ring)
    if (!sameRing(s.plot, before)) setLoad((l) => ({ ring: s.plot, token: l.token + 1, fit: false }));
    setPlotError(null);
    toast.show(`${dir === 'undo' ? 'Undid' : 'Redid'}: ${label?.toLowerCase() ?? 'change'}`);
  }, [work, toast]);
  const keyCtx = useRef({ editorOpen: false, drawing: false, rotating: false });
  keyCtx.current = { editorOpen: !!editor.session, drawing: drawState === 'drawing', rotating: rot.mode === 'rotating' };
  const keyActs = useRef({ undoWork, editor, startRotate, cancelRotate });
  keyActs.current = { undoWork, editor, startRotate, cancelRotate };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (keyCtx.current.rotating) {
        // rotate mode owns the keyboard: digits, minus, Backspace, Enter, Esc, Shift
        if (e.key === 'Shift') { dispatchRot({ type: 'shift', on: true }); return; }
        if (e.key === 'Escape') { e.preventDefault(); keyActs.current.cancelRotate(); return; }
        if (!e.metaKey && !e.ctrlKey && !e.altKey && /^([0-9.\-]|Enter|Backspace)$/.test(e.key)) { e.preventDefault(); dispatchRot({ type: 'key', key: e.key }); return; }
        return;
      }
      const a = routeKey(e, keyCtx.current);
      if (a === 'rotate') { e.preventDefault(); keyActs.current.startRotate(); return; }
      if (a === 'selectAll') { e.preventDefault(); keyActs.current.editor.selectWhole(); return; }
      if (a !== 'undo' && a !== 'redo') return;
      e.preventDefault();
      const { undoWork: u, editor: ed } = keyActs.current;
      if (keyCtx.current.editorOpen) (a === 'undo' ? ed.undo : ed.redo)();
      else u(a);
    };
    const up = (e: KeyboardEvent) => { if (e.key === 'Shift' && keyCtx.current.rotating) dispatchRot({ type: 'shift', on: false }); };
    window.addEventListener('keydown', k);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('keyup', up); };
  }, []);

  const onDropFile = useCallback(async (f: File) => {
    const text = await f.text();
    if (/\.json$/i.test(f.name) && /"format"\s*:\s*"bkk-design"/.test(text)) { importDesignText(text, f.name, true); return; }
    const r = parsePlotFile(f.name, text);
    setImportMsg(importMessage(r, f.name));
    if (r.ring) placeImported(r.ring);
  }, [placeImported, importDesignText]);

  // ---- keep the URL in step with the state, so the address bar is always a shareable link
  const shareQuery = useMemo(
    () => encodeShare({ plot, edge: edgeOverride, w: wOverride, options, dp, sel: selected, view }),
    [plot, edgeOverride, wOverride, options, dp, selected, view],
  );
  useEffect(() => {
    const t = setTimeout(() => history.replaceState(null, '', location.pathname + shareQuery), 300);
    return () => clearTimeout(t);
  }, [shareQuery]);
  const shareUrl = typeof location !== 'undefined' ? location.origin + location.pathname + shareQuery : shareQuery;

  const stamp = () => new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const onCopy = useCallback(async () => {
    try { await navigator.clipboard.writeText(shareUrl); }
    catch {
      // no blocking dialog: the address bar always holds the same link
      toast.show('Couldn’t copy automatically: the address bar holds the link, copy it from there.');
      return;
    }
    // a design saved only in this browser isn't in the link: say so, and offer its file (spec §10.1)
    const local = [selected, compare].find((id) => isLocalOnly(id) && library.some((e) => e.id === id));
    if (local) {
      const name = library.find((e) => e.id === local)?.name ?? 'this design';
      toast.show(`Link copied. “${name}” is saved only in this browser: the link opens the plot and settings, not this design. To share the design, send its file.`,
        { label: 'Download design', run: () => downloadDesign(local) }, 12000);
    }
  }, [shareUrl, selected, compare, library, toast, downloadDesign]);
  // the recipient's side: a link to someone else's saved design (spec §10.1)
  useEffect(() => {
    const sel = URL0.sel;
    if (!isLocalOnly(sel)) return;
    const m = mine.find((x) => x.id === sel);
    if (!m) setLinkError('This link points at a design saved in someone else’s browser. Ask them for the design file and import it (Import → Design).');
    else if (inBin(m)) setLinkError(`The linked design “${m.file.name}” is in your bin: restore it from the bin under the design list.`);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onGLB = useCallback(async () => {
    if (!site) throw new Error('no plot');
    download(await exportGLB({ site, frame, plot, designA: slotA, designB: slotB, buildings, hiddenBuildingIds }), `plot-${stamp()}.glb`);
  }, [site, frame, plot, slotA, slotB, buildings, hiddenBuildingIds]);
  const onCSV = useCallback(() => {
    if (!site) throw new Error('no plot');
    download(exportCSV({ site, plot, designA: slotA, designB: slotB, zone: zone?.zone ?? null, sources: Object.fromEntries(mine.map((m) => [m.id, m.file.source])), roadName: roadLabel, wSource: wOverride !== null ? 'user value' : estimate ? `estimated (${estimate.detail})` : 'default', computed, shareUrl }), `plot-${stamp()}.csv`);
  }, [site, plot, slotA, slotB, zone, mine, roadLabel, wOverride, estimate, computed, shareUrl]);

  // ---- onboarding: one typed control surface for the tour, the guide and the test scripts
  // no WebGL → no map (MapView shows a message): the welcome card and the tour, which play on the map, are skipped
  const [webgl] = useState(hasWebGL);
  const ob = useOnboarding(webgl);
  const mapApi = useRef<MapApi | null>(null);
  const live = useRef({ wOverride, selected, view, showSky, showDesigns, showLabels, planView, options, site, viewA, viewB, roadLabel, wEstimated, dataReady: false });
  live.current = { wOverride, selected, view, showSky, showDesigns, showLabels, planView, options, site, viewA, viewB, roadLabel, wEstimated, dataReady: !!buildings && roads.length > 0 && zoning.length > 0 };
  const controls = useMemo<Controls>(() => ({
    get map() {
      if (!mapApi.current) throw new Error('map not ready');
      return mapApi.current;
    },
    ready: () => { const l = live.current; return !!mapApi.current && l.dataReady && !!l.site && !!l.viewA && !!l.viewB; },
    setW: (w) => silently((s) => ({ ...s, wOverride: w })),
    select: selectDesign,
    setView,
    setShow: (s) => {
      if (s.showSky !== undefined) setShowSky(s.showSky);
      if (s.showDesigns !== undefined) setShowDesigns(s.showDesigns);
      if (s.showLabels !== undefined) setShowLabels(s.showLabels);
    },
    setOrbit,
    setPlanView,
    setOptions: (o) => silently((s) => ({ ...s, options: o })),
    openGallery: (open) => setGalleryOpen(open),
    openGuide: (entry) => (entry === false ? closeGuide() : openGuide(entry ?? null)),
    openImport: (open) => { const d = document.querySelector<HTMLDetailsElement>('details.import'); if (d) d.open = open; },
    snapshot: () => {
      const l = live.current;
      return { w: l.wOverride, selected: l.selected, view: l.view, showSky: l.showSky, showDesigns: l.showDesigns, showLabels: l.showLabels, planView: l.planView, options: l.options };
    },
    restore: (s) => {
      silently((w) => ({ ...w, wOverride: s.w, options: s.options })); setSelected(s.selected); setView(s.view); setShowSky(s.showSky); setShowDesigns(s.showDesigns);
      setShowLabels(s.showLabels); setPlanView(s.planView); setOrbit(false);
    },
    read: () => { const l = live.current; return { site: l.site, A: l.viewA, B: l.viewB, roadName: l.roadLabel, wEstimated: l.wEstimated }; },
    settle: () => nextFrames(3),
  }), [selectDesign, silently]);
  const watch: Watch = useMemo(() => {
    const { use: _u, nearStation: _n, ...rest } = options;
    return { use: options.use, plotKey: plotKeyOf(plot as [number, number][]), w: W, selected, assumptionsKey: JSON.stringify(rest) };
  }, [options, plot, W, selected]);

  // dev-only hook for scripted checks (headless screenshots): window.__gm.preset('street') etc.
  const libLive = useRef({ library, designFileOf, mine });
  const showLive = useRef(showZoneAreas);
  showLive.current = showZoneAreas;
  libLive.current = { library, designFileOf, mine };
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __gm: unknown }).__gm = {
      preset, select: selectDesign, setW: setWOverride, setView, setShowDesigns, setShowSky, setShowLabels, setDp, setOrbit, setPlanView, setOptions, placeImported, controls, ob,
      compare: compareDesign,
      library: () => libLive.current.library.map((e) => ({ id: e.id, source: e.source, family: e.family, status: e.view?.v.status ?? 'na', regime: e.view?.d.regime ?? null, gfa: e.view?.d.countedGfa ?? 0, floors: e.view?.d.floors.length ?? 0, fails: e.view?.d.checklist.filter((r) => r.status === 'fail').map((r) => `${r.id}: ${r.actual}`) ?? [], headline: e.view?.v.headline ?? '' })),
      designFile: (id: string) => libLive.current.designFileOf(id),
      mine: () => libLive.current.mine,
      editor: () => ({ session: edRef.current.session, design: edRef.current.design, view: edLive.current, undoLabel: edRef.current.undoLabel, steps: edRef.current.session?.h.past.length ?? 0, select: (i: number) => edRef.current.selectBand(i) }),
      toLngLat: (q: [number, number]) => frame.toLngLat(q),
      zoneAreas: () => ({ shown: showLive.current, fill: mapApi.current?.layerShown('zone-areas-fill') ?? false, line: mapApi.current?.layerShown('zone-areas-line') ?? false }),
      work: () => ({ plot: workLive.current.state.plot, w: workLive.current.state.wOverride, edge: workLive.current.state.edgeOverride, steps: workLive.current.h.past.length, labels: [...workLive.current.h.past, workLive.current.h.present].map((x) => `${x.label}@${Math.round(x.at)}`), undoLabel: workLive.current.undoLabel, redoLabel: workLive.current.redoLabel }),
    };
  }, [preset, selectDesign, compareDesign, placeImported, controls, ob, frame, setDp]);

  return (
    <GuideProvider value={{ ix: GUIDE_INDEX, computed, open: openGuide }}>
    <div
      className="app"
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
      onDrop={(e) => { const f = e.dataTransfer.files?.[0]; if (f) { e.preventDefault(); void onDropFile(f); } }}
    >
      <MapView
        frame={frame}
        center={CENTER}
        initialPlot={initialPlot}
        load={load}
        drawToken={drawToken}
        fitToken={fitToken}
        plot={plot}
        onPlotChange={onPlotChange}
        onPlotGestureEnd={onMapGestureEnd}
        onPlotGestureStart={onMapGestureStart}
        onEdgeClick={(e) => setEdgeOverride(e)}
        onDrawState={setDrawState}
        buildings={buildings}
        hiddenBuildingIds={hiddenBuildingIds}
        site={site}
        designA={drawA}
        designB={drawB}
        selected={editView ? 'edit' : selected}
        onSelectDesign={(id) => { if (!editor.session) selectDesign(id); }}
        bandEdit={rot.mode === 'rotating' ? null : bandEdit}
        onBandChange={onBandChange}
        plotLocked={!!editor.session}
        rotate={rotateOverlay}
        onRotatePointer={onRotatePointer}
        onRotateEnd={(ok) => (ok ? dispatchRot({ type: 'confirm' }) : cancelRotate())}
        zoning={zoning}
        areasZone={Y10}
        showZoneAreas={showZoneAreas}
        governingRoad={governingRoad}
        roadLabel={roadLabel ?? 'no road found'}
        wEstimated={wEstimated}
        camera={camera}
        visibility={visibility}
        planView={planView}
        orbit={orbit}
        onOrbitStop={() => setOrbit(false)}
        apiRef={mapApi}
        webgl={webgl}
      />
      {editor.session && site ? (
        <Editor site={site} ed={editor} view={editView} starts={library} options={options} onOptions={setOptions}
          onStartPreset={(id) => { const d = editDesignFor(id); if (d) editor.set(d, `Start from ${d.name.replace(/ \(my copy\)$/, '')}`); }}
          onStartBlank={() => editor.set(blankDesign(site, dp.ftfLow, dp.unitSize), 'Start from a blank')}
          onImportText={editorImport} onSave={saveEdit} onDiscard={closeEditor} notice={editorNotice} onNotice={() => setEditorNotice(null)}
          rotating={rot.mode === 'rotating' ? rotAngle : null} onRotateKey={startRotate} />
      ) : (
      <Panel
        site={site}
        zone={zone}
        plotError={[linkError, plotError, designError].filter(Boolean).join(' ') || null}
        loadError={loadError}
        candidates={candidates}
        frontEdge={frontEdge}
        autoFront={autoFront}
        edgeIsAuto={edgeOverride === null}
        onEdge={(e) => setEdgeOverride(e)}
        onEdgeAuto={() => setEdgeOverride(null)}
        estimate={estimate}
        roadName={roadLabel}
        roadClass={frontCand?.road.props.highway ?? null}
        roadDist={frontCand?.distance ?? null}
        W={W}
        wIsUser={wOverride !== null}
        onW={setWOverride}
        onWReset={() => setWOverride(null)}
        options={options}
        onOptions={setOptions}
        view={view}
        onView={setView}
        showSky={showSky}
        onShowSky={setShowSky}
        showDesigns={showDesigns}
        onShowDesigns={setShowDesigns}
        showLabels={showLabels}
        onShowLabels={setShowLabels}
        onPreset={preset}
        cameraPreset={camera.token > 0 ? camera.preset : null}
        selected={selected}
        onSelect={selectDesign}
        planView={planView}
        orbit={orbit}
        onOrbit={(v: boolean) => { setOrbit(v); if (v) setPlanView(false); }}
        onPlanView={setPlanView}
        drawState={drawState}
        onDraw={() => setDrawToken((t) => t + 1)}
        onFit={() => setFitToken((t) => t + 1)}
        outsideData={outsideData}
        onReset={() => { setImportMsg(null); placeImported(DEFAULT_PLOT, 'Reset plot'); }}
        computed={computed}
        designA={viewA}
        designB={viewB}
        library={library}
        pinned={pinned}
        compare={compare}
        onCompare={compareDesign}
        onDownloadDesign={downloadDesign}
        onRenameMine={renameMine}
        onDeleteMine={deleteMine}
        binSlot={<Bin items={binItems} onRestore={(id) => { setMine((all) => untrashDesign(all, id)); toast.show(`Restored “${mine.find((m) => m.id === id)?.file.name ?? 'design'}”.`); }}
          onDeleteForever={(id) => setMine((all) => deleteForever(all, id))} onEmpty={() => setMine((all) => all.filter((m) => !(inBin(m) && m.plot === plotHash)))} />}
        earlierSlot={earlierItems.length ? <EarlierShape items={earlierItems} onCheckHere={checkHere} onOpenPlot={openPlotOf} /> : null}
        onOpenGallery={() => setGalleryOpen(true)}
        dp={dp}
        onDp={setDp}
        importSlot={<PlotImport onImport={placeImported} msg={importMsg} setMsg={setImportMsg} onDesignText={importDesignText} designMsg={designMsg} />}
        exportSlot={<ShareExport onCopy={onCopy} onGLB={onGLB} onCSV={onCSV} />}
        helpSlot={<HelpMenu ob={ob} onGuide={() => openGuide()} />}
        onOpenGuide={() => openGuide()}
        zoneCovered={!zone || zone.zone === DEFAULT_JURISDICTION.zone}
        zoneName={zone?.zone ? zoneLabel(zone.zone, zone.category) : null}
        move={move}
        showZoneAreas={showZoneAreas}
        onShowZoneAreas={onShowZoneAreas}
        onEdit={openEditor}
        undo={{ can: work.canUndo, label: work.undoLabel, run: () => undoWork('undo') }}
        redo={{ can: work.canRedo, label: work.redoLabel, run: () => undoWork('redo') }}
      />
      )}
      {site && library.length > 0 && !editor.session && ob.phase !== 'tour' && ob.phase !== 'welcome' && (
        <button className="gallery-fab" onClick={() => setGalleryOpen(true)} data-guide="gallery" title="See every design on this plot as a picture">
          <span className="gf-grid" aria-hidden>▦</span> Browse {library.length} designs
          <span className="gf-sub">{library.filter((e) => e.family !== 'lesson' && e.view?.v.status === 'pass').length} pass here</span>
        </button>
      )}
      {galleryOpen && site && (
        <Gallery entries={library} site={site} pinned={pinned} selected={selected} compare={compare}
          onPick={(id) => selectDesign(id)} onCompare={(id) => compareDesign(id)} onClose={() => setGalleryOpen(false)} onDesignText={importDesignText} />
      )}
      {guide.open && (
        <RuleGuide state={guide} onClose={closeGuide} onState={(s) => setGuide((g) => ({ ...g, ...s, nonce: g.nonce + 1 }))}
          header={`${GUIDE_INDEX.reg.name} · ${GUIDE_INDEX.reg.planName} · ${GUIDE_INDEX.reg.zone}: ${GUIDE_INDEX.reg.coverageNote}`} />
      )}
      <Onboarding ob={ob} c={controls} watch={watch} />
    </div>
    <Toast msg={toast.msg} onClose={toast.hide} />
    </GuideProvider>
  );
}
