import { useState, type ReactNode } from 'react';
import { roadPrompt } from './roadPrompt';
import type { SiteResult, EngineOptions, RegimeResult } from '../engine/types';
import type { DesignParams, CheckRow, OpenSpaceBreakdown } from '../engine/designs';
import { SCENE_COLORS, type DesignView } from '../map/ThreeLayer';
import type { CameraPreset, DesignId } from '../map/MapView';
import { PLANT_BOX_HEIGHT } from '../map/massing';
import { Y10 } from '../rules/y10';
import { fmt } from '../engine/limits';
import { RULES, RULE_COLORS, PROFILE, type RuleDef } from '../rules/y10';
import { USES, USE_ORDER, type BuildingUse } from '../rules/uses';
import type { AutoFrontage, FrontageCandidate, WidthEstimate, ZoneCheck } from '../data/site';
import { roadName } from '../data/site';
import { zoneLabel } from '../data/zoneLabel';
import type { ViewMode } from '../App';
import { VERDICT_WORDS, type LibEntry, type Pinned } from '../design/library';
import { LibraryList, CompareDiff } from './Library';
import { RuleChip, WithChips, useGuide } from './RuleGuide';
import { CONFIDENCE_WORDS } from '../regulation/types';

interface Props {
  site: SiteResult | null;
  zone: ZoneCheck | null;
  plotError: string | null;
  loadError: string | null;
  candidates: FrontageCandidate[];
  /** why the automatic frontage is what it is (nearest road, or the wider road of a corner plot) */
  autoFront?: AutoFrontage | null;
  frontEdge: number;
  edgeIsAuto: boolean;
  onEdge: (e: number) => void;
  onEdgeAuto: () => void;
  estimate: WidthEstimate | null;
  roadName: string | null;
  roadClass: string | null;
  roadDist: number | null;
  W: number;
  wIsUser: boolean;
  onW: (w: number) => void;
  onWReset: () => void;
  options: EngineOptions;
  onOptions: (o: EngineOptions) => void;
  view: ViewMode;
  onView: (v: ViewMode) => void;
  showSky: boolean;
  onShowSky: (b: boolean) => void;
  showDesigns: boolean;
  onShowDesigns: (b: boolean) => void;
  showLabels: boolean;
  onShowLabels: (b: boolean) => void;
  onPreset: (p: CameraPreset) => void;
  cameraPreset: CameraPreset | null;
  selected: DesignId | null;
  onSelect: (id: DesignId | null) => void;
  planView: boolean;
  orbit: boolean;
  onOrbit: (v: boolean) => void;
  onPlanView: (b: boolean) => void;
  drawState: string;
  onDraw: () => void;
  onFit: () => void;
  outsideData: boolean;
  onReset: () => void;
  computed: Record<string, string>;
  designA: DesignView | null;
  designB: DesignView | null;
  library: LibEntry[];
  pinned: Pinned;
  compare: DesignId | null;
  onCompare: (id: DesignId | null) => void;
  onDownloadDesign: (id: string) => void;
  onRenameMine: (id: string, name: string) => void;
  onDeleteMine: (id: string) => void;
  /** deleted designs of this plot (the bin) */
  binSlot?: ReactNode;
  /** designs saved for an earlier shape of this plot (spec §10.2), shown at the end of My designs; null when there are none */
  earlierSlot?: ReactNode;
  onOpenGuide: () => void;
  /** open the guided editor on a copy of a design (a design of yours: on the design itself), or blank */
  onEdit: (id: string | null) => void;
  undo: { can: boolean; label: string | null; run: () => void };
  redo: { can: boolean; label: string | null; run: () => void };
  /** the plot's zone has researched rules (or there is no zone check yet) */
  zoneCovered: boolean;
  /** the plot's zone in plain words ("ย.9 · high-density residential") */
  zoneName: string | null;
  /** plot outside ย.10 (or across a boundary: 'zone') or outside the mapped area ('data'): move it; the last move's result */
  move: { kind: 'zone' | 'data' | null; note: { kind: 'moved' | 'tooLarge'; text: string } | null; run: () => void };
  showZoneAreas: boolean;
  onShowZoneAreas: (b: boolean) => void;
  onOpenGallery: () => void;
  dp: DesignParams;
  onDp: (d: DesignParams) => void;
  importSlot?: ReactNode;
  exportSlot?: ReactNode;
  helpSlot?: ReactNode;
}

const m2 = (x: number) => `${fmt(x)} m²`;

