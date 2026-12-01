import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ReadableStream } from 'node:stream/web';

import type { StorageAdapter } from './types';

const ROOT = path.resolve(process.cwd(), '.local-storage');
const PUBLIC_PREFIX = '/api/files/';

function toDiskPath(key: string): string {
  const target = path.resolve(ROOT, key);
  if (target !== ROOT && !target.startsWith(`${ROOT}${path.sep}`)) {
    throw new Error('Storage key berada di luar direktori penyimpanan.');
  }
  return target;
}

function keyFromUrl(url: string): string | null {
  if (!url.startsWith(PUBLIC_PREFIX)) return null;
  return url.slice(PUBLIC_PREFIX.length);
}

export function createLocalStorage(): StorageAdapter {
  return {
    async put(key, data) {
      const target = toDiskPath(key);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, data);
      return `${PUBLIC_PREFIX}${key}`;
    },
    async get(url) {
      const key = keyFromUrl(url);
      if (!key) return null;
      const data = await readLocalFile(key);
      if (!data) return null;
      return new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(data);
          controller.close();
        },
      });
    },
    async delete(url) {
      const key = keyFromUrl(url);
      if (!key) return;
      try {
        await unlink(toDiskPath(key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    },
  };
}

export async function readLocalFile(key: string): Promise<Uint8Array | null> {
  try {
    return new Uint8Array(await readFile(toDiskPath(key)));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}
