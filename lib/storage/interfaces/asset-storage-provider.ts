export interface StoredAsset {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface AssetStorageProvider {
  upload(file: File, metadata?: Record<string, unknown>): Promise<StoredAsset>;
  getUrl(assetId: string): Promise<string>;
  delete(assetId: string): Promise<void>;
}
