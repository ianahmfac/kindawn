/**
 * Clears device-owned data after sign-out. Photo cache and scheduled reminder cleanup
 * are added when those services land (US1/US3); PowerSync clear removes synced and
 * local-only tables now.
 */
export async function wipeDeviceLocalData(): Promise<void> {
  const { getDatabase } = await import('@/db/client');
  const { powerSync } = getDatabase();
  await powerSync.disconnectAndClear({ clearLocal: true });
}
