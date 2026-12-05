// Rule chips and the rule guide drawer (spec §6): every code in the UI explains itself.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CONFIDENCE_WORDS, type RuleInstance, type OpenQuestion } from '../regulation/types';
import {
  azList, chipGroup, conceptGroups, CONF_EXPLAIN, lawsTab, lookup, primarySource, search, sourceLine, valueHere, type GuideIndex,
} from '../guide/model';
import { GuideDiagram } from './guideDiagrams';
import { RULE_COLORS } from '../rules/y10';
import './ruleGuide.css';

export type GuideTab = 'concepts' | 'laws' | 'az';
export interface GuideState { open: boolean; entry: string | null; tab: GuideTab; nonce: number }

interface Ctx { ix: GuideIndex; computed: Record<string, string>; open: (entry?: string | null, tab?: GuideTab) => void }
const GuideCtx = createContext<Ctx | null>(null);
export const GuideProvider = ({ value, children }: { value: Ctx; children: ReactNode }) => <GuideCtx.Provider value={value}>{children}</GuideCtx.Provider>;
export const useGuide = () => useContext(GuideCtx);

const REPO = 'https://github.com/aharshit123456/what-can-i-build-bangkok/blob/main/';
const COVERAGE_WORDS = { modelled: 'modelled', partial: 'partly modelled', not_modelled: 'not modelled' } as const;

/** A code ('Z4', 'OQ R18') as a chip: hover/focus shows a card, click opens the guide there. Touch: tap = card, tap again = open. */
export function RuleChip({ code, children }: { code: string; children?: ReactNode }) {
  const g = useGuide();
  const ref = useRef<HTMLButtonElement>(null);
  const [card, setCard] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const touched = useRef(false);
  useEffect(() => {
    if (!card) return;
    // follow the chip while things scroll; hide once it leaves the screen
    const follow = () => {
      const r = ref.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > innerHeight) { setCard(null); return; }
      const up = r.bottom + 200 > innerHeight;
      const next = { x: Math.max(8, Math.min(r.left, innerWidth - 300)), y: up ? r.top - 6 : r.bottom + 6, up };
      setCard((c) => (c && c.x === next.x && c.y === next.y ? c : next));
    };
    window.addEventListener('scroll', follow, true);
    return () => window.removeEventListener('scroll', follow, true);
  }, [!!card]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!g) return <span className="rchip">{children ?? code}</span>;
  const t = lookup(g.ix, code);
  const grp = chipGroup(g.ix, code);
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const up = r.bottom + 200 > innerHeight;
    setCard({ x: Math.max(8, Math.min(r.left, innerWidth - 300)), y: up ? r.top - 6 : r.bottom + 6, up });
  };
  const hide = () => setCard(null);
  return (
    <>
      <button
        ref={ref} type="button" className={`rchip g-${grp}${t ? '' : ' unknown'}`} data-code={code}
        aria-label={t ? `${code}: ${t.kind === 'rule' ? t.inst.title : t.oq.title}. Open in the rule guide` : code}
        onPointerEnter={(e) => { if (e.pointerType !== 'touch') show(); }}
        onPointerLeave={(e) => { if (e.pointerType !== 'touch') hide(); }}
        onFocus={show} onBlur={hide}
        onPointerDown={(e) => { touched.current = e.pointerType === 'touch'; }}
        onKeyDown={(e) => { if (e.key === 'Escape' && card) { e.stopPropagation(); hide(); } }}
        onClick={(e) => {
          e.stopPropagation();
          if (touched.current && !card) { show(); return; }
          hide(); g.open(code);
        }}
      >{children ?? code}</button>
      {card && t && (
        <div className={`rchip-card${card.up ? ' up' : ''}`} role="tooltip" style={{ left: card.x, top: card.y }}>
          {t.kind === 'rule' ? <ChipCard inst={t.inst} code={code} /> : <OqCard oq={t.oq} />}
        </div>
      )}
    </>
  );
}

