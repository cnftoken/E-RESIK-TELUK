export const MAX_OPERATIONAL_PHOTO_COUNT = 5;
export const MAX_OPERATIONAL_PHOTO_SIZE = 5 * 1024 * 1024;

const PHOTO_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function getOperationalPhotoExtension(contentType: string): string | null {
  return PHOTO_EXTENSIONS[contentType] ?? null;
}

export function validateOperationalPhotoMetadata(contentType: string, size: number): void {
  if (!getOperationalPhotoExtension(contentType)) {
    throw new Error('Format foto harus JPEG, PNG, atau WebP.');
  }
  if (size <= 0 || size > MAX_OPERATIONAL_PHOTO_SIZE) {
    throw new Error('Ukuran setiap foto harus lebih dari 0 dan maksimal 5 MB.');
  }
}

export function validateOperationalPhotoCount(existingCount: number, addedCount: number): void {
  if (
    addedCount < 1 ||
    addedCount > MAX_OPERATIONAL_PHOTO_COUNT ||
    existingCount + addedCount > MAX_OPERATIONAL_PHOTO_COUNT
  ) {
    throw new Error('Jumlah dokumentasi maksimal 5 foto.');
  }
}

export function hasValidImageSignature(bytes: Uint8Array, contentType: string): boolean {
  if (contentType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (contentType === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (contentType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}
