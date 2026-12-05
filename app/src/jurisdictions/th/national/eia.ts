// MNRE EIA announcement: instrument + B7. Value copied from RULES in src/rules/y10.ts; text from research/00 B7,
// research/02 §11, docs/translations/EIA.md and src/rules/uses.ts (eiaCheck).
import type { Instrument, RuleInstance } from '../../../regulation/types';

export const instrument: Instrument = {
  id: 'th.mnre.eia',
  name: 'MNRE announcement on projects that require an environmental impact assessment',
  short: 'MNRE EIA',
  nameLocal: 'กำหนดโครงการ กิจการ หรือการดำเนินการ ซึ่งต้องจัดทำรายงานการประเมินผลกระทบสิ่งแวดล้อม',
  level: 'national',
  territory: 'Thailand (national)',
  status: 'in_force',
  documents: [
    { label: 'Threshold summary (ASA, partial)', path: 'docs/04-other/EIA-thresholds-summary-ASA.pdf' },
    { label: 'Announcement 2566 (ASA copy)', path: 'docs/04-other/EIA-announcement-2566-gazette-ASA.pdf' },
    { label: 'Amendment No. 2, 2568 (ASA copy)', path: 'docs/04-other/EIA-amendment-2-2568-gazette-ASA.pdf' },
    { label: 'Translation of items 27 and 31', path: 'docs/translations/EIA.md' },
  ],
  evidence: 'research/02 §11 (date of the base announcement from a secondary source); docs/translations/EIA.md; OQ S5',
  summary: 'Size thresholds above which a project needs an EIA. Item 31 covers condos and apartments; items 30 and 27 cover hotels, offices and retail.',
};

export const instances: RuleInstance[] = [
  {
    id: 'th.mnre.eia/thresholds', code: 'B7', concept: 'environment.impact_assessment', kind: 'law',
    title: 'EIA',
    sources: [
      { instrument: 'th.mnre.eia', clause: 'item 31' },
      { instrument: 'th.mnre.eia', clause: 'item 30' },
      { instrument: 'th.mnre.eia', clause: 'item 27.2' },
    ],
    applies: {},
    value: '≥ 80 units or ≥ 4,000 m² usable area → EIA',
    params: { units: 80, area: 4000 },
    plain: 'A condo or apartment building with 80 or more units, or 4,000 m² or more of usable area, needs an environmental impact assessment, submitted at the building-permit stage. A hotel has the same test in rooms; an office or retail building is caught at 23 m or 10,000 m². It costs time and can add conditions, but it sets no geometry.',
    how: 'The app flags it from your unit count and main-use floor area, using gross area as usable area. It is a process flag and does not make a design fail.',
    confidence: 'secondary', coverage: 'partial',
    note: 'Sources question S5: the base year of the MNRE announcement comes from secondary sources. “Usable area” (พื้นที่ใช้สอย) is not defined on the summary sheet.',
  },
];
