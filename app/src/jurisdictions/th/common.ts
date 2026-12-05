// This app's own checks and modelling choices, not laws: L3 (low-rise side assumption), G1–G4 (geometry and data
// checks), M1–M3 (modelling assumptions). Text from research/00, app/NOTES.md and src/engine (check.ts, verdict.ts).
import type { RuleInstance } from '../../regulation/types';

const NOT_A_LAW = 'Geometry check, not a law.';

export const instances: RuleInstance[] = [
  // Low-rise design assumption
  {
    id: 'app/assumption.low_side_uniform', code: 'L3', concept: 'setback.side_rear', kind: 'assumption',
    title: 'Practical design assumption',
    sources: [],
    applies: { classes: ['low'] },
    value: 'openings on every side → uniform 3 m (blank walls could use 2 m under L2; not modelled)',
    params: { distance: 3 },
    plain: 'The app assumes your low-rise building has windows on every side, so it keeps 3 m from every neighbour edge. A blank wall could sit at 2 m under L2, but the app does not model blank walls.',
    how: 'Every plot edge except the frontage is set back 3 m in the low-rise envelope, at every level.',
    confidence: 'assumption', coverage: 'modelled',
  },

  // Geometry and data checks
  {
    id: 'app/geometry.inside_plot', code: 'G1', aliases: ['P1'], concept: 'geometry.inside_plot', kind: 'data_check',
    title: 'Building inside the plot',
    sources: [],
    applies: {},
    value: 'no floor area outside the boundary',
    plain: 'Every floor of your design must sit inside your plot. This checks the design’s geometry; it is not a legal rule.',
    how: 'For each floor the app subtracts the plot from the floor plate. Any floor with more than 0.01 m² left over fails and is listed.',
    confidence: 'assumption', coverage: 'modelled', note: NOT_A_LAW,
  },
  {
    id: 'app/geometry.zone_supported', code: 'G2', aliases: ['P0'], concept: 'geometry.zone_supported', kind: 'data_check',
    title: 'Zone supported',
    sources: [],
    applies: {},
    value: 'rules encoded only for ย.10; any other zone → NOT ASSESSED',
    plain: 'Rules are encoded only for zone ย.10 of the 2013 plan. If your plot is in another zone, the result is NOT ASSESSED and the figures use ย.10 rules for illustration only.',
    how: 'The app finds the zone at your plot’s centroid in the zoning map and compares it with ย.10.',
    confidence: 'assumption', coverage: 'modelled', note: 'Data check, not a law.',
  },
  {
    id: 'app/geometry.road_identified', code: 'G3', aliases: ['B2r'], concept: 'geometry.road_identified', kind: 'data_check',
    title: 'Governing road identified',
    sources: [],
    applies: {},
    value: 'a mapped road near the plot; otherwise W is a 6 m default',
    plain: 'The road setback, the sky plane and the high-rise access test all depend on the road your plot faces. If no mapped road is found near your plot, the road width is a 6 m default and the result stays open.',
    how: 'If no mapped road is found near the plot, the app flags the design and uses W = 6 m.',
    confidence: 'assumption', coverage: 'modelled', note: 'Data check, not a law.',
  },
  {
    id: 'app/geometry.single_zone', code: 'G4', aliases: ['P6'], concept: 'geometry.single_zone', kind: 'data_check',
    title: 'Plot inside one zone',
    sources: [],
    applies: {},
    value: 'one zone (the centroid zone is used)',
    plain: 'If your plot crosses a zone boundary, parts of it may fall under different rules. The app uses the zone at the centroid and flags the design.',
    how: 'The app samples 4 points along each plot edge and flags the design if any of them lies in another zone.',
    confidence: 'assumption', coverage: 'modelled', note: 'Data check, not a law.',
  },

  // Modelling assumptions
  {
    id: 'app/assumption.parapet', code: 'M1', concept: 'assumption.parapet', kind: 'assumption',
    title: 'Parapet allowance',
    sources: [],
    applies: {},
    value: '1.2 m above the top slab',
    params: { height: 1.2 },
    plain: 'Your building’s highest point is taken as 1.2 m above each floor’s slab, for the parapet. The sky plane is measured to the highest point, while the 23 m high-rise test (C1) is measured to the slab.',
    how: 'Added to the top of every floor in the sky-plane check (B2).',
    confidence: 'assumption', openQuestions: ['R5'], coverage: 'modelled',
  },
  {
    id: 'app/assumption.stall_area', code: 'M2', concept: 'assumption.stall_area', kind: 'assumption',
    title: 'Floor area per parking stall',
    sources: [],
    applies: {},
    value: '30 m² per car incl. aisles (planning estimate)',
    params: { area: 30 },
    plain: 'The app allows about 30 m² of floor per car, including aisles. This is a planning estimate, not a legal test: the bylaw sets the stall size (2.40 × 5.00 m) and the aisle width (6 m).',
    how: 'Used to turn required stalls into parking floor area, and parking floors into a stall count.',
    confidence: 'assumption', coverage: 'modelled',
  },
  {
    id: 'app/assumption.unit_size', code: 'M3', concept: 'assumption.unit_size', kind: 'assumption',
    title: 'Default unit size',
    sources: [],
    applies: {},
    value: '45 m² per unit (gross), uniform unit mix',
    params: { size: 45 },
    plain: 'Unless you set it, every unit is taken as 45 m² gross, all the same size. The unit count drives per-unit parking (B6) and the EIA test (B7).',
    how: 'Units = residential floor area ÷ unit size, rounded down.',
    confidence: 'assumption', coverage: 'modelled',
  },
];
