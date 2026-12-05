// Design ids (no geometry imports, so share links can use it).
/** Old preset ids (before the rule-registry clean-up, spec §7) → current ids. Share links and saved state keep working. */
export const LEGACY_IDS: Record<string, string> = {
  'L-terraced': 'low-terraced',
  'L-courtyard': 'low-courtyard',
  'L-twin-bars': 'low-twin-bars',
  'L-shape': 'low-l-shape',
  'L-retail-base': 'low-retail-base',
  'H-point-tower': 'tower-point',
  'H-slab-tower': 'tower-slab',
  'H-terraced-tower': 'tower-terraced',
  'H-max-height': 'tower-max-height',
  'H-max-gfa': 'tower-max-gfa',
  'H-midrise': 'tower-midrise',
  'H-front-tower': 'tower-front',
  'H-retail-podium': 'tower-retail-podium',
  'X-no-setback': 'mistake-no-setback',
  'X-tower-narrow-soi': 'mistake-tower-narrow-soi',
  'X-podium-over-fire-lane': 'mistake-podium-over-fire-lane',
  'X-over-far': 'mistake-over-far',
  'L-slab': 'low-slab',
  'H-podium-tower': 'tower-podium',
};
/** Any id a link or file may carry → the id used now. */
export const canonicalId = (id: string): string => LEGACY_IDS[id] ?? id;
