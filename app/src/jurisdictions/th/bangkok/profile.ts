// Bangkok profile (Part A: display registry). Composes the instruments national → city → plan, and lists the rule
// instances in display order C, Z, B, L, H, O, G, M. Part B adds the engine model and the resolver.
import type { JurisdictionRegistry, RuleInstance } from '../../../regulation/types';
import * as mr33 from '../national/mr33';
import * as mr55 from '../national/mr55';
import * as eia from '../national/eia';
import * as bylaw2544 from './bylaw2544';
import * as plan2556 from './plan2556/plan';
import * as y10 from './plan2556/zones/y10';
import * as planRev4 from './planRev4';
import * as overlays from './overlays';
import * as common from '../common';

const ALL: RuleInstance[] = [
  ...mr33.instances, ...mr55.instances, ...eia.instances, ...bylaw2544.instances,
  ...plan2556.instances, ...y10.instances, ...overlays.instances, ...common.instances,
];

const ORDER = [
  'C1', 'C2', 'C3',
  'Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6',
  'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9',
  'L1', 'L2', 'L3',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H7',
  'O1', 'O2',
  'G1', 'G2', 'G3', 'G4',
  'M1', 'M2', 'M3',
];

function inDisplayOrder(all: RuleInstance[], order: string[]): RuleInstance[] {
  const byCode = new Map(all.map((r) => [r.code, r]));
  if (byCode.size !== all.length) throw new Error('Bangkok profile: duplicate rule code');
  const out = order.map((c) => {
    const r = byCode.get(c);
    if (!r) throw new Error(`Bangkok profile: no instance for code ${c}`);
    return r;
  });
  if (out.length !== all.length) throw new Error('Bangkok profile: an instance is missing from the display order');
  return out;
}

export const BANGKOK: JurisdictionRegistry = {
  id: 'th.bangkok',
  name: 'Bangkok',
  planName: 'Comprehensive Plan 2556',
  zone: 'ย.10',
  coverageNote: 'researched from primary texts',
  instruments: [mr33.instrument, mr55.instrument, eia.instrument, bylaw2544.instrument, plan2556.instrument, planRev4.instrument],
  instances: inDisplayOrder(ALL, ORDER),
  codeKey: [
    { prefix: 'C', meaning: 'building classification' },
    { prefix: 'Z', meaning: 'this zone’s plan' },
    { prefix: 'B', meaning: 'Bangkok building rules for every size' },
    { prefix: 'L', meaning: 'low-rise only' },
    { prefix: 'H', meaning: 'high-rise only' },
    { prefix: 'O', meaning: 'overlays' },
    { prefix: 'G', meaning: 'geometry and data checks (not laws)' },
    { prefix: 'M', meaning: 'our modelling assumptions' },
    { prefix: 'OQ', meaning: 'open questions' },
  ],
};