function Section({ title, children, guide }: { title: string; children: ReactNode; guide?: string }) {
  return (
    <section data-guide={guide}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function wTier(W: number): { text: string; cls: string } {
  if (W < 10) return { text: 'Road under 10 m: build at least 6 m from the road centreline (B1). No high-rise (H1).', cls: 'bad' };
  if (W < 18) return { text: 'Road 10–18 m: road setback W/10 (B1). High-rise allowed up to 30,000 m² of floor (H1).', cls: 'ok' };
  if (W <= 20) return { text: 'Road 18–20 m: road setback W/10 (B1). High-rise allowed at any floor area (H1).', cls: 'good' };
  return { text: 'Road over 20 m: road setback 2 m (B1). High-rise allowed at any floor area (H1).', cls: 'good' };
}

const MOD = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';

export function Panel(p: Props) {
  const s = p.site;
  const o = p.options;
  const set = (patch: Partial<EngineOptions>) => p.onOptions({ ...o, ...patch });
  const tier = wTier(p.W);
  const isY10 = p.zone?.zone === PROFILE.zone;

  return (
    <aside className="panel">
      <header>
        <h1>What can I build here?
          <span className="undo-btns">
            <button onClick={p.undo.run} disabled={!p.undo.can} title={p.undo.label ? `Undo: ${p.undo.label.toLowerCase()} (${MOD}Z)` : `Nothing to undo (${MOD}Z)`} aria-label={p.undo.label ? `Undo: ${p.undo.label.toLowerCase()}` : 'Undo'}>↶</button>
            <button onClick={p.redo.run} disabled={!p.redo.can} title={p.redo.label ? `Redo: ${p.redo.label.toLowerCase()} (⇧${MOD}Z)` : `Nothing to redo (⇧${MOD}Z)`} aria-label={p.redo.label ? `Redo: ${p.redo.label.toLowerCase()}` : 'Redo'}>↷</button>
          </span>
        </h1>
        {p.helpSlot}
        <JurisdictionBadge covered={p.zoneCovered} zone={p.zoneName} onGuide={p.onOpenGuide} />
        <div className="row small usepick">
          <label data-guide="type">Building type{' '}
            <select value={o.use} onChange={(e) => { const use = e.target.value as BuildingUse; set({ use }); /* the app sets the type's default unit size in the same undo step */ }}>
              {USE_ORDER.map((u) => <option key={u} value={u}>{USES[u].label} ({USES[u].thai})</option>)}
            </select>
          </label>
          {o.use !== 'condo' && o.use !== 'apartment' && (
            <label className="chk" title="Plan ข้อ 37: measured from the BTS/MRT platform edge. The app has no station data yet, so you confirm it.">
              <input type="checkbox" checked={o.nearStation} onChange={(e) => set({ nearStation: e.target.checked })} /> within 500 m of a station platform
            </label>
          )}
        </div>
        <div className="hint">{!p.zone || isY10 ? USES[o.use].summary : `Building-type rules are encoded for ${PROFILE.zone} only; ${p.zone.zone ? `this plot is in ${p.zone.zone}` : 'this plot is outside the zoning data'}.`}</div>
      </header>
      {p.loadError && <div className="warn">Data failed to load: {p.loadError}</div>}
      <DesignStrip a={p.pinned.low?.view ?? p.designA} b={p.pinned.high?.view ?? p.designB} selected={p.selected} onSelect={p.onSelect} />
      <ZoneMove move={p.move} zone={p.zone} onDefault={p.onReset} />
      {(() => {
        // tower feasibility on an estimated road width (spec §10.3)
        const rp = roadPrompt(p.pinned.highNote ? p.designB : p.pinned.high?.view ?? p.designB, p.W, p.wIsUser, p.estimate?.detail ?? null);
        if (!rp) return null;
        return (
          <div className={`road-prompt ${rp.kind}`} role="note">
            {rp.text}{' '}
            <button className="link" onClick={() => { const i = document.getElementById('w-input') as HTMLInputElement | null; i?.scrollIntoView({ block: 'center', behavior: 'smooth' }); i?.focus({ preventScroll: true }); }}>Enter the road width</button>
          </div>
        );
      })()}
      {p.exportSlot}

      <Section title="1 · Plot" guide="plot">
        <div className="row">
          <button onClick={p.onDraw}>Draw new plot</button>
          <button onClick={p.onReset}>Reset to default plot</button>
          <button onClick={p.onFit}>Zoom to plot</button>
          <label className="chk"><input type="checkbox" checked={p.planView} onChange={(e) => p.onPlanView(e.target.checked)} /> plan view</label>
          <button onClick={() => p.onOrbit(!p.orbit)}>{p.orbit ? '■ Stop orbit' : '⟳ Orbit 360°'}</button>
        </div>
        <div className="hint">
          {p.drawState === 'drawing' ? 'Click to add vertices, click the first vertex to close.' : 'Drag vertices to edit; drag a grey midpoint to add one; right-click a vertex to delete. Option/Alt-click an edge to make it the frontage. Rotate by hand: right-drag or Ctrl-drag; "Orbit 360°" spins around the plot and stops when you touch the map.'}
        </div>
        {p.importSlot}
        {p.plotError && <div className="warn">{p.plotError}</div>}
        {p.outsideData && (
          <div className="warn">
            This plot is outside the area where 3D buildings and roads are mapped (around Thong Lo and Ekkamai). Nearby buildings,
            the frontage road and its width are missing here: enter the road width by hand.
          </div>
        )}
        {s && (
          <div className="kv">
            <span>Area</span><b>{m2(s.plotArea)}</b>
            <span>Perimeter</span><b>{s.perimeter.toFixed(1)} m · {s.ring.length} vertices</b>
          </div>
        )}
      </Section>

      <Section title="2 · Zone (2013 plan)">
        {!p.zone ? <div className="hint">loading zoning…</div> : (
          <>
            <div className={`zone ${isY10 ? 'good' : 'bad'}`}>{p.zone.zone ? zoneLabel(p.zone.zone, p.zone.category) : 'outside the zoning data'}</div>
            {!isY10 && <div className="warn">Rules only encoded for ย.10. The numbers below still use ย.10 rules.</div>}
            {p.zone.crossesBoundary && <div className="warn">The plot crosses a zone boundary (also touches {p.zone.otherZones.join(', ')}). The zone at the plot's centre is used <RuleChip code="G4" />.</div>}
            <div className="hint">Zone read at the plot's centre, from an unofficial digitisation of the 2013 plan (Kanesuan / KNS.MAP).</div>
          </>
        )}
      </Section>

      <Section title="3 · Governing road & frontage (B1, B2)" guide="road">
        <label className="field">Frontage edge / governing road
          <select value={p.frontEdge} onChange={(e) => p.onEdge(Number(e.target.value))}>
            {s?.ring.map((a, i) => {
              const b = s.ring[(i + 1) % s.ring.length];
              const c = p.candidates.find((x) => x.edge === i);
              return <option key={i} value={i}>Edge {i + 1} · {Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1)} m{c ? ` · ${roadName(c.road.props)} (${c.distance.toFixed(0)} m)` : ''}</option>;
            })}
          </select>
        </label>
        <div className="row small">
          {p.edgeIsAuto
            ? (p.autoFront?.reason === 'corner' && p.autoFront.narrow
              ? <span className="tag corner-tag" title="MR 55 ข้อ 46: on a corner of two unequal roads the wider road governs, if the building is at most 60 m long along the narrower road. The plot's side on it is that long at most, so any building on it qualifies.">auto: corner plot, the wider road governs (MR 55 ข้อ 46). {p.autoFront.narrow.name}: {Math.round(p.autoFront.narrow.W)} m, plot side along it {Math.round(p.autoFront.narrow.along)} m ≤ 60 m</span>
              : <span className="tag">auto: nearest & most parallel road</span>)
            : <button className="link" onClick={p.onEdgeAuto}>back to auto-select</button>}
        </div>
        <div className="kv">
          <span>Governing road</span><b>{p.roadName ?? 'none found within 80 m'}{p.roadClass ? ` · ${p.roadClass}` : ''}</b>
          <span>Width source</span><b>{p.wIsUser ? 'user value' : p.estimate ? `estimated — ${p.estimate.detail}` : 'no road: default 6 m (estimated)'}</b>
        </div>
        <label className="field">Road right-of-way W = <b>{p.W.toFixed(1)} m</b> {p.wIsUser ? <span className="tag user">user</span> : <span className="tag est">estimated</span>}
          <input type="range" min={4} max={40} step={0.5} value={p.W} list="w-ticks" onChange={(e) => p.onW(Number(e.target.value))} aria-label="Road right-of-way (slider)" />
          <datalist id="w-ticks"><option value="10" /><option value="18" /><option value="20" /></datalist>
          <div className="ticks"><span style={{ left: `${((10 - 4) / 36) * 100}%` }}>10</span><span style={{ left: `${((18 - 4) / 36) * 100}%` }}>18</span><span style={{ left: `${((20 - 4) / 36) * 100}%` }}>20</span></div>
        </label>
        <label className="row small w-typed">Measured right-of-way:{' '}
          <input id="w-input" type="number" min={4} max={60} step={0.5} placeholder={p.W.toFixed(1)} key={p.wIsUser ? 'u' : `e${p.W}`} defaultValue={p.wIsUser ? p.W : undefined}
            onKeyDown={(e) => { if (e.key === 'Enter') { const v = Number((e.target as HTMLInputElement).value); if (v >= 4 && v <= 60) p.onW(v); } }}
            onBlur={(e) => { const v = Number(e.target.value); if (e.target.value !== '' && v >= 4 && v <= 60 && v !== p.W) p.onW(v); }} /> m
        </label>
        <div className={`tier ${tier.cls}`}>{tier.text}</div>
        {p.wIsUser && <button className="link" onClick={p.onWReset}>use the OSM estimate</button>}
        <div className="hint">One governing road for the whole building (B2, bylaw ข้อ 49): the nearest public road. On a corner of two roads the wider one governs when the plot's side on the narrower road is ≤ 60 m (MR 55 ข้อ 46). Parallel-road relief (ข้อ 45) is not applied.</div>
      </Section>

      <Section title="4 · View">
        <div className="row">
          {(['LOW', 'HIGH', 'both'] as ViewMode[]).map((v) => (
            <label key={v} className="chk"><input type="radio" name="view" checked={p.view === v} onChange={() => p.onView(v)} /> {v === 'both' ? 'both' : `${v} envelope`}</label>
          ))}
        </div>
        <div className="row">
          <label className="chk"><input type="checkbox" checked={p.showSky} onChange={(e) => p.onShowSky(e.target.checked)} /> sky plane</label>
          <label className="chk"><input type="checkbox" checked={p.showDesigns} onChange={(e) => p.onShowDesigns(e.target.checked)} /> designs</label>
          <label className="chk"><input type="checkbox" checked={p.showLabels} onChange={(e) => p.onShowLabels(e.target.checked)} /> 3D labels</label>
          <label className="chk" title={`Where ${PROFILE.zone} is in the 2013 plan (unofficial digitisation). On by itself while the plot is outside ${PROFILE.zone}.`}>
            <input type="checkbox" className="zone-areas-chk" checked={p.showZoneAreas} onChange={(e) => p.onShowZoneAreas(e.target.checked)} /> Show {PROFILE.zone} areas
          </label>
        </div>
        <div className="row presets">
          <span className="hint">Camera</span>
          {([['top', 'Top-down'], ['iso', 'Isometric'], ['street', 'Street level'], ['fit', 'Fit plot']] as [CameraPreset, string][]).map(([k, t]) => (
            <button key={k} className={p.cameraPreset === k ? 'on' : ''} onClick={() => p.onPreset(k)}>{t}</button>
          ))}
        </div>
        <div className="hint">Street level stands on the far side of the governing road at eye height, looking at the frontage. Click a design on the map (or its card) to select it.</div>
        <Legend />
      </Section>

      <Section title="5 · Assumptions (open questions)" guide="assumptions">
        <label className="chk"><input type="checkbox" checked={o.openSpaceBase === 'plot'} onChange={(e) => set({ openSpaceBase: e.target.checked ? 'plot' : 'largestFloor' })} /> <RuleChip code="OQ R1" /> 30% open space is of the <b>plot</b> (off = of the largest floor)</label>
        <label className="chk"><input type="checkbox" checked={o.parkingCountsTowardFAR} onChange={(e) => set({ parkingCountsTowardFAR: e.target.checked })} /> <RuleChip code="OQ R2" /> parking floor area counts toward FAR</label>
        <label className="chk"><input type="checkbox" checked={o.farBonus > 0} onChange={(e) => set({ farBonus: e.target.checked ? 0.2 : 0 })} /> <RuleChip code="Z2" /> FAR bonus +20% (8 → 9.6)</label>
        <label className="field"><span><RuleChip code="B6" /> condo spaces (N_condo)</span>
          <select value={o.condoUnitInterpretation} onChange={(e) => set({ condoUnitInterpretation: e.target.value as EngineOptions['condoUnitInterpretation'] })}>
            <option value="units_ge_60">1 per unit ≥ 60 m² (default)</option>
            <option value="all_units">1 per unit, all sizes (literal ข้อ 84(3))</option>
          </select>
        </label>
        <label className="field"><span><RuleChip code="B6" /> area basis for 1 per 120 m²</span>
          <select value={o.areaBasis} onChange={(e) => set({ areaBasis: e.target.value as EngineOptions['areaBasis'] })}>
            <option value="total_gfa">total floor area incl. parking (default, circular: N = A/(120 − 30))</option>
            <option value="gfa_excluding_parking">GFA excluding parking</option>
          </select>
        </label>
        <label className="field"><span><RuleChip code="Z4" /> planted-area base <RuleChip code="OQ R18" /></span>
          <select value={o.plantedBase} onChange={(e) => set({ plantedBase: e.target.value as EngineOptions['plantedBase'] })}>
            <option value="provided">50% of the open space provided (default)</option>
            <option value="required">50% of the required open space</option>
          </select>
        </label>
        <div className="hint">30 m² of floor per car is a planning estimate, not a legal test. LOW neighbour offsets are a uniform 3 m (<RuleChip code="L1" /> <RuleChip code="OQ R19" />).</div>
      </Section>

      {s && (
        <Section title="6 · The two regimes">
          <div className="regimes">
            <RegimeCard r={s.low} title="LOW (slab < 23 m, < 10,000 m²)" />
            <RegimeCard r={s.high} title="HIGH (high-rise or ≥ 10,000 m²)" />
          </div>
        </Section>
      )}

      <Section title="7 · Rules for this plot">
        <RulesTable computed={p.computed} />
      </Section>

      <Section title="8 · Designs">
        <div className="hint">Starter designs, each placed on this plot and checked against every rule. The best low-rise and high-rise designs that pass are pinned first. Click a card, a row or a building on the map to see its checklist.</div>
        <div className="design-entry">
          <button className="open-gallery" onClick={p.onOpenGallery}>▦ Open the design gallery <span>see all {p.library.length} side by side</span></button>
          <button className="open-gallery new-design" onClick={() => p.onEdit(null)} data-guide="new-design">✎ Draw your own <span>guided editor, checked live</span></button>
        </div>
        {(() => {
          const card = (e: LibEntry | null, note?: string | null) => e?.view ? (
            <DesignCard key={e.id} entry={e} note={note ?? null} actions={<DesignActions e={e} p={p} />} view={e.view} selected={p.selected === e.id} onSelect={() => p.onSelect(p.selected === e.id ? null : e.id)} plotArea={s?.plotArea ?? 0} unitSize={p.dp.unitSize} plantedBase={p.options.plantedBase} onPlantedBase={(v) => p.onOptions({ ...p.options, plantedBase: v })} />
          ) : null;
          const sel = p.library.find((e) => e.id === p.selected) ?? null;
          const cmp = p.compare && p.compare !== p.selected ? p.library.find((e) => e.id === p.compare) ?? null : null;
          const pinnedIds = [p.pinned.low?.id, p.pinned.high?.id];
          return (
            <>
              <div className="pinned" data-guide="pinned">
                {card(p.pinned.low)}
                {p.pinned.highNote && <div className="verdict-banner cond">{p.pinned.highNote} The second card is the next low-rise option.</div>}
                {card(p.pinned.high)}
                {!p.pinned.low && !p.pinned.high && p.designA && <DesignCard view={p.designA} selected={p.selected === 'A'} onSelect={() => p.onSelect(p.selected === 'A' ? null : 'A')} plotArea={s?.plotArea ?? 0} unitSize={p.dp.unitSize} plantedBase={p.options.plantedBase} onPlantedBase={(v) => p.onOptions({ ...p.options, plantedBase: v })} />}
              </div>
              {sel && !pinnedIds.includes(sel.id) && <div className="sel-card">{card(sel)}</div>}
              {sel?.view && cmp?.view && <CompareDiff a={sel.view} b={cmp.view} onClose={() => p.onCompare(null)} />}
              <LibraryList entries={p.library} selected={p.selected} compare={p.compare} onSelect={p.onSelect} onCompare={p.onCompare} mineTail={p.earlierSlot} />
              {p.binSlot}
            </>
          );
        })()}
        <details className="dparams">
          <summary>Design parameters (floor heights, podium, tower plate{USES[o.use].unit ? ', unit size' : ''})</summary>
          <Slider label="Low-rise floor-to-floor" unit="m" min={2.7} max={3.5} step={0.05} v={p.dp.ftfLow} on={(v) => p.onDp({ ...p.dp, ftfLow: v })} />
          <Slider label="Podium floors (parking)" unit="" min={0} max={6} step={1} v={p.dp.podiumFloors} on={(v) => p.onDp({ ...p.dp, podiumFloors: v })} />
          <Slider label="Tower floor-to-floor" unit="m" min={2.8} max={3.6} step={0.05} v={p.dp.ftfTower} on={(v) => p.onDp({ ...p.dp, ftfTower: v })} />
          <Slider label="Tower plate" unit="m²" min={300} max={1500} step={25} v={p.dp.towerPlate} on={(v) => p.onDp({ ...p.dp, towerPlate: v })} />
          {USES[o.use].unit && <Slider label={USES[o.use].unit!.sizeLabel} unit="m²" min={25} max={120} step={5} v={p.dp.unitSize} on={(v) => p.onDp({ ...p.dp, unitSize: v })} />}
        </details>
      </Section>

      <footer>
        Map © OpenFreeMap, © OpenMapTiles, buildings & roads © OpenStreetMap contributors (pre-baked). Existing buildings: dark solid = OSM height tag, mid = levels × 3.3 m, light translucent = default by type (estimated). Not legal advice; see research/00-rules-spec.md.
      </footer>
    </aside>
  );
}

function Slider({ label, unit, min, max, step, v, on }: { label: string; unit: string; min: number; max: number; step: number; v: number; on: (v: number) => void }) {
  return (
    <label className="field slider">{label}: <b>{v}{unit ? ` ${unit}` : ''}</b>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => on(Number(e.target.value))} />
    </label>
  );
}

function RegimeCard({ r, title }: { r: RegimeResult; title: string }) {
  const l = r.limits;
  return (
    <div className={`card ${r.regime === 'LOW' ? 'low' : 'high'}`}>
      <h3>{title}</h3>
      {r.regime === 'HIGH' && !r.allowed ? <div className="warn">Envelope empty — {r.reason}</div> : null}
      <div className="kv">
        {r.bands.map((b, i) => (
          <FragmentKV key={i} k="Footprint" v={m2(b.area)} />
        ))}
        <FragmentKV k="Envelope top" v={r.allowed && r.mesh ? `${r.topHeight.toFixed(1)} m${r.heightCap ? ` (slab cap ${r.heightCap} m)` : ''}` : '—'} />
        <span>Floor area cap</span><b>{m2(l.gfaCap)}, set by <RuleChip code={l.gfaCapBy} /></b>
        <span>Open space required</span><b>{m2(l.openReq)}: the larger of the bylaw's {m2(l.openReqB3)} <RuleChip code="B3" /> and the plan's {m2(l.openReqZ3)} <RuleChip code="Z3" /></b>
        <span>Largest footprint</span><b>{m2(l.coverageEffective)}, {l.coverageBinding === 'geometry' ? 'limited by the setbacks' : <>limited by the open space <RuleChip code={l.coverageBinding} /></>}</b>
      </div>
      <div className="hint">{l.gfaCapNote}</div>
    </div>
  );
}

function FragmentKV({ k, v }: { k: string; v: string }) {
  return (<><span>{k}</span><b>{v}</b></>);
}

const CONF_OF = { T: 'text', S: 'secondary', A: 'assumption' } as const;

function RulesTable({ computed }: { computed: Record<string, string> }) {
  const groups: [string, RuleDef[]][] = [
    ['Classification', RULES.filter((r) => r.scope === 'class')],
    ['Comprehensive plan (ย.10)', RULES.filter((r) => r.scope === 'plan')],
    ['Building control — both regimes', RULES.filter((r) => r.scope === 'both')],
    ['LOW regime only', RULES.filter((r) => r.scope === 'LOW')],
    ['HIGH regime only', RULES.filter((r) => r.scope === 'HIGH')],
    ['Overlays (flags)', RULES.filter((r) => r.scope === 'overlay')],
  ];
  return (
    <table className="rules">
      <thead><tr><th>ID</th><th>Rule & value</th><th>For this plot</th></tr></thead>
      <tbody>
        {groups.map(([g, rs]) => [
          <tr key={g} className="grp"><td colSpan={3}>{g}</td></tr>,
          ...rs.map((r) => (
            <tr key={r.id}>
              <td className="id"><RuleChip code={r.id} /></td>
              <td><b>{r.title}</b><span className={`conf-w ${CONF_OF[r.conf]}`}>{CONFIDENCE_WORDS[CONF_OF[r.conf]]}</span><div>{r.value}</div><div className="src">{r.source}{r.oq ? <> · {r.oq.split(/,\s*/).map((q) => /^R/.test(q) ? <RuleChip key={q} code={`OQ ${q}`} /> : <span key={q}> {q}</span>)}</> : ''}</div></td>
              <td className="calc">{computed[r.id] ?? '—'}</td>
            </tr>
          )),
        ])}
      </tbody>
    </table>
  );
}

const VERDICT_TEXT = VERDICT_WORDS;
const stIcon = (st: CheckRow['status']) => (st === 'pass' ? '✓' : st === 'fail' ? '✗' : st === 'flag' ? '!' : 'i');

/** Always-visible status of both designs, right under the header. */
function DesignStrip({ a, b, selected, onSelect }: { a: DesignView | null; b: DesignView | null; selected: DesignId | null; onSelect: (id: DesignId | null) => void }) {
  if (!a && !b) return null;
  return (
    <div className="design-strip" data-guide="designs">
      {[a, b].filter((x): x is DesignView => !!x).map(({ d, v }) => (
        <button key={d.id} className={`ds ${v.status}${selected === d.id ? ' sel' : ''}`} onClick={() => onSelect(selected === d.id ? null : (d.id as DesignId))}>
          <b>{d.name}</b> <span className="badge">{VERDICT_TEXT[v.status]}</span>{' '}
          {v.generated ? <span>{d.floors.length} storeys · {d.slabHeight.toFixed(1)} m · FAR {d.stats.far.toFixed(1)}</span> : null}
          {v.status !== 'pass' ? <div className="why">{v.headline}</div> : null}
        </button>
      ))}
    </div>
  );
}

/** Download (any design); rename and delete (my designs). */
function DesignActions({ e, p }: { e: LibEntry; p: Props }) {
  const [name, setName] = useState(e.name);
  return (
    <div className="design-actions">
      <button className="edit-copy" onClick={() => p.onEdit(e.id)} title="Open the guided editor: change the bands, see every check live, apply fixes">✎ {e.source === 'mine' ? 'Edit' : 'Edit a copy'}</button>
      <button onClick={() => p.onDownloadDesign(e.id)} title="The design as bands of floors, in lng/lat, with this plot. Edit it, give it to an agent, or import it again.">⬇ Design file (.bkk-design.json)</button>
      {e.source === 'mine' && (
        <>
          <input value={name} onChange={(ev) => setName(ev.target.value)} onBlur={() => p.onRenameMine(e.id, name)} onKeyDown={(ev) => { if (ev.key === 'Enter') p.onRenameMine(e.id, name); }} aria-label="Design name" />
          <button onClick={() => p.onDeleteMine(e.id)} title="Moves it to the bin: Undo in the message, or Restore from the bin">Delete</button>
        </>
      )}
    </div>
  );
}

function DesignCard({ view, selected, onSelect, plotArea, unitSize, plantedBase, onPlantedBase, entry, note, actions }: { view: DesignView; selected: boolean; onSelect: () => void; plotArea: number; unitSize: number; plantedBase: EngineOptions['plantedBase']; onPlantedBase: (v: EngineOptions['plantedBase']) => void; entry?: LibEntry; note?: string | null; actions?: ReactNode }) {
  const { d, v } = view;
  const st = d.stats;
  const useId = d.useId;
  const storeys = st.podiumFloors ? `${d.floors.length} = ${st.podiumFloors} podium (parking) + ${st.towerFloors} tower` : `${d.floors.length}`;
  return (
    <div className={`card design v-${v.status}${selected ? ' selected' : ''}`}>
      <button className="card-head" onClick={onSelect} aria-pressed={selected}>
        <span className="title">{d.name}</span> <span className="tag">{d.regime}</span>
        {entry?.family === 'lesson' && <span className="chip fam-lesson">common mistake</span>}
        <span className={`verdict ${v.status}`}>{VERDICT_TEXT[v.status]}</span>
        <span className="sel-hint">{selected ? 'selected ▾' : 'select ▸'}</span>
      </button>
      {entry?.intent && <div className="intent">{entry.intent}</div>}
      {note && <div className="hint">{note}</div>}
      <div className={`verdict-line ${v.status}`}><WithChips text={v.headline.replace(/ · binding (\S+)$/, ' · size set by $1')} /></div>
      {entry?.notes && <div className="hint">{entry.notes}</div>}
      {v.failing.length > 0 && (
        <ul className="failing">
          {v.failing.map((r, i) => <li key={i}><RuleChip code={r.id} /> {r.label}: {r.actual} (limit {r.limit})</li>)}
        </ul>
      )}
      {v.generated && (
        <div className="kv">
          <FragmentKV k="Footprint" v={`${m2(d.coverage)} (${((d.coverage / (plotArea || 1)) * 100).toFixed(0)}% of plot)`} />
          <FragmentKV k="Storeys" v={storeys} />
          <FragmentKV k="Height" v={`slab ${d.slabHeight.toFixed(1)} m · top ${d.topHeight.toFixed(1)} m (incl. ${Y10.parapet} m parapet)`} />
          {selected && <>
            <FragmentKV k={`GFA ${USES[useId].label.toLowerCase()}`} v={m2(d.residential)} />
            {d.retail > 0 && <FragmentKV k="GFA retail (ground floor)" v={m2(d.retail)} />}
            <FragmentKV k="GFA parking" v={`${m2(st.parkingArea)} (${st.podiumFloors ? 'podium' : 'basement'})`} />
            <FragmentKV k="GFA total" v={`${m2(d.totalFloorArea)} · counted for FAR ${m2(d.countedGfa)}`} />
            <FragmentKV k="FAR" v={`${st.far.toFixed(2)} (GFA limit ${d.checklist.find((r) => r.label.startsWith('FAR'))?.limit.replace('≤ ', '') ?? '—'})`} />
            <FragmentKV k="Parking" v={`required ${st.parkingRequired} · provided ${st.parkingProvided} (${st.parkingNote})`} />
            {USES[useId].unit && <FragmentKV k={USES[useId].unit!.plural.replace(/^./, (c) => c.toUpperCase())} v={`~${st.units} @ ${unitSize} m² (uniform size)`} />}
            <span>Size set by</span><b>{d.bindingRule && d.bindingRule !== '—' ? <RuleChip code={d.bindingRule} /> : '—'} {d.bindingNote}</b>
          </>}
        </div>
      )}
      {selected && actions}
      {selected && d.openSpace && <OpenSpacePanel o={d.openSpace} base={plantedBase} onBase={onPlantedBase} />}
      {selected && (
        <>
          <table className="check">
            <tbody>
              {v.rows.map((r: CheckRow, i) => {
                const vacuous = !v.generated && r.status !== 'fail';
                return (
                  <tr key={i} className={`${vacuous ? 'na' : r.status}${r.binding ? ' binding' : ''}`}>
                    <td className="st">{vacuous ? '–' : stIcon(r.status)}</td>
                    <td className="ccode"><RuleChip code={r.id} /></td>
                    <td>{r.label}{r.binding ? <span className="tag bind" title="This rule sets the size of the design">sets the size</span> : null}</td>
                    <td>{vacuous ? 'not evaluated: no building generated' : r.actual}</td>
                    <td className="lim">{r.limit}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {v.generated && <div className="hint">3D: slabs, spandrels and glazing are drawn inside the engine's floor plates. The roof plant box ({PLANT_BOX_HEIGHT} m) is clipped to stay under the sky plane; the top height above is the engine's slab + {Y10.parapet} m parapet.</div>}
        </>
      )}
    </div>
  );
}

function OpenSpacePanel({ o, base: sel, onBase }: { o: OpenSpaceBreakdown; base: EngineOptions['plantedBase']; onBase: (v: EngineOptions['plantedBase']) => void }) {
  const base = o.plantedBase === 'provided' ? 'open space provided' : 'required open space';
  return (
    <div className={`z4 ${o.passes ? 'ok' : 'bad'}`}>
      <h3>Open space & planting <RuleChip code="Z4" /> {o.passes ? <span className="verdict pass">PASS</span> : <span className="verdict fail">FAIL · short {m2(o.shortfall)}</span>}</h3>
      <div className="z4base" role="radiogroup" aria-label="Z4 planted-area base (R18)">
        <span>50% of the…</span>
        <button role="radio" aria-checked={sel === 'required'} className={sel === 'required' ? 'on' : ''} onClick={() => onBase('required')}>required open space</button>
        <button role="radio" aria-checked={sel === 'provided'} className={sel === 'provided' ? 'on' : ''} onClick={() => onBase('provided')}>open space provided (literal)</button>
        <span className="tag"><RuleChip code="OQ R18" /> the text says "ของพื้นที่ว่าง"; which base is meant is ambiguous</span>
      </div>
      <table className="z4t">
        <tbody>
          <tr><td>Required open space</td><td>{m2(o.openRequired)}</td><td className="lim">max(<RuleChip code="Z3" /> 4% of GFA = {m2(o.openReqZ3)}, <RuleChip code="B3" /> 30% = {m2(o.openReqB3)}) → <RuleChip code={o.openBinding} /> binds</td></tr>
          <tr><td>Open space provided</td><td>{m2(o.openProvided)}</td><td className="lim">plot {m2(o.plotArea)} − footprint {m2(o.footprint)}</td></tr>
          {o.paved > 0 && <tr><td>…of which paved fire road</td><td>{m2(o.paved)}</td><td className="lim">6 m traffic surface round the building (MR 33 ข้อ 3), not permeable</td></tr>}
          <tr><td>Required planted / permeable</td><td>{m2(o.plantedRequired)}</td><td className="lim">50% of the {base} (<RuleChip code="OQ R18" /> base)</td></tr>
          <tr><td>Planted / permeable provided</td><td>{m2(o.permeable)}</td><td className="lim">open space − paved</td></tr>
          <tr className={o.passes ? 'pass' : 'fail'}><td><b>Shortfall</b></td><td><b>{o.passes ? '0 m²' : m2(o.shortfall)}</b></td><td className="lim">{o.passes ? 'requirement met' : 'planted area needed beyond what this layout allows'}</td></tr>
        </tbody>
      </table>
      {!o.passes && (
        <ul className="z4fix">
          <li><b>More landscaping?</b> {o.fixLandscaping.resolves ? 'Yes. ' : 'No. '}{o.fixLandscaping.note}</li>
          <li><b>Smaller footprint?</b> {o.fixFootprint.resolves ? 'Yes. ' : 'No. '}{o.fixFootprint.note}</li>
        </ul>
      )}
    </div>
  );
}

function Legend() {
  const items: [string, string[], string][] = [
    [RULE_COLORS.B1, ['B1'], 'road setback line'],
    [RULE_COLORS.L1, ['L1', 'L3'], 'neighbour 3 m (LOW)'],
    [RULE_COLORS.H3, ['H3'], '6 m from every boundary'],
    [RULE_COLORS.H2, ['H2'], '12 m access corridor'],
    ['#1d3557', ['B2'], 'far road boundary (sky plane origin)'],
  ];
  return (
    <div className="legend">
      {items.map(([c, codes, t]) => (<div key={t}><i style={{ background: c }} />{codes.map((k) => <RuleChip key={k} code={k} />)} {t}</div>))}
      <div><i style={{ background: SCENE_COLORS.low, opacity: 0.6 }} />LOW envelope</div>
      <div><i style={{ background: SCENE_COLORS.high, opacity: 0.6 }} />HIGH envelope</div>
      <div><i style={{ background: SCENE_COLORS.sky, opacity: 0.5 }} />sky plane 2:1</div>
      <div><i style={{ background: '#e11d48' }} />frontage (governing road edge)</div>
    </div>
  );
}

/** Under the verdicts: move a plot that is outside ย.10 (or the mapped area) to the nearest spot that fits (spec §10.5). */
function ZoneMove({ move, zone, onDefault }: { move: Props['move']; zone: ZoneCheck | null; onDefault: () => void }) {
  const Z = PROFILE.zone;
  if (move.note?.kind === 'tooLarge') {
    return <div className="zone-move" role="note">{move.note.text} <button className="link" onClick={onDefault}>Use the default plot</button></div>;
  }
  if (move.kind) {
    const why = move.kind === 'data' ? '3D buildings and roads are mapped around Thong Lo and Ekkamai only.'
      : zone?.zone === Z ? `Part of the plot is in ${zone.otherZones.join(', ')}.` : `The rules are encoded for ${Z} only.`;
    return (
      <div className="zone-move" role="note">
        {why}<br />
        <button className="primary zone-move-btn" onClick={move.run}>{move.kind === 'data' ? 'Move into the mapped area' : `Move to a ${Z} plot nearby`}</button>
      </div>
    );
  }
  if (move.note?.kind === 'moved') return <div className="zone-move done" role="status">{move.note.text} Undo puts it back ({MOD}Z).</div>;
  return null;
}

function JurisdictionBadge({ covered, zone, onGuide }: { covered: boolean; zone: string | null; onGuide: () => void }) {
  const g = useGuide();
  const reg = g?.ix.reg;
  return (
    <div className="sub jur-row">
      {reg && (covered
        ? <span className="jur-badge" title={`Rules for ${reg.name}, ${reg.planName}, zone ${reg.zone}, ${reg.coverageNote}. Other zones are not covered.`}>{reg.name} · {reg.planName} · {reg.zone} · <b>{reg.coverageNote}</b></span>
        : <span className="jur-badge nc">Zone {zone ?? '(none)'}: <b>not covered</b>: rules for illustration only</span>)}
      {' '}<button className="guide-btn" onClick={onGuide} data-guide="rule-guide">§ Rule guide</button>
    </div>
  );
}
