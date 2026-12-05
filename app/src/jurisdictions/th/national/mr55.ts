// MR 55 (general building form and distances): instrument + C3, and the instances whose primary source is MR 55
// (B4, B5, L1). It is also the co-source of B1 and B2 (bylaw2544.ts).
// Values and titles are copied from RULES in src/rules/y10.ts; text from research/00, research/02, docs/translations/MR55.md.
import type { Instrument, RuleInstance } from '../../../regulation/types';

export const instrument: Instrument = {
  id: 'th.mr55',
  name: 'Ministerial Regulation No. 55 (B.E. 2543): building form, open space and distances',
  short: 'MR 55',
  nameLocal: 'กฎกระทรวง ฉบับที่ 55 พ.ศ. 2543',
  level: 'national',
  territory: 'Thailand (national regulation under the Building Control Act; applies in Bangkok)',
  status: 'in_force',
  documents: [
    { label: 'Consolidated text (yotathai, with MR 58 and MR 61)', path: 'docs/02-building-control/MR55-consolidated.pdf' },
    { label: 'Translation of the clauses used', path: 'docs/translations/MR55.md' },
  ],
  evidence: 'research/02 §1.3, §4, §5, §7, §10.1; docs/translations/MR55.md (Royal Gazette เล่ม 117 ตอนที่ 75 ก, 7 Aug 2543)',
  summary: 'Rules for all buildings: the large-building definition, open space, road and canal setbacks, the sky plane and distances to neighbouring land.',
};

export const instances: RuleInstance[] = [
  {
    id: 'th.mr55/large', code: 'C3', concept: 'class.large', kind: 'law',
    title: 'Large building',
    sources: [{ instrument: 'th.mr55', clause: 'ข้อ 1' }],
    applies: {},
    value: 'GFA > 2,000 m², or H ≥ 15 m and GFA > 1,000 m²',
    params: { area: 2000, areaIfOver15m: 1000, height: 15 },
    plain: 'Your building is a large building if it has more than 2,000 m² of floor area, or is at least 15 m high with more than 1,000 m². A large building must provide parking at 1 space per 120 m² of floor area (B6). Almost any condo on a ย.10 plot is a large building.',
    how: 'The app does not test this on its own. It applies the large-building parking rule (1 per 120 m²) to every design.',
    confidence: 'text', coverage: 'partial',
  },
  {
    id: 'th.mr55/open_space_definition', code: 'B4', concept: 'open_space.definition', kind: 'law',
    title: 'Open space definition',
    sources: [{ instrument: 'th.mr55', clause: 'ข้อ 1' }, { instrument: 'th.bkk.bylaw2544', clause: 'ข้อ 5(36)' }],
    applies: {},
    value: 'unroofed or ≤ 1.20 m high; open-air parking counts',
    params: { maxHeight: 1.2 },
    plain: 'Open space is ground with no roof or cover over it. Structures up to 1.20 m high may stand in it, and open-air parking counts. This is the definition behind the open-space rules Z3, Z4 and B3.',
    how: 'The app takes open space as your plot minus the ground projection of every floor, so the ground under an overhang does not count (OQ R25). It is a definition, so it has no row of its own.',
    confidence: 'text', coverage: 'modelled',
  },
  {
    id: 'th.mr55/water_setback', code: 'B5', concept: 'setback.water', kind: 'law',
    title: 'Canal setback',
    sources: [{ instrument: 'th.mr55', clause: 'ข้อ 42' }],
    applies: {},
    value: '<10 m wide: 3 m · ≥10 m: 6 m · lake 12 m',
    params: { narrow: 3, wide: 6, lake: 12 },
    plain: 'If your plot borders a public canal or watercourse, your building must stand at least 3 m from it if it is under 10 m wide, or 6 m if it is wider. A lake or other large water body needs 12 m. Open-air parking may sit inside the setback.',
    how: 'Not checked: the app has no canal data, so no plot edge is treated as water.',
    confidence: 'text', openQuestions: ['R12'], coverage: 'not_modelled',
    note: 'No water edges are tagged in v1.',
  },
  {
    // 'L1–L3' is the row id the engine emits for the low-rise side distance check (check.ts skyRows)
    id: 'th.mr55/side_openings', code: 'L1', aliases: ['L1–L3'], concept: 'setback.side_rear', kind: 'law',
    title: 'Openings near private land',
    sources: [{ instrument: 'th.mr55', clause: 'ข้อ 50' }, { instrument: 'th.bkk.bylaw2544', clause: 'ข้อ 54' }],
    applies: { classes: ['low'] },
    value: 'whole-building height: H ≤ 9 m → 2 m · 9 < H < 23 m → 3 m at every level (not stepped)',
    params: { distance: 3, distanceIfUnder9m: 2 },
    plain: 'In a low-rise building, walls with windows or balconies must be at least 2 m from neighbouring land if the building is up to 9 m tall, and 3 m if it is 9–23 m tall. The test uses the whole building’s height, so a 9–23 m building keeps 3 m at every level, not only on its upper floors.',
    how: 'The app measures the shortest distance from any floor to every plot edge except the frontage and checks it is at least 3 m. The 2 m case for buildings up to 9 m is not used.',
    confidence: 'text', openQuestions: ['R19'], coverage: 'modelled',
  },
];
