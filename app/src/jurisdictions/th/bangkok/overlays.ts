// Bangkok overlays (flags only in v1): O1, O2. No overlay data is loaded, so these have no source instrument.
// Values and titles are copied from RULES in src/rules/y10.ts; text from research/00 §3.5 and research/02 §6.
import type { RuleInstance } from '../../../regulation/types';

export const instances: RuleInstance[] = [
  {
    id: 'th.bkk.overlays/height', code: 'O1', concept: 'overlay.height', kind: 'flag',
    title: 'Height overlays',
    sources: [],
    applies: {},
    value: 'No height overlay found (checked: Rattanakosin, Chitralada, Chao Phraya, Suvarnabhumi)',
    plain: 'Some Bangkok areas carry extra height limits on top of the zone, for example around Rattanakosin, Chitralada Palace, the Chao Phraya banks and Suvarnabhumi airport. None was found at the ย.10 test sites. The app has no overlay map, so “none found” is not proof that none applies.',
    how: 'Not computed: every design shows a fixed note listing the overlays that were checked by hand.',
    confidence: 'secondary', openQuestions: ['R11'], coverage: 'partial',
  },
  {
    id: 'th.bkk.overlays/frontage_strip', code: 'O2', concept: 'overlay.frontage_strip', kind: 'flag',
    title: 'Arterial-road frontage strips',
    sources: [],
    applies: {},
    value: 'unchecked (15 m strips along arterials)',
    plain: 'Many Bangkok arterial roads carry a 15 m strip from the road boundary in which some building types and heights are banned. The app has not checked whether your road has one.',
    how: 'Not computed: shown as an unchecked caveat on every design.',
    confidence: 'assumption', openQuestions: ['R10'], coverage: 'not_modelled',
  },
];
