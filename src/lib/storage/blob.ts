import { del, get, put } from '@vercel/blob';

import type { StorageAdapter } from './types';

export function createBlobStorage(): StorageAdapter {
  return {
    async put(key, data, contentType, options) {
      const buffer = new ArrayBuffer(data.byteLength);
      new Uint8Array(buffer).set(data);
      const result = await put(key, new Blob([buffer]), {
        access: 'private',
        contentType,
        ...(options?.ttlDays === null ? {} : { ttlDays: options?.ttlDays ?? 1 }),
      });
      return result.url;
    },
    async get(location) {
      const result = await get(location, { access: 'private' });
      if (!result || result.statusCode !== 200) return null;
      return result.stream;
    },
    async delete(location) {
      await del(location);
    },
  };
}
