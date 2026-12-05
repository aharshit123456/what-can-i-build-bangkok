// Plan 2556, zone ย.10 (very-high-density residential): Z1–Z6.
// Values and titles are copied from RULES in src/rules/y10.ts; text from research/00 §3.1, research/04,
// docs/translations/plan-2556-y10.md, app/NOTES.md and src/engine (check.ts, limits.ts) / src/rules/uses.ts.
import type { RuleInstance } from '../../../../../regulation/types';

const Y10_ZONE = { zones: ['ย.10'] };

export const instances: RuleInstance[] = [
  {
    id: 'th.bkk.plan2556/y10.far', code: 'Z1', concept: 'potential.base', kind: 'law',
    title: 'Max FAR',
    sources: [{ instrument: 'th.bkk.plan2556', clause: 'ข้อ 17' }],
    applies: Y10_ZONE,
    value: '8 : 1',
    params: { far: 8 },
    plain: 'Your total floor area may be at most 8 times your plot area: a 2,000 m² plot allows 16,000 m², however it is shaped. The plan sets no height limit in ย.10. In practice only a high-rise can use the full FAR 8, because a low-rise building must stay under 10,000 m² (C2).',
    how: 'The app adds up the floor area of every floor of your design and checks it is at most 8 × the plot area. Parking floors count unless you switch that off (OQ R2).',
    confidence: 'text', coverage: 'modelled',
  },
  {
    id: 'th.bkk.plan2556/y10.far_bonus', code: 'Z2', concept: 'potential.bonus', kind: 'law',
    title: 'FAR bonus',
    sources: [{ instrument: 'th.bkk.plan2556', clause: 'ข้อ 52' }, { instrument: 'th.bkk.plan2556', clause: 'ข้อ 55–57' }],
    applies: Y10_ZONE,
    value: 'up to +20% total (→ 9.6); off by default',
    params: { bonusMax: 0.2 },
    plain: 'You can earn up to 20% more floor area in total, which takes ย.10 to FAR 9.6. For a condo the bonuses are affordable housing, rainwater retention on the plot and a certified energy-conservation building. The open-space and public-parking bonuses are for public buildings, which a condo is not (OQ R4).',
    how: 'Off by default. When you switch it on, the app raises the cap to 8 × (1 + bonus) × plot area; it does not check whether your project qualifies.',
    confidence: 'text', openQuestions: ['R4'], coverage: 'modelled',
  },
  {
    id: 'th.bkk.plan2556/y10.osr', code: 'Z3', concept: 'open_space.ratio_of_floor_area', kind: 'law',
    title: 'Min open space ratio (OSR)',
    sources: [{ instrument: 'th.bkk.plan2556', clause: 'ข้อ 17' }],
    applies: Y10_ZONE,
    value: '≥ 4% of GFA',
    params: { osrOfGfa: 0.04 },
    plain: 'For every 100 m² of floor you build, at least 4 m² of your plot must stay open and unroofed. At the full FAR 8 that is 32% of the plot, stricter than the 30% building-control rule (B3). Below about FAR 7.5 the 30% rule binds instead.',
    how: 'The app takes open space as your plot minus the ground projection of every floor and checks it is at least 4% of your total floor area.',
    confidence: 'text', coverage: 'modelled',
  },
  {
    id: 'th.bkk.plan2556/y10.planted', code: 'Z4', concept: 'open_space.planted_share', kind: 'law',
    title: 'Planted open space',
    sources: [{ instrument: 'th.bkk.plan2556', clause: 'ข้อ 17(2)' }],
    applies: Y10_ZONE,
    value: '≥ 50% of the open space, permeable & planted (base toggle: provided = default, or required). The paved HIGH fire ring is not permeable',
    params: { plantedShare: 0.5 },
    plain: 'At least half of your open space must be permeable ground with planting, not paving or a podium roof. For a high-rise, the 6 m fire road around the building is paved, so it cannot count. Whether the half is of the open space you provide or of the minimum required is an open question (OQ R18).',
    how: 'The app takes permeable ground as open space minus the paved 6 m fire ring (high-rise only). It checks that this is at least 50% of the open space provided or of the required open space, depending on the base toggle.',
    confidence: 'text', openQuestions: ['R18'], coverage: 'modelled',
  },
  {
    id: 'th.bkk.plan2556/y10.use_permitted', code: 'Z5', concept: 'use.permitted', kind: 'law',
    title: 'Use allowed (condo / apartment)',
    sources: [{ instrument: 'th.bkk.plan2556', clause: 'ข้อ 17' }],
    applies: Y10_ZONE,
    value: 'not banned in ย.10, any size',
    plain: 'The plan lists the uses banned in ย.10 rather than the ones allowed. Condominiums and apartments are not on the list, so you can build one at any size; only FAR, open space and building control limit it.',
    how: 'For a condo or apartment the app passes this row. Other uses are checked against the use gates (Z6).',
    confidence: 'text', coverage: 'modelled',
  },
  {
    id: 'th.bkk.plan2556/y10.use_gates', code: 'Z6', concept: 'use.size_gate', kind: 'law',
    title: 'Use gates (hotel, office, retail)',
    sources: [
      { instrument: 'th.bkk.plan2556', clause: 'ข้อ 17(8)–(10)' },
      { instrument: 'th.bkk.plan2556', clause: 'ข้อ 36' },
      { instrument: 'th.bkk.plan2556', clause: 'ข้อ 37' },
    ],
    applies: Y10_ZONE,
    value: 'hotel > 80 rooms, office > 10,000 m², retail > 5,000 m²: road ≥ 12 m (retail > 10,000 m²: ≥ 16 m) or within 500 m of a station platform',
    params: { hotelRooms: 80, officeArea: 10000, retailArea: 5000, retailAreaLarge: 10000, road: 12, roadLarge: 16, stationDistance: 500 },
    plain: 'Some uses need a better-connected site once they get big. A hotel over 80 rooms, offices over 10,000 m² or retail over 5,000 m² need a road at least 12 m wide (16 m for retail over 10,000 m²), or a site within 500 m of a station platform. A pure condo is not gated.',
    how: 'The app caps the gated use at the size your road width allows, unless you confirm a station is within 500 m. It measures the floor area of that use, while the plan counts operating area.',
    confidence: 'text', openQuestions: ['R23', 'R24'], coverage: 'modelled',
    note: 'Station distance is user-confirmed in v1 (no station data). Retail is measured as operating area; the engine uses floor area.',
  },
];
