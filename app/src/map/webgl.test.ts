import { describe, expect, it } from 'vitest';
import { hasWebGL } from './webgl';

const doc = (ctx: unknown) => ({ createElement: () => ({ getContext: () => ctx }) }) as unknown as Document;

describe('hasWebGL', () => {
  it('false when the canvas gives no context, or throws', () => {
    expect(hasWebGL(doc(null))).toBe(false);
    expect(hasWebGL({ createElement: () => { throw new Error('no'); } } as unknown as Document)).toBe(false);
  });
  it('true with a context', () => expect(hasWebGL(doc({}))).toBe(true));
});
