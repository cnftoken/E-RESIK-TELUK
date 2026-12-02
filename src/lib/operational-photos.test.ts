import { describe, expect, it } from 'vitest';

import {
  MAX_OPERATIONAL_PHOTO_SIZE,
  hasValidImageSignature,
  validateOperationalPhotoCount,
  validateOperationalPhotoMetadata,
} from './operational-photos';

describe('validasi dokumentasi operasional', () => {
  it('menerima hingga lima foto total dan menolak jumlah di atas batas', () => {
    expect(() => validateOperationalPhotoCount(4, 1)).not.toThrow();
    expect(() => validateOperationalPhotoCount(4, 2)).toThrow('maksimal 5 foto');
    expect(() => validateOperationalPhotoCount(0, 0)).toThrow('maksimal 5 foto');
  });

  it('menerima gambar sampai 5 MB dan menolak format atau ukuran yang tidak valid', () => {
    expect(() =>
      validateOperationalPhotoMetadata('image/jpeg', MAX_OPERATIONAL_PHOTO_SIZE)
    ).not.toThrow();
    expect(() =>
      validateOperationalPhotoMetadata('image/jpeg', MAX_OPERATIONAL_PHOTO_SIZE + 1)
    ).toThrow('maksimal 5 MB');
    expect(() => validateOperationalPhotoMetadata('image/svg+xml', 10)).toThrow(
      'JPEG, PNG, atau WebP'
    );
  });

  it('memastikan signature isi berkas cocok dengan tipe gambar', () => {
    expect(hasValidImageSignature(new Uint8Array([0xff, 0xd8, 0xff]), 'image/jpeg')).toBe(true);
    expect(hasValidImageSignature(new Uint8Array([0xff, 0xd8, 0x00]), 'image/jpeg')).toBe(false);
    expect(
      hasValidImageSignature(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        'image/png'
      )
    ).toBe(true);
  });
});
