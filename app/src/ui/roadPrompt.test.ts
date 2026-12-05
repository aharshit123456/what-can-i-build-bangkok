import { describe, expect, it } from 'vitest';
import type { DesignView } from '../map/ThreeLayer';
import { roadPrompt } from './roadPrompt';

const view = (h1: 'pass' | 'fail', status: 'pass' | 'fail', regime: 'HIGH' | 'LOW' = 'HIGH') =>
  ({ d: { floors: [{}], regime, checklist: [{ id: 'H1', status: h1 }] }, v: { status } }) as unknown as DesignView;

describe('roadPrompt', () => {
  it('estimated W under 10 m and the tower fails H1: the prompt', () => {
    const p = roadPrompt(view('fail', 'fail'), 6, false, 'class default for highway=residential');
    expect(p?.kind).toBe('fails');
    expect(p?.text).toMatch(/estimated \(6 m, from the road class, residential\)\. A tower needs at least 10 m/);
  });
  it('the prompt also when no tower fits at all (design B has no floors: H1 removes them)', () => {
    const empty = { d: { floors: [], regime: 'HIGH', checklist: [{ id: 'H1', status: 'fail' }] }, v: { status: 'fail' } } as unknown as DesignView;
    expect(roadPrompt(empty, 6, false, null)?.kind).toBe('fails');
  });
  it('nothing for a typed W', () => {
    expect(roadPrompt(view('fail', 'fail'), 6, true, null)).toBeNull();
    expect(roadPrompt(view('pass', 'pass'), 12, true, null)).toBeNull();
  });
  it('estimated W ≥ 10 m and the tower passes: "passes only if"', () => {
    expect(roadPrompt(view('pass', 'pass'), 12, false, 'lanes=2')?.kind).toBe('passesIf');
    expect(roadPrompt(view('pass', 'fail'), 12, false, 'lanes=2')).toBeNull();
    expect(roadPrompt(view('pass', 'pass', 'LOW'), 12, false, 'lanes=2')).toBeNull();
  });
});
