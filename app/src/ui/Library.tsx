// Library list (20 starters + my designs) and the compare diff (spec §4).
import { useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { fmt } from '../engine/limits';
import { RuleChip } from './RuleGuide';
import { USES } from '../rules/uses';
import { firstFail, statusOf, VERDICT_WORDS, type LibEntry, type LibView } from '../design/library';

type Filter = 'all' | 'pass' | 'fail' | 'lesson';
const FILTERS: [Filter, string][] = [['all', 'All'], ['pass', 'Passing'], ['fail', 'Failing'], ['lesson', 'Mistakes']];
const VERDICT = VERDICT_WORDS;
const FAMILY = { low: 'low-rise', high: 'high-rise', lesson: 'common mistake' } as const;

export function LibraryList({ entries, selected, compare, onSelect, onCompare, mineTail }: {
  entries: LibEntry[];
  selected: string | null;
  compare: string | null;
  onSelect: (id: string | null) => void;
  onCompare: (id: string | null) => void;
  /** shown at the end of "My designs" (designs for an earlier plot shape, spec §10.2); null = nothing */
  mineTail?: ReactNode;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState(true);
  const shown = entries.filter((e) => {
    const st = statusOf(e);
    if (filter === 'pass') return e.family !== 'lesson' && (st === 'pass' || st === 'conditional');
    if (filter === 'fail') return st === 'fail';
    if (filter === 'lesson') return e.family === 'lesson';
    return true;
  });
  const mine = shown.filter((e) => e.source === 'mine');
  const rest = shown.filter((e) => e.source !== 'mine');
  const passing = entries.filter((e) => e.family !== 'lesson' && statusOf(e) === 'pass').length;
  const click = (e: LibEntry, ev: MouseEvent) => {
    if (!e.view) return;
    if (ev.shiftKey && selected && selected !== e.id) onCompare(compare === e.id ? null : e.id);
    else onSelect(selected === e.id ? null : e.id);
  };
  const row = (e: LibEntry) => {
    const st = statusOf(e);
    const d = e.view?.d;
    const ff = firstFail(e);
    const isSel = selected === e.id, isCmp = compare === e.id;
    return (
      <li key={e.id} className={`lib-row s-${st}${isSel ? ' sel' : ''}${isCmp ? ' cmp' : ''}${e.family === 'lesson' ? ' lesson' : ''}`}>
        <button className="lib-main" onClick={(ev) => click(e, ev)} disabled={!e.view} aria-pressed={isSel} title={e.intent}>
          <span className="lib-name">{e.name}</span>
          <span className={`chip fam-${e.family}`}>{FAMILY[e.family]}</span>
          <span className={`verdict ${st === 'na' ? 'na' : st}`}>{VERDICT[st]}</span>
          {d && d.floors.length > 0 ? (
            <span className="lib-facts">{d.floors.length} {d.floors.length === 1 ? 'storey' : 'storeys'} · {d.topHeight.toFixed(0)} m · {fmt(d.countedGfa)} m² · FAR {d.stats.far.toFixed(1)}{d.stats.units ? ` · ${d.stats.units} ${USES[d.useId].unit?.plural ?? 'units'}` : ''}</span>
          ) : (
            <span className="lib-facts">{e.notApplicable ?? e.error ?? (e.view ? e.view.v.headline : '')}</span>
          )}
          {ff && <span className="lib-fail">fails {ff}</span>}
        </button>
        {e.view && selected && selected !== e.id && (
          <button className={`lib-cmp${isCmp ? ' on' : ''}`} onClick={() => onCompare(isCmp ? null : e.id)} title="Compare with the selected design (or shift-click the row)">{isCmp ? 'comparing' : 'compare'}</button>
        )}
      </li>
    );
  };
  return (
    <div className="library" data-guide="library">
      <div className="lib-head">
        <button className="lib-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? '▾' : '▸'} Library: {entries.length} designs, {passing} pass here</button>
        <span className="lib-filters" role="radiogroup" aria-label="Filter designs">
          {FILTERS.map(([k, t]) => <button key={k} role="radio" aria-checked={filter === k} className={filter === k ? 'on' : ''} onClick={() => { setFilter(k); setOpen(true); }}>{t}</button>)}
        </span>
      </div>
      {open && (
        <>
          {(mine.length > 0 || !!mineTail) && <><div className="lib-group">My designs</div>{mine.length > 0 && <ul className="lib-list">{mine.map(row)}</ul>}{mineTail}</>}
          {(mine.length > 0 || !!mineTail) && rest.length > 0 && <div className="lib-group">Starters</div>}
          <ul className="lib-list">{rest.map(row)}</ul>
          {!shown.length && <div className="hint">No design matches this filter.</div>}
          <div className="hint">Click a row to see it in 3D with its checklist. {selected ? 'Shift-click another row (or “compare”) to compare.' : ''}</div>
        </>
      )}
    </div>
  );
}

/** Two columns: only what differs between the selected and the compare design. */
export function CompareDiff({ a, b, onClose }: { a: LibView; b: LibView; onClose: () => void }) {
  const facts: [string, (v: LibView) => string][] = [
    ['Verdict', (v) => VERDICT_WORDS[v.v.status]],
    ['Regime', (v) => v.d.regime],
    ['Storeys', (v) => String(v.d.floors.length)],
    ['Height (slab)', (v) => `${v.d.slabHeight.toFixed(1)} m`],
    ['GFA counted', (v) => `${fmt(v.d.countedGfa)} m²`],
    ['FAR', (v) => v.d.stats.far.toFixed(1)],
    ['Footprint', (v) => `${fmt(v.d.coverage)} m²`],
    ['Units', (v) => String(v.d.stats.units)],
    ['Parking', (v) => `${v.d.stats.parkingProvided} / ${v.d.stats.parkingRequired}`],
  ];
  const rowsA = new Map(a.v.rows.map((r) => [r.id, r]));
  const rowsB = new Map(b.v.rows.map((r) => [r.id, r]));
  const ids = [...new Set([...rowsA.keys(), ...rowsB.keys()])];
  const diff = ids.filter((id) => {
    const x = rowsA.get(id), y = rowsB.get(id);
    return !x || !y || x.status !== y.status || x.actual !== y.actual;
  });
  const cell = (r: LibView['v']['rows'][number] | undefined) => (r ? <td className={r.status}>{r.status === 'pass' ? '✓' : r.status === 'fail' ? '✗' : r.status === 'flag' ? '!' : 'i'} {r.actual}</td> : <td className="na">not checked</td>);
  return (
    <div className="compare card">
      <div className="cmp-head"><b>Compare</b><button onClick={onClose} aria-label="Stop comparing">×</button></div>
      <table className="cmp">
        <thead><tr><th></th><th>{a.d.name}</th><th>{b.d.name}</th></tr></thead>
        <tbody>
          {facts.map(([k, f]) => { const x = f(a), y = f(b); return <tr key={k} className={x === y ? 'same' : ''}><td>{k}</td><td>{x}</td><td>{y}</td></tr>; })}
          <tr className="grp"><td colSpan={3}>{diff.length ? `${diff.length} checks differ` : 'Every check gives the same result'}</td></tr>
          {diff.map((id) => <tr key={id}><td><RuleChip code={id} /> {(rowsA.get(id) ?? rowsB.get(id))!.label}</td>{cell(rowsA.get(id))}{cell(rowsB.get(id))}</tr>)}
        </tbody>
      </table>
      <div className="hint">In 3D the selected design is solid; the compare design fades back.</div>
    </div>
  );
}
