import { createChunkedSecureStore, type SecureStoreAdapter } from './auth-storage';

function createMemorySecureStore(): SecureStoreAdapter & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItemAsync: jest.fn(async (key: string) => values.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      values.delete(key);
    }),
  };
}

describe('chunked SecureStore session storage', () => {
  it('stores short values directly and returns null for unknown keys', async () => {
    const adapter = createMemorySecureStore();
    const storage = createChunkedSecureStore(adapter, { chunkSize: 10 });

    expect(await storage.getItem('session')).toBeNull();
    await storage.setItem('session', 'short');
    expect(await storage.getItem('session')).toBe('short');
    expect(adapter.values.get('session')).toBe('short');
    expect(adapter.values.size).toBe(1);
  });

  it('splits large values into bounded chunks and joins them back', async () => {
    const adapter = createMemorySecureStore();
    const storage = createChunkedSecureStore(adapter, { chunkSize: 10 });
    const value = JSON.stringify({
      access_token: 'a'.repeat(25),
      refresh_token: 'r'.repeat(25),
      user: { email: 'siti@example.test' },
    });

    await storage.setItem('session', value);

    expect(await storage.getItem('session')).toBe(value);
    expect(adapter.values.get('session')).toContain('__kindawn_chunked_v1__');
    const chunkValues = [...adapter.values.entries()].filter(([key]) => key.includes('.chunk.'));
    expect(chunkValues.length).toBe(Math.ceil(value.length / 10));
    for (const [, chunk] of chunkValues) {
      expect(chunk.length).toBeLessThanOrEqual(10);
    }
    expect(adapter.values.has('session.chunk.0')).toBe(true);
    expect(adapter.values.has('session.chunk.1')).toBe(true);
    expect(adapter.values.has(`session.chunk.${chunkValues.length - 1}`)).toBe(true);
  });

  it('removes stale chunks when a chunked value shrinks or becomes direct', async () => {
    const adapter = createMemorySecureStore();
    const storage = createChunkedSecureStore(adapter, { chunkSize: 10 });

    await storage.setItem('session', 'x'.repeat(45));
    expect(adapter.values.has('session.chunk.4')).toBe(true);

    await storage.setItem('session', 'y'.repeat(15));
    expect(await storage.getItem('session')).toBe('y'.repeat(15));
    expect(adapter.values.has('session.chunk.2')).toBe(false);
    expect(adapter.values.has('session.chunk.1')).toBe(true);

    await storage.setItem('session', 'tiny');
    expect(await storage.getItem('session')).toBe('tiny');
    expect(adapter.values.has('session.chunk.0')).toBe(false);
    expect(adapter.values.has('session.chunk.1')).toBe(false);
  });

  it('deletes chunks on remove and treats malformed markers as missing', async () => {
    const adapter = createMemorySecureStore();
    const storage = createChunkedSecureStore(adapter, { chunkSize: 10 });

    await storage.setItem('session', 'z'.repeat(25));
    await storage.removeItem('session');
    expect(await storage.getItem('session')).toBeNull();
    expect(adapter.values.size).toBe(0);

    adapter.values.set('session', '__kindawn_chunked_v1__:not-json');
    expect(await storage.getItem('session')).toBeNull();
  });

  it('round-trips Unicode values across chunk boundaries', async () => {
    const adapter = createMemorySecureStore();
    const storage = createChunkedSecureStore(adapter, { chunkSize: 7 });
    const value = 'Ibu Siti 🌱 menyimpan ASI di kulkas, 07:00 ☕';

    await storage.setItem('session', value);
    expect(await storage.getItem('session')).toBe(value);
  });
});