function ChipCard({ inst, code }: { inst: RuleInstance; code: string }) {
  const g = useGuide()!;
  const here = valueHere(inst, g.computed);
  return (
    <>
      <div className="rc-title"><b>{inst.code}</b>{code !== inst.code ? <span className="rc-alias"> (= {code})</span> : null} {inst.title}</div>
      <div className="rc-plain">{inst.plain}</div>
      {here && <div className="rc-here"><span>Here:</span> {here}</div>}
      <div className="rc-meta">{CONFIDENCE_WORDS[inst.confidence]} · {primarySource(g.ix, inst)}</div>
      <div className="rc-open">Click for the full entry</div>
    </>
  );
}

function OqCard({ oq }: { oq: OpenQuestion }) {
  return (
    <>
      <div className="rc-title"><b>OQ {oq.id}</b> {oq.title}</div>
      <div className="rc-plain">{oq.question}</div>
      <div className="rc-here"><span>Our reading:</span> {oq.ourReading}</div>
      <div className="rc-meta">open question · {oq.status}</div>
    </>
  );
}

/** Text with "(Z4)", "(R18)" and similar codes turned into chips. */
export function WithChips({ text }: { text: string }) {
  const g = useGuide();
  if (!g) return <>{text}</>;
  const parts = text.split(/\b((?:OQ )?R\d{1,2}|[CZBLHOGM]\d{1,2}|P[016]|B2r)\b/);
  return <>{parts.map((p, i) => (i % 2 && lookup(g.ix, p) ? <RuleChip key={i} code={/^R\d/.test(p) ? `OQ ${p}` : p} /> : <span key={i}>{p}</span>))}</>;
}

// ---------------------------------------------------------------------------------------------------------------- drawer

export function RuleGuide({ state, onClose, onState, header }: { state: GuideState; onClose: () => void; onState: (s: Partial<GuideState>) => void; header: string }) {
  const g = useGuide()!;
  const [q, setQ] = useState('');
  const body = useRef<HTMLDivElement>(null);
  const target = state.entry ? lookup(g.ix, state.entry) : null;
  const focusCode = target?.kind === 'rule' ? target.inst.code : target?.kind === 'oq' ? `OQ ${target.oq.id}` : null;
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);
  useEffect(() => { if (state.entry) setQ(''); }, [state.nonce, state.entry]);
  useLayoutEffect(() => {
    if (!focusCode) { body.current?.scrollTo({ top: 0 }); return; }
    const el = body.current?.querySelector<HTMLElement>(`[data-entry="${CSS.escape(focusCode)}"]`);
    el?.scrollIntoView({ block: 'start' });
    el?.focus({ preventScroll: true });
  }, [focusCode, state.tab, state.nonce]);
  const found = useMemo(() => (q.trim() ? search(g.ix, q) : null), [g.ix, q]);
  const tabs: [GuideTab, string][] = [['concepts', 'Concepts'], ['laws', 'Laws'], ['az', 'A–Z']];
  return (
    <aside className="rguide" role="dialog" aria-modal="false" aria-labelledby="rguide-title">
      <header className="rg-head">
        <div>
          <h2 id="rguide-title">Rule guide</h2>
          <div className="rg-sub">{header}</div>
        </div>
        <button className="rg-close" onClick={onClose} aria-label="Close the rule guide">×</button>
      </header>
      <input className="rg-search" type="search" placeholder="Search: a code (Z4), a word (sky), a clause (ข้อ 49), FSI…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the rule guide" />
      {!found && (
        <div className="rg-tabs" role="tablist">
          {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={state.tab === k} className={state.tab === k ? 'on' : ''} onClick={() => onState({ tab: k, entry: null })}>{t}</button>)}
        </div>
      )}
      <div className="rg-body" ref={body}>
        {found ? <SearchResults r={found} focus={focusCode} /> : state.tab === 'concepts' ? <ConceptsTab focus={focusCode} /> : state.tab === 'laws' ? <LawsTab focus={focusCode} /> : <AzTab focus={focusCode} />}
      </div>
    </aside>
  );
}

