import 'server-only';

import { getEnv } from '@/env';

import { createLocalStorage } from './local';

import type { StorageAdapter } from './types';

export type { StorageAdapter } from './types';

export async function getStorage(): Promise<StorageAdapter> {
  const env = getEnv();
  if (env.STORAGE_DRIVER === 'blob') {
    const { createBlobStorage } = await import('./blob');
    return createBlobStorage();
  }
  return createLocalStorage();
}
