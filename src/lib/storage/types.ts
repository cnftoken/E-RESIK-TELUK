export interface StorageAdapter {
  put(key: string, data: Uint8Array, contentType: string): Promise<string>;
  delete(url: string): Promise<void>;
}
