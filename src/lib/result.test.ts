import { err, isErr, isOk, mapResult, ok, unwrapOr } from './result';

describe('Result helpers', () => {
  it('creates and narrows ok values', () => {
    const result = ok(42);
    expect(isOk(result)).toBe(true);
    expect(isErr(result)).toBe(false);
    expect(result.ok && result.value).toBe(42);
  });

  it('creates and narrows error values', () => {
    const result = err('not_found');
    expect(isErr(result)).toBe(true);
    expect(isOk(result)).toBe(false);
    expect(result.ok === false && result.error).toBe('not_found');
  });

  it('maps only successful values and unwraps with a fallback', () => {
    expect(mapResult(ok(2), (value) => value * 3)).toEqual(ok(6));
    expect(mapResult(err('bad'), (value: number) => value * 3)).toEqual(err('bad'));
    expect(unwrapOr(ok('a'), 'fallback')).toBe('a');
    expect(unwrapOr(err('bad'), 'fallback')).toBe('fallback');
  });
});
