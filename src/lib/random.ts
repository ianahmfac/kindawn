import { getRandomBytes } from 'expo-crypto';

/** Cryptographically secure random bytes on device. Tests inject deterministic bytes instead. */
export function secureRandomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError('Random byte length must be a positive integer');
  }
  return getRandomBytes(length);
}
