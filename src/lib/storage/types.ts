export interface StorageAdapter {
  put(
    key: string,
    data: Uint8Array,
    contentType: string,
    options?: { ttlDays?: number | null }
  ): Promise<string>;
  get(location: string): Promise<ReadableStream<Uint8Array> | null>;
  delete(location: string): Promise<void>;
}
