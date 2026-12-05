// Draft 4th revision of the Bangkok Comprehensive Plan: registered so the guide can show it, with no rule instances.
// research/01 §1.2–1.3.
import type { Instrument } from '../../../regulation/types';

export const instrument: Instrument = {
  id: 'th.bkk.plan-rev4',
  name: 'Bangkok Comprehensive Plan, 4th revision (draft)',
  short: 'Draft 4th revision',
  nameLocal: 'ผังเมืองรวมกรุงเทพมหานคร (ปรับปรุงครั้งที่ 4)',
  level: 'plan',
  territory: 'Bangkok planning area',
  status: 'draft',
  documents: [
    { label: 'Draft land-use regulations (90-day exhibition)', path: 'docs/03-draft-4th-revision/draft-land-use-regulations-full.pdf' },
    { label: 'Draft summary table (A3)', path: 'docs/03-draft-4th-revision/draft-summary-table-A3.pdf' },
  ],
  evidence: 'research/01 §1.2–1.3 [S4][S5][S7]',
  summary: 'Draft, not in force: it renumbers every zone, so a 2013 zone code means something else in it. Not used by this app.',
};
