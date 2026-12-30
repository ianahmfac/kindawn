import * as SecureStore from 'expo-secure-store';

export type SecureStoreAdapter = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};

export type SupabaseStorageAdapter = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};

export type ChunkedStorageOptions = {
  /** Character chunk size, kept below SecureStore's historical ~2 KB value limit. */
  chunkSize?: number;
};

const CHUNK_MARKER = '__kindawn_chunked_v1__:';
const DEFAULT_CHUNK_SIZE = 1000;

function chunkKey(key: string, index: number): string {
  return `${key}.chunk.${index}`;
}

function parseChunkCount(raw: string): number | null {
  if (!raw.startsWith(CHUNK_MARKER)) return null;
  try {
    const parsed: unknown = JSON.parse(raw.slice(CHUNK_MARKER.length));
    if (
      parsed &&
      typeof parsed === 'object' &&
      'count' in parsed &&
      typeof parsed.count === 'number' &&
      Number.isInteger(parsed.count) &&
      parsed.count > 0
    ) {
      return parsed.count;
    }
  } catch {
    return null;
  }
  return null;
}

async function deleteChunks(
  adapter: SecureStoreAdapter,
  key: string,
  from: number,
  toExclusive: number,
): Promise<void> {
  for (let index = from; index < toExclusive; index += 1) {
    await adapter.deleteItemAsync(chunkKey(key, index));
  }
}

/**
 * Session JSON can exceed a single SecureStore item limit on iOS and Android.
 * Values larger than chunkSize are split across keys; the item key stores only a
 * small marker with the chunk count. Tokens never touch SQLite or diagnostics.
 */
export function createChunkedSecureStore(
  adapter: SecureStoreAdapter,
  options: ChunkedStorageOptions = {},
): SupabaseStorageAdapter {
  const chunkSize = options.chunkSize ?? DEFAULT_CHUNK_SIZE;

  return {
    async getItem(key: string): Promise<string | null> {
      const raw = await adapter.getItemAsync(key);
      if (raw === null) return null;
      const count = parseChunkCount(raw);
      if (count === null) {
        return raw.startsWith(CHUNK_MARKER) ? null : raw;
      }
      const chunks: string[] = [];
      for (let index = 0; index < count; index += 1) {
        const chunk = await adapter.getItemAsync(chunkKey(key, index));
        if (chunk === null) return null;
        chunks.push(chunk);
      }
      return chunks.join('');
    },

    async setItem(key: string, value: string): Promise<void> {
      const previousRaw = await adapter.getItemAsync(key);
      const previousCount = previousRaw === null ? null : parseChunkCount(previousRaw);

      if (value.length <= chunkSize) {
        await adapter.setItemAsync(key, value);
        if (previousCount !== null) {
          await deleteChunks(adapter, key, 0, previousCount);
        }
        return;
      }

      const chunkCount = Math.ceil(value.length / chunkSize);
      for (let index = 0; index < chunkCount; index += 1) {
        const chunk = value.slice(index * chunkSize, (index + 1) * chunkSize);
        await adapter.setItemAsync(chunkKey(key, index), chunk);
      }
      await adapter.setItemAsync(key, `${CHUNK_MARKER}${JSON.stringify({ count: chunkCount })}`);

      if (previousCount !== null && previousCount > chunkCount) {
        await deleteChunks(adapter, key, chunkCount, previousCount);
      }
    },

    async removeItem(key: string): Promise<void> {
      const raw = await adapter.getItemAsync(key);
      const count = raw === null ? null : parseChunkCount(raw);
      await adapter.deleteItemAsync(key);
      if (count !== null) {
        await deleteChunks(adapter, key, 0, count);
      }
    },
  };
}

export const expoSecureStoreAdapter: SecureStoreAdapter = {
  getItemAsync: (key) =>
    SecureStore.getItemAsync(key, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }),
  setItemAsync: (key, value) =>
    SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }),
  deleteItemAsync: (key) =>
    SecureStore.deleteItemAsync(key, {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    }),
};
