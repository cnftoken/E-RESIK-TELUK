import { afterAll, describe, expect, it } from 'vitest';

import { createLocalStorage, readLocalFile } from '@/lib/storage/local';

const key = `test-${Date.now()}.txt`;

afterAll(async () => {
  await createLocalStorage().delete(`/api/files/${key}`);
});

describe('local storage adapter', () => {
  it('menyimpan dan membaca berkas lalu menghapusnya', async () => {
    const adapter = createLocalStorage();
    const data = new TextEncoder().encode('isi berkas');

    const url = await adapter.put(key, data, 'text/plain');
    expect(url).toBe(`/api/files/${key}`);

    const stream = await adapter.get(url);
    const read = stream ? new Uint8Array(await new Response(stream).arrayBuffer()) : null;
    expect(read).not.toBeNull();
    expect(new TextDecoder().decode(read ?? new Uint8Array())).toBe('isi berkas');

    await adapter.delete(url);
    expect(await readLocalFile(key)).toBeNull();
    expect(await adapter.get(url)).toBeNull();
  });
});