function SearchResults({ r, focus }: { r: ReturnType<typeof search>; focus: string | null }) {
  if (!r.instances.length && !r.concepts.length && !r.oqs.length) return <div className="rg-empty">Nothing found. Try a code like Z4, or a word like “parking”.</div>;
  return (
    <>
      {r.instances.map((i) => <InstanceCard key={i.id} inst={i} focus={focus === i.code} />)}
      {r.concepts.filter((c) => !r.instances.some((i) => i.concept === c.id)).map((c) => (
        <div key={c.id} className="rg-concept"><h4>{c.name}</h4><p>{c.plain}</p></div>
      ))}
      {r.oqs.map((o) => <OqEntry key={o.id} oq={o} focus={focus === `OQ ${o.id}`} />)}
    </>
  );
}

function ConceptsTab({ focus }: { focus: string | null }) {
  const g = useGuide()!;
  return (
    <>
      {conceptGroups(g.ix).map((grp) => (
        <section key={grp.group} className="rg-group">
          <h3>{grp.label}</h3>
          {grp.items.map(({ concept, instances }) => (
            <div key={concept.id} className="rg-concept">
              <h4>{concept.name}</h4>
              <p>{concept.plain}</p>
              {concept.diagram && <GuideDiagram id={concept.diagram} />}
              <p className="rg-measure"><b>How the app measures it:</b> {concept.measure}</p>
              {concept.aka?.length ? <p className="rg-aka">Also called: {concept.aka.join(' · ')}</p> : null}
              <div className="rg-here-h">Here ({g.ix.reg.name} · {g.ix.reg.planName} · {g.ix.reg.zone}):</div>
              {instances.map((i) => <InstanceCard key={i.id} inst={i} focus={focus === i.code} />)}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

function LawsTab(_: { focus: string | null }) {
  const g = useGuide()!;
  return (
    <>
      {lawsTab(g.ix).map(({ instrument: x, clauses }) => (
        <section key={x.id} className={`rg-law${x.status !== 'in_force' ? ' draft' : ''}`}>
          <h3>{x.name}{x.nameLocal ? <span className="rg-local"> {x.nameLocal}</span> : null}</h3>
          <div className="rg-lawmeta">
            {x.status === 'draft' ? <span className="rg-status draft">Draft, not in force</span> : x.status === 'repealed' ? <span className="rg-status draft">Repealed</span> : <span className="rg-status">In force</span>}
            {' '}· {x.level} · {x.territory}{x.effectiveFrom ? ` · from ${x.effectiveFrom}` : ''}
          </div>
          {x.summary && <p>{x.summary}</p>}
          {x.documents.length > 0 && <div className="rg-docs">{x.documents.map((d) => <a key={d.path} href={REPO + d.path} target="_blank" rel="noreferrer">{d.label}</a>)}</div>}
          {clauses.length === 0 ? <p className="rg-none">Not used by this app.</p> : (
            <ul className="rg-clauses">
              {clauses.map((c) => (
                <li key={c.clause}><span className="rg-clause">{c.clause}</span> {c.instances.map((i) => <RuleChip key={i.code} code={i.code} />)} <span className="rg-ctitle">{c.instances.map((i) => i.title).join(' · ')}</span></li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}

function AzTab({ focus }: { focus: string | null }) {
  const g = useGuide()!;
  const items = azList(g.ix);
  return (
    <>
      <div className="rg-key">
        <b>How to read the codes</b>
        <table><tbody>
          {g.ix.reg.codeKey.map((k) => <tr key={k.prefix}><td><code>{k.prefix}</code></td><td>{k.meaning}</td></tr>)}
        </tbody></table>
        <p>Codes are this app's shorthand for {g.ix.reg.name}; the law uses clause numbers, shown on every card.</p>
      </div>
      <ul className="rg-az">
        {items.map((it) => {
          if (it.kind === 'oq') { const oq = lookup(g.ix, it.code); return oq?.kind === 'oq' ? <li key={it.code}><OqEntry oq={oq.oq} focus={focus === it.code} /></li> : null; }
          if (it.kind === 'rule' && focus === it.code) { const t = lookup(g.ix, it.code); return t?.kind === 'rule' ? <li key={it.code}><InstanceCard inst={t.inst} focus /></li> : null; }
          return (
            <li key={`${it.kind}:${it.code}`} className={`az-${it.kind}`}>
              {it.kind === 'word' ? <span className="rg-word">{it.code}</span> : <RuleChip code={it.code} />}
              <span className="az-label">{it.label}</span>
              <span className="az-sub">{it.sub}</span>
            </li>
          );
        })}
      </ul>
      <p className="rg-conf">Confidence: {Object.entries(CONF_EXPLAIN).map(([k, v]) => `${CONFIDENCE_WORDS[k as keyof typeof CONFIDENCE_WORDS]}: ${v}`).join('. ')}.</p>
    </>
  );
}

function OqEntry({ oq, focus }: { oq: OpenQuestion; focus: boolean }) {
  const [open, setOpen] = useState(focus);
  useEffect(() => { if (focus) setOpen(true); }, [focus]);
  return (
    <div className={`rg-oq${focus ? ' focus' : ''}`} data-entry={`OQ ${oq.id}`} tabIndex={-1}>
      <button className="rg-oq-h" onClick={() => setOpen(!open)} aria-expanded={open}><span className="rchip g-oq">OQ {oq.id}</span> {oq.title} <span className="rg-oq-st">{oq.status}</span></button>
      {open && <div className="rg-oq-b"><p><b>Question:</b> {oq.question}</p><p><b>Our reading:</b> {oq.ourReading}</p><p className="rg-src">{oq.where}</p></div>}
    </div>
  );
}

function InstanceCard({ inst, focus }: { inst: RuleInstance; focus: boolean }) {
  const g = useGuide()!;
  const here = valueHere(inst, g.computed);
  const color = RULE_COLORS[inst.code];
  return (
    <div className={`rg-inst${focus ? ' focus' : ''}`} data-entry={inst.code} tabIndex={-1}>
      <div className="rg-inst-h">
        <span className={`rchip g-${g.ix.conceptById.get(inst.concept)?.group ?? 'unknown'}`}>{inst.code}</span>
        {inst.aliases?.filter((a) => !/^(P\d|B2r)$/.test(a)).map((a) => <span key={a} className="rg-alias">= {a}</span>)}
        <b>{inst.title}</b>
        {inst.kind !== 'law' && <span className={`rg-kind k-${inst.kind}`}>{inst.kind === 'data_check' ? 'data check, not a law' : inst.kind === 'flag' ? 'noted, not evaluated' : 'our assumption'}</span>}
      </div>
      <p className="rg-plain">{inst.plain}</p>
      <dl>
        <dt>Rule</dt><dd>{inst.value}</dd>
        {here && <><dt>Here</dt><dd className="rg-herev">{here}</dd></>}
        <dt>How we check it</dt><dd>{inst.how}</dd>
        <dt>Confidence</dt><dd>{CONFIDENCE_WORDS[inst.confidence]}</dd>
        <dt>Source</dt><dd>{inst.sources.length ? inst.sources.map((s, k) => <span key={k}>{k ? '; also ' : ''}{sourceLine(g.ix, s)}</span>) : primarySource(g.ix, inst)}</dd>
        {inst.openQuestions?.length ? <><dt>Open questions</dt><dd>{inst.openQuestions.map((o) => <RuleChip key={o} code={`OQ ${o}`} />)}</dd></> : null}
        <dt>Coverage</dt><dd>{COVERAGE_WORDS[inst.coverage]}</dd>
        {inst.note && <><dt>Note</dt><dd>{inst.note}</dd></>}
        <dt>Where you see it</dt><dd>{color ? <><i className="rg-swatch" style={{ background: color }} /> a line of this colour on the map; </> : null}the checklist and the rules table</dd>
      </dl>
    </div>
  );
}
