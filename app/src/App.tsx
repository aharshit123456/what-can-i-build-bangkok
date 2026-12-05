import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureCollection } from 'geojson';
import { MapView, type CameraPreset, type DesignId } from './map/MapView';
import { Panel } from './ui/Panel';
import { LocalFrame, type LngLat } from './geo/projection';
import { isSelfIntersecting, pointInRing } from './geo/polygon';
import { computeSite } from './engine/envelope';
import { designA, designB, type DesignParams } from './engine/designs';
import { runPresetsSliced, bandsFromFloors, type PresetResult } from './design/presets';
import { loadAll, saveAll, nextId, plotHashOf, evaluateFile, type MyDesign } from './design/mine';
import { validateDesignFile, designFileName, type DesignFile } from './design/format';
import { fromLocalBands, lngLatOf, toLocalBands } from './design/convert';
import { Editor } from './editor/Editor';
import { useEditor } from './editor/useEditor';
import { blankDesign, editBandsOf, editDesignOf, evaluateEdit, updateBand, validOutline, type EditDesign } from './editor/editorState';
import { toBandSpecs } from './design/bands';
import { presetEntries, pinnedPair, rankEntries, type LibEntry } from './design/library';
import { explainRules } from './engine/explain';
import { designVerdict, type SiteContext } from './engine/verdict';
import type { EngineOptions, SiteResult } from './engine/types';
import {
  buildingHeight, checkZone, estimateRoadWidth, projectRoads, rankFrontage,
  type RoadFeature, type ZoneFeature,
} from './data/site';
import type { DesignView, SceneVisibility } from './map/ThreeLayer';
import { DEFAULT_PLOT } from './defaultPlot';
import { decodeShare, encodeShare, type ViewMode } from './share';
import { MAX_VERTICES, parsePlotFile } from './geo/importPlot';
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

