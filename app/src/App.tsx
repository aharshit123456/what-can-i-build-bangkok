import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureCollection } from 'geojson';
import { MapView, type CameraPreset, type DesignId } from './map/MapView';
import { Panel } from './ui/Panel';
import { LocalFrame, type LngLat } from './geo/projection';
import { isSelfIntersecting, pointInRing } from './geo/polygon';
import { computeSite } from './engine/envelope';
import { designA, designB, type DesignParams } from './engine/designs';
import { explainRules } from './engine/explain';
import { designVerdict, type SiteContext } from './engine/verdict';
import { PROFILE } from './rules/y10';
import type { EngineOptions, SiteResult } from './engine/types';
import {
  buildingHeight, checkZone, estimateRoadWidth, projectRoads, rankFrontage,
  type RoadFeature, type ZoneFeature,
} from './data/site';
import type { DesignView, SceneVisibility } from './map/ThreeLayer';
import { DEFAULT_PLOT } from './defaultPlot';
import { decodeShare, encodeShare, type ViewMode } from './share';
import { MAX_VERTICES, parsePlotFile } from './geo/importPlot';
import { PlotImport, ShareExport, importMessage, type ImportMsg } from './ui/ImportExport';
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
    setDesignError(site && (!dA || !dB) ? `Design ${!dA ? 'A' : 'B'} could not be computed for this plot (engine error). Try simplifying the plot.` : null);
  }, [site, dA, dB]);
  const wEstimated = wOverride === null;
  const zone = useMemo(() => (zoning.length ? checkZone(plot, zoning) : null), [plot, zoning]);
  const ctx: SiteContext | undefined = useMemo(
    () => (zone ? { zone: zone.zone, supportedZone: PROFILE.zone, crossesBoundary: zone.crossesBoundary, otherZones: zone.otherZones, roadFound: !!frontCand } : undefined),
    [zone, frontCand],
  );
  const viewA: DesignView | null = useMemo(() => (site && dA ? { d: dA, v: designVerdict(dA, site, wEstimated, ctx) } : null), [site, dA, wEstimated, ctx]);
  const viewB: DesignView | null = useMemo(() => (site && dB ? { d: dB, v: designVerdict(dB, site, wEstimated, ctx) } : null), [site, dB, wEstimated, ctx]);
  const computed = useMemo(() => (site ? explainRules(site, { A: dA ?? undefined, B: dB ?? undefined }) : {}), [site, dA, dB]);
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
    () => ({ low: view !== 'HIGH', high: view !== 'LOW', sky: showSky, designA: showDesigns && view !== 'HIGH', designB: showDesigns && view !== 'LOW', labels: showLabels }),
    [view, showSky, showDesigns, showLabels],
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
    if (id) setShowDesigns(true);
  }, []);

  // ---- import a plot (paste / file / drop): replaces the drawn plot; frontage and W go back to auto
  const placeImported = useCallback((ring: LngLat[]) => {
    setLinkError(null);
    setEdgeOverride(null);
    setWOverride(null);
    setLoad((l) => ({ ring, token: l.token + 1 }));
  }, []);
  const onDropFile = useCallback(async (f: File) => {
    const r = parsePlotFile(f.name, await f.text());
    setImportMsg(importMessage(r, f.name));
    if (r.ring) placeImported(r.ring);
  }, [placeImported]);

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
    download(await exportGLB({ site, frame, plot, designA: viewA, designB: viewB, buildings, hiddenBuildingIds }), `plot-${stamp()}.glb`);
  }, [site, frame, plot, viewA, viewB, buildings, hiddenBuildingIds]);
  const onCSV = useCallback(() => {
    if (!site) throw new Error('no plot');
    download(exportCSV({ site, plot, designA: viewA, designB: viewB, zone: zone?.zone ?? null, roadName: roadLabel, wSource: wOverride !== null ? 'user value' : estimate ? `estimated (${estimate.detail})` : 'default', computed, shareUrl }), `plot-${stamp()}.csv`);
  }, [site, plot, viewA, viewB, zone, roadLabel, wOverride, estimate, computed, shareUrl]);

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
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __gm: unknown }).__gm = { preset, select: selectDesign, setW: setWOverride, setView, setShowDesigns, setShowSky, setShowLabels, setDp, setOrbit, setPlanView, setOptions, placeImported, controls, ob };
  }, [preset, selectDesign, placeImported, controls, ob]);

  return (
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
        designA={viewA}
        designB={viewB}
        selected={selected}
        onSelectDesign={selectDesign}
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
        dp={dp}
        onDp={setDp}
        importSlot={<PlotImport onImport={placeImported} msg={importMsg} setMsg={setImportMsg} />}
        exportSlot={<ShareExport onCopy={onCopy} onGLB={onGLB} onCSV={onCSV} />}
        helpSlot={<HelpMenu ob={ob} />}
      />
      <Onboarding ob={ob} c={controls} watch={watch} />
    </div>
  );
}
