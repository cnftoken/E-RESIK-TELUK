import { del, put } from '@vercel/blob';

import type { StorageAdapter } from './types';

export function createBlobStorage(): StorageAdapter {
  return {
    async put(key, data, contentType) {
      const result = await put(key, new Blob([Uint8Array.from(data).buffer]), {
        access: 'public',
        contentType,
      });
      return result.url;
    },
    async delete(url) {
      await del(url);
    },
  };
}
