import { isUuidV7, uuidv7, uuidv7Timestamp } from './id';

const fixedRandom = (fill: number) => (length: number) => {
  const bytes = new Uint8Array(length);
  bytes.fill(fill);
  return bytes;
};

describe('uuidv7', () => {
  it('encodes the timestamp, version 7, and RFC 9562 variant bits', () => {
    const timestamp = Date.UTC(2026, 11, 29, 3, 0, 0);
    const id = uuidv7({ now: timestamp, random: fixedRandom(0xab) });

    expect(isUuidV7(id)).toBe(true);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuidv7Timestamp(id)).toBe(timestamp);
    expect(id[14]).toBe('7');
    expect(['8', '9', 'a', 'b']).toContain(id[19]);
    expect(isUuidV7(uuidv7({ now: timestamp, random: fixedRandom(0x00) }))).toBe(true);
  });

  it('is time-sortable when the random bits are equal', () => {
    const earlier = uuidv7({ now: 1_700_000_000_000, random: fixedRandom(1) });
    const later = uuidv7({ now: 1_700_000_000_001, random: fixedRandom(1) });
    expect(earlier < later).toBe(true);
  });

  it('rejects out-of-range timestamps and wrong random byte lengths', () => {
    expect(() => uuidv7({ now: -1, random: fixedRandom(1) })).toThrow(RangeError);
    expect(() => uuidv7({ now: 2 ** 49, random: fixedRandom(1) })).toThrow(RangeError);
    expect(() => uuidv7({ now: 1, random: () => new Uint8Array(4) })).toThrow(RangeError);
  });

  it('validates existing identifiers', () => {
    expect(isUuidV7('not-a-uuid')).toBe(false);
    expect(uuidv7Timestamp('00000000-0000-4000-8000-000000000000')).toBeNull();
  });
});
