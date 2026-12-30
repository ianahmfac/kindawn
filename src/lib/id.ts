import { secureRandomBytes } from './random';

const MAX_UUID_V7_TIMESTAMP = 0xffffffffffff;
const HEX_DIGITS = '0123456789abcdef';
const UUID_V7_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export type UuidV7Options = {
  /** Unix epoch milliseconds; defaults to Date.now(). Must fit in 48 bits. */
  now?: number;
  /** Returns 16 random bytes. Tests inject deterministic bytes; the app uses secureRandomBytes. */
  random?: (length: number) => Uint8Array;
};

/** Generates a time-sortable UUIDv7 for local-first records created on any device. */
export function uuidv7(options: UuidV7Options = {}): string {
  const timestamp = options.now ?? Date.now();
  if (!Number.isSafeInteger(timestamp) || timestamp < 0 || timestamp > MAX_UUID_V7_TIMESTAMP) {
    throw new RangeError('UUIDv7 timestamp must be a non-negative 48-bit integer');
  }
  const randomBytes = (options.random ?? secureRandomBytes)(16);
  if (randomBytes.length !== 16) {
    throw new RangeError('UUIDv7 random source must return exactly 16 bytes');
  }

  const bytes = Uint8Array.from(randomBytes);
  const timestampBits = BigInt(timestamp);
  for (let index = 0; index < 6; index += 1) {
    bytes[index] = Number((timestampBits >> BigInt(40 - index * 8)) & 0xffn);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[7] = (bytes[7] & 0x3f) | 0x80;

  let output = '';
  for (let index = 0; index < 16; index += 1) {
    if (index === 4 || index === 6 || index === 8 || index === 10) {
      output += '-';
    }
    const byte = bytes[index];
    output += HEX_DIGITS[byte >> 4] + HEX_DIGITS[byte & 0x0f];
  }
  return output;
}

export function isUuidV7(value: string): boolean {
  return UUID_V7_PATTERN.test(value);
}

/** Extracts the Unix epoch milliseconds encoded in a UUIDv7, or null when invalid. */
export function uuidv7Timestamp(value: string): number | null {
  if (!isUuidV7(value)) return null;
  return parseInt(`${value.slice(0, 8)}${value.slice(9, 13)}`, 16);
}