export default function App() {
  const frame = useMemo(() => new LocalFrame(ORIGIN), []);
  const initialPlot = URL0.plot ?? DEFAULT_PLOT;
  const [plot, setPlot] = useState<LngLat[]>(initialPlot);
  const [plotError, setPlotError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(URL0.plotError);
  const [importMsg, setImportMsg] = useState<ImportMsg | null>(null);
  const [load, setLoad] = useState<{ ring: LngLat[]; token: number }>({ ring: initialPlot, token: 0 });
  const [edgeOverride, setEdgeOverride] = useState<number | null>(URL0.edge);
  const [wOverride, setWOverride] = useState<number | null>(URL0.w);
  const [options, setOptions] = useState<EngineOptions>(URL0.options);
  const [view, setView] = useState<ViewMode>(URL0.view);
  const [showSky, setShowSky] = useState(true);
  const [showDesigns, setShowDesigns] = useState(URL0.designs);
  const [showLabels, setShowLabels] = useState(true);
  const [selected, setSelected] = useState<DesignId | null>(URL0.sel);
  const [compare, setCompare] = useState<DesignId | null>(null);
  const [mine, setMine] = useState<MyDesign[]>(() => loadAll());
  const [designMsg, setDesignMsg] = useState<DesignMsg | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [guide, setGuide] = useState<GuideState>({ open: false, entry: null, tab: 'concepts', nonce: 0 });
  const openGuide = useCallback((entry: string | null = null, tab?: GuideTab) => {
    setGalleryOpen(false);
    setGuide((g) => ({ open: true, entry, nonce: g.nonce + 1, tab: tab ?? (entry ? (/^(OQ\s+)?R\d/i.test(entry) ? 'az' : 'concepts') : g.tab) }));
  }, []);
  const closeGuide = useCallback(() => setGuide((g) => ({ ...g, open: false })), []);
  const [camera, setCamera] = useState<{ preset: CameraPreset; token: number }>({ preset: URL0.cam ?? 'fit', token: URL0.cam ? 1 : 0 });
  const [dp, setDp] = useState<DesignParams>(URL0.dp);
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

  const onPlotChange = useCallback((ring: LngLat[]) => {
    if (ring.length > MAX_VERTICES) {
      setPlotError(`Plot has ${ring.length} vertices; the limit is ${MAX_VERTICES}. Keeping the last valid plot (the map may still show your edit; delete vertices or reset).`);
      return;
    }
    if (isSelfIntersecting(ring as [number, number][])) {
      setPlotError('Self-intersecting polygon rejected; keeping the last valid plot.');
      return;
    }
    setPlotError(null);
    setPlot((prev) => {
      if (prev.length !== ring.length) setEdgeOverride(null);
      return ring;
    });
  }, []);

  const plotLocal = useMemo(() => plot.map((p) => frame.toLocal(p)), [plot, frame]);
  const candidates = useMemo(() => rankFrontage(plotLocal, roadsLocal), [plotLocal, roadsLocal]);
  const frontEdge = edgeOverride !== null && edgeOverride < plot.length ? edgeOverride : candidates[0]?.edge ?? 0;
  const frontCand = candidates.find((c) => c.edge === frontEdge) ?? null;
  const estimate = frontCand ? estimateRoadWidth(frontCand.road.props) : null;
  const W = wOverride ?? estimate?.W ?? 6;

  // reset a manual W when the governing road changes
  const roadId = frontCand?.road.props.id ?? null;
  const lastRoad = useRef<string | null | undefined>(URL0.w !== null ? undefined : roadId);
  useEffect(() => {
    if (lastRoad.current === undefined) {
      // a W from the URL applies to the first governing road found
      if (roadId !== null) lastRoad.current = roadId;
      return;
    }
    if (lastRoad.current !== roadId) {
      lastRoad.current = roadId;
      setWOverride(null);
    }
  }, [roadId]);

  const site: SiteResult | null = useMemo(() => {
    try {
      return computeSite({ plot: plotLocal, frontEdge, roadWidth: W, options });
    } catch (e) {
      console.error(e);
      return null;
    }
  }, [plotLocal, frontEdge, W, options]);

  // A design that throws must not take the page down: the card shows the error instead.
  const [designError, setDesignError] = useState<string | null>(null);
  const safe = (f: () => ReturnType<typeof designA>) => { try { return f(); } catch (e) { console.error(e); return null; } };
  const dA = useMemo(() => (site ? safe(() => designA(site, dp)) : null), [site, dp]);
  const dB = useMemo(() => (site ? safe(() => designB(site, dp)) : null), [site, dp]);
  useEffect(() => {
    setDesignError(site && (!dA || !dB) ? `The ${!dA ? 'low-rise' : 'high-rise'} starter design could not be computed for this plot (engine error). Try simplifying the plot.` : null);
  }, [site, dA, dB]);
  const wEstimated = wOverride === null;
  const zone = useMemo(() => (zoning.length ? checkZone(plot, zoning) : null), [plot, zoning]);
  const ctx: SiteContext | undefined = useMemo(
    () => (zone ? { zone: zone.zone, supportedZone: DEFAULT_JURISDICTION.zone, crossesBoundary: zone.crossesBoundary, otherZones: zone.otherZones, roadFound: !!frontCand } : undefined),
    [zone, frontCand],
  );
  const viewA: DesignView | null = useMemo(() => (site && dA ? { d: dA, v: designVerdict(dA, site, wEstimated, ctx) } : null), [site, dA, wEstimated, ctx]);
  const viewB: DesignView | null = useMemo(() => (site && dB ? { d: dB, v: designVerdict(dB, site, wEstimated, ctx) } : null), [site, dB, wEstimated, ctx]);
  const computed = useMemo(() => (site ? explainRules(site, { A: dA ?? undefined, B: dB ?? undefined }) : {}), [site, dA, dB]);

  // ---- my designs (spec §4): stored per plot in localStorage, checked like presets
  useEffect(() => { saveAll(mine); }, [mine]);
  const plotHash = useMemo(() => plotHashOf(plot), [plot]);
  const mineChecked = useMemo(() => {
    if (!site) return [];
    return mine.filter((m) => m.plot === plotHash).map((m) => {
      try { const { d, note } = evaluateFile(site, frame, m.id, m.file, dp.unitSize); return { m, d: d as DesignResult | null, note, error: undefined as string | undefined }; }
      catch (e) { console.error(e); return { m, d: null, note: '', error: `could not be checked: ${(e as Error).message ?? e}` }; }
    });
  }, [site, frame, mine, plotHash, dp.unitSize]);

  // ---- starter library (spec §3): all presets checked without meshes, debounced 150 ms after an edit.
  // A and B come from the live designs above, so the pinned/tour designs are never stale.
  const [presetRes, setPresetRes] = useState<{ site: SiteResult; dp: DesignParams; res: PresetResult[] } | null>(null);
  useEffect(() => {
    if (!site) { setPresetRes(null); return; }
    let cancel = () => {};
    const t = setTimeout(() => {
      try { cancel = runPresetsSliced(site, dp, (res) => setPresetRes({ site, dp, res })); } catch (e) { console.error(e); }
    }, 150);
    return () => { clearTimeout(t); cancel(); };
  }, [site, dp]);
  const library: LibEntry[] = useMemo(() => {
    if (!site) return [];
    const res = presetRes && presetRes.site === site && presetRes.dp === dp ? presetRes.res : [];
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
  }, [site, dp, presetRes, dA, dB, wEstimated, ctx, mineChecked]);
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
  const placeImported = useCallback((ring: LngLat[]) => {
    setLinkError(null);
    setEdgeOverride(null);
    setWOverride(null);
    setLoad((l) => ({ ring, token: l.token + 1 }));
  }, []);
  // ---- design files: import (JSON) and export (spec §6.1, §1 "Export")
  const importDesign = useCallback((file: DesignFile, loadPlot: boolean, from: string) => {
    let target = plot;
    let loaded = false;
    if (loadPlot && file.plot) {
      const ll = lngLatOf(file);
      const ring = file.plot.map((p) => ll(p as [number, number]));
      // the same plot as now: keep it (re-placing it would reset the frontage and road width)
      if (plotHashOf(ring) !== plotHashOf(plot)) { target = ring; loaded = true; setImportMsg(null); placeImported(ring); }
    }
    const id = nextId(mine);
    setMine((all) => [...all, { id, plot: plotHashOf(target), file: { ...file, source: file.source || 'import:json' }, added: new Date().toISOString() }]);
    setSelected(id);
    setShowDesigns(true);
    setDesignMsg({ ok: true, text: `${from}: “${file.name}” added to My designs${loaded ? ' and its plot loaded (frontage and road width are estimated again: check them)' : ''}. It is checked below.` });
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
  const deleteMine = useCallback((id: string) => {
    setMine((all) => all.filter((m) => m.id !== id));
    setSelected((s) => (s === id ? null : s));
    setCompare((c) => (c === id ? null : c));
  }, []);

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
    editor.set({ ...editDesignOf(r.file.name, 'import', [], r.file.unitSize ?? dp.unitSize, r.file.basementParking), bands: editBandsOf(toLocalBands(r.file, frame).bands) });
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
  const bandEdit = useMemo(() => (edBand ? { ring: edBand.outline.map((p) => frame.toLngLat(p as [number, number])), token: bandTok } : null), [bandTok, !!edBand]); // eslint-disable-line react-hooks/exhaustive-deps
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
      fromMap.current = local;
      const now = performance.now();
      const merge = now - dragAt.current < 600; // one undo step per drag
      dragAt.current = now;
      ed.set(updateBand(ed.design, ed.session.band, { outline: local }), merge);
    };
    // at most every 100 ms while dragging, plus the last position
    if (performance.now() - dragAt.current > 100) flush();
    else setTimeout(() => { if (pendingRing.current) flush(); }, 110);
  }, [frame]);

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
    catch { window.prompt('Copy this link', shareUrl); }
  }, [shareUrl]);
  const onGLB = useCallback(async () => {
    if (!site) throw new Error('no plot');
    download(await exportGLB({ site, frame, plot, designA: slotA, designB: slotB, buildings, hiddenBuildingIds }), `plot-${stamp()}.glb`);
  }, [site, frame, plot, slotA, slotB, buildings, hiddenBuildingIds]);
  const onCSV = useCallback(() => {
    if (!site) throw new Error('no plot');
    download(exportCSV({ site, plot, designA: slotA, designB: slotB, zone: zone?.zone ?? null, sources: Object.fromEntries(mine.map((m) => [m.id, m.file.source])), roadName: roadLabel, wSource: wOverride !== null ? 'user value' : estimate ? `estimated (${estimate.detail})` : 'default', computed, shareUrl }), `plot-${stamp()}.csv`);
  }, [site, plot, slotA, slotB, zone, mine, roadLabel, wOverride, estimate, computed, shareUrl]);

  // ---- onboarding: one typed control surface for the tour, the guide and the test scripts
  const ob = useOnboarding();
  const mapApi = useRef<MapApi | null>(null);
  const live = useRef({ wOverride, selected, view, showSky, showDesigns, showLabels, planView, options, site, viewA, viewB, roadLabel, wEstimated, dataReady: false });
  live.current = { wOverride, selected, view, showSky, showDesigns, showLabels, planView, options, site, viewA, viewB, roadLabel, wEstimated, dataReady: !!buildings && roads.length > 0 && zoning.length > 0 };
  const controls = useMemo<Controls>(() => ({
    get map() {
      if (!mapApi.current) throw new Error('map not ready');
      return mapApi.current;
    },
    ready: () => { const l = live.current; return !!mapApi.current && l.dataReady && !!l.site && !!l.viewA && !!l.viewB; },
    setW: setWOverride,
    select: selectDesign,
    setView,
    setShow: (s) => {
      if (s.showSky !== undefined) setShowSky(s.showSky);
      if (s.showDesigns !== undefined) setShowDesigns(s.showDesigns);
      if (s.showLabels !== undefined) setShowLabels(s.showLabels);
    },
    setOrbit,
    setPlanView,
    setOptions,
    openGallery: (open) => setGalleryOpen(open),
    openGuide: (entry) => (entry === false ? closeGuide() : openGuide(entry ?? null)),
    openImport: (open) => { const d = document.querySelector<HTMLDetailsElement>('details.import'); if (d) d.open = open; },
    snapshot: () => {
      const l = live.current;
      return { w: l.wOverride, selected: l.selected, view: l.view, showSky: l.showSky, showDesigns: l.showDesigns, showLabels: l.showLabels, planView: l.planView, options: l.options };
    },
    restore: (s) => {
      setWOverride(s.w); setSelected(s.selected); setView(s.view); setShowSky(s.showSky); setShowDesigns(s.showDesigns);
      setShowLabels(s.showLabels); setPlanView(s.planView); setOptions(s.options); setOrbit(false);
    },
    read: () => { const l = live.current; return { site: l.site, A: l.viewA, B: l.viewB, roadName: l.roadLabel, wEstimated: l.wEstimated }; },
    settle: () => nextFrames(3),
  }), [selectDesign]);
  const watch: Watch = useMemo(() => {
    const { use: _u, nearStation: _n, ...rest } = options;
    return { use: options.use, plotKey: plotKeyOf(plot as [number, number][]), w: W, selected, assumptionsKey: JSON.stringify(rest) };
  }, [options, plot, W, selected]);

  // dev-only hook for scripted checks (headless screenshots): window.__gm.preset('street') etc.
  const libLive = useRef({ library, designFileOf, mine });
  libLive.current = { library, designFileOf, mine };
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __gm: unknown }).__gm = {
      preset, select: selectDesign, setW: setWOverride, setView, setShowDesigns, setShowSky, setShowLabels, setDp, setOrbit, setPlanView, setOptions, placeImported, controls, ob,
      compare: compareDesign,
      library: () => libLive.current.library.map((e) => ({ id: e.id, source: e.source, family: e.family, status: e.view?.v.status ?? 'na', regime: e.view?.d.regime ?? null, gfa: e.view?.d.countedGfa ?? 0, floors: e.view?.d.floors.length ?? 0, fails: e.view?.d.checklist.filter((r) => r.status === 'fail').map((r) => `${r.id}: ${r.actual}`) ?? [], headline: e.view?.v.headline ?? '' })),
      designFile: (id: string) => libLive.current.designFileOf(id),
      mine: () => libLive.current.mine,
      editor: () => ({ session: edRef.current.session, design: edRef.current.design, view: edLive.current }),
      toLngLat: (q: [number, number]) => frame.toLngLat(q),
    };
  }, [preset, selectDesign, compareDesign, placeImported, controls, ob, frame]);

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
        onEdgeClick={(e) => setEdgeOverride(e)}
        onDrawState={setDrawState}
        buildings={buildings}
        hiddenBuildingIds={hiddenBuildingIds}
        site={site}
        designA={drawA}
        designB={drawB}
        selected={editView ? 'edit' : selected}
        onSelectDesign={(id) => { if (!editor.session) selectDesign(id); }}
        bandEdit={bandEdit}
        onBandChange={onBandChange}
        governingRoad={governingRoad}
        roadLabel={roadLabel ?? 'no road found'}
        wEstimated={wEstimated}
        camera={camera}
        visibility={visibility}
        planView={planView}
        orbit={orbit}
        onOrbitStop={() => setOrbit(false)}
        apiRef={mapApi}
      />
      {editor.session && site ? (
        <Editor site={site} ed={editor} view={editView} starts={library} options={options} onOptions={setOptions}
          onStartPreset={(id) => { const d = editDesignFor(id); if (d) editor.set(d); }}
          onStartBlank={() => editor.set(blankDesign(site, dp.ftfLow, dp.unitSize))}
          onImportText={editorImport} onSave={saveEdit} onDiscard={closeEditor} notice={editorNotice} onNotice={() => setEditorNotice(null)} />
      ) : (
      <Panel
        site={site}
        zone={zone}
        plotError={[linkError, plotError, designError].filter(Boolean).join(' ') || null}
        loadError={loadError}
        candidates={candidates}
        frontEdge={frontEdge}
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
        onReset={() => { setImportMsg(null); placeImported(DEFAULT_PLOT); }}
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
        onOpenGallery={() => setGalleryOpen(true)}
        dp={dp}
        onDp={setDp}
        importSlot={<PlotImport onImport={placeImported} msg={importMsg} setMsg={setImportMsg} onDesignText={importDesignText} designMsg={designMsg} />}
        exportSlot={<ShareExport onCopy={onCopy} onGLB={onGLB} onCSV={onCSV} />}
        helpSlot={<HelpMenu ob={ob} onGuide={() => openGuide()} />}
        onOpenGuide={() => openGuide()}
        zoneCovered={!zone || zone.zone === DEFAULT_JURISDICTION.zone}
        zoneName={zone?.zone ?? null}
        onEdit={openEditor}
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
    </GuideProvider>
  );
}
