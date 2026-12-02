import { del, get, put } from '@vercel/blob';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createBlobStorage } from '@/lib/storage/blob';

vi.mock('@vercel/blob', () => ({
  del: vi.fn(),
  get: vi.fn(),
  put: vi.fn(),
}));

const putMock = vi.mocked(put);
const getMock = vi.mocked(get);
const deleteMock = vi.mocked(del);

afterEach(() => vi.clearAllMocks());

describe('private Blob storage adapter (FR-LAP-07)', () => {
  it('stores files in private Blob storage with one-day retention', async () => {
    putMock.mockResolvedValue({
      url: 'https://private.blob.vercel-storage.com/report.csv',
    } as unknown as Awaited<ReturnType<typeof put>>);

    const location = await createBlobStorage().put(
      'report-exports/report.csv',
      new TextEncoder().encode('laporan'),
      'text/csv'
    );

    expect(location).toBe('https://private.blob.vercel-storage.com/report.csv');
    expect(putMock).toHaveBeenCalledWith('report-exports/report.csv', expect.any(Blob), {
      access: 'private',
      contentType: 'text/csv',
      ttlDays: 1,
    });
  });

  it('reads only through the private Blob SDK and deletes by location', async () => {
    getMock.mockResolvedValue({
      statusCode: 200,
      stream: new globalThis.ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('isi privat'));
          controller.close();
        },
      }),
    } as unknown as Awaited<ReturnType<typeof get>>);

    const adapter = createBlobStorage();
    const stream = await adapter.get('https://private.blob.vercel-storage.com/report.csv');

    expect(getMock).toHaveBeenCalledWith('https://private.blob.vercel-storage.com/report.csv', {
      access: 'private',
    });

    expect(stream).not.toBeNull();
    expect(await new Response(stream).text()).toBe('isi privat');

    await adapter.delete('https://private.blob.vercel-storage.com/report.csv');
    expect(deleteMock).toHaveBeenCalledWith('https://private.blob.vercel-storage.com/report.csv');
  });

  it('stores operational files without an automatic expiry', async () => {
    putMock.mockResolvedValue({
      url: 'https://private.blob.vercel-storage.com/operasional/photo.jpg',
    } as unknown as Awaited<ReturnType<typeof put>>);

    await createBlobStorage().put(
      'operasional/schedule/photo.jpg',
      new Uint8Array([0xff, 0xd8, 0xff]),
      'image/jpeg',
      { ttlDays: null }
    );

    expect(putMock).toHaveBeenCalledWith('operasional/schedule/photo.jpg', expect.any(Blob), {
      access: 'private',
      contentType: 'image/jpeg',
    });
  });

  it('returns no stream when the private blob does not exist', async () => {
    getMock.mockResolvedValue(null);

    await expect(createBlobStorage().get('missing')).resolves.toBeNull();
  });
});
