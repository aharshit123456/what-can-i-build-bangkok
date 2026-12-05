// Bangkok Comprehensive Plan B.E. 2556 (2013): the instrument. Zone values live under zones/ (ย.10: zones/y10.ts).
import type { Instrument, RuleInstance } from '../../../../regulation/types';

export const instrument: Instrument = {
  id: 'th.bkk.plan2556',
  name: 'Bangkok Comprehensive Plan B.E. 2556 (2013)',
  short: 'Plan 2556',
  nameLocal: 'กฎกระทรวงให้ใช้บังคับผังเมืองรวมกรุงเทพมหานคร พ.ศ. 2556',
  level: 'plan',
  territory: 'Bangkok planning area',
  status: 'in_force',
  effectiveFrom: '2013-05-16',
  documents: [
    { label: 'Ministerial Regulation, Royal Gazette', path: 'docs/01-plan-2013/plan-2556-ministerial-regulation-gazette.pdf' },
    { label: 'Translation of the clauses behind ย.10', path: 'docs/translations/plan-2556-y10.md' },
  ],
  evidence: 'research/01 §1.1 [S1][S2] (Royal Gazette Vol. 130 Part 41 Kor, 16 May 2013; in force from 16 May 2013); docs/translations/plan-2556-y10.md',
  summary: 'The land-use plan in force: zones, FAR and open space per zone, banned uses and FAR bonuses. Its five-year term was overridden by the Town Planning Act (No. 4) B.E. 2558, s.14.',
};

/** Instances common to every zone of the plan. None yet: ย.10's are in zones/y10.ts. */
export const instances: RuleInstance[] = [];
