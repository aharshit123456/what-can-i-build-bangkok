// The map label carries a short form of the verdict headline; the panel keeps the full text.
import { describe, expect, it } from 'vitest';
import { mapHeadline } from './ThreeLayer';

describe('mapHeadline', () => {
  it('keeps the first sentence of a zone verdict', () => {
    expect(mapHeadline('NOT ASSESSED: this plot is in ย.9 (high-density residential). The rules are encoded for ย.10 only; the figures below use ย.10 rules for illustration.', 'Courtyard block'))
      .toBe('NOT ASSESSED: this plot is in ย.9 (high-density residential)');
  });
  it('drops the design name, the rule citation and the advice of a high-rise refusal', () => {
    expect(mapHeadline('Tower on podium not permitted: road 6.0 m (estimated) < 10 m required for a high-rise (H1, MR 33 ข้อ 2). Widen W to ≥ 10 m only if the actual right-of-way is that wide.', 'Tower on podium'))
      .toBe('Not permitted: road 6.0 m (estimated) < 10 m required for a high-rise');
  });
  it('cuts a long reason to its first clause', () => {
    expect(mapHeadline('A high-rise not permitted: road 6.0 m (estimated) < 10 m required for a high-rise; frontage 8.0 m < 12 m (H1, MR 33 ข้อ 2).', 'Point tower'))
      .toBe('A high-rise not permitted: see the checklist');
  });
  it('leaves short headlines alone', () => {
    expect(mapHeadline('NOT PERMITTED: Z4 fails (Planted area)', 'Slab tower')).toBe('NOT PERMITTED: Z4 fails (Planted area)');
  });
});
