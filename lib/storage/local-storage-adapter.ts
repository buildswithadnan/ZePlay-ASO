import type { AssetStorageProvider, StoredAsset } from './interfaces/asset-storage-provider';
import { getPlayKitDB, type StoredAssetRecord } from './indexeddb';

export async function readImageDimensions(
  blob: Blob
): Promise<{ width: number; height: number }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => reject(new Error('Unable to read image dimensions.'));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export class LocalIndexedDBStorageAdapter implements AssetStorageProvider {
  private urlCache = new Map<string, string>();

  async upload(file: File, metadata?: Record<string, unknown>): Promise<StoredAsset> {
    const id = crypto.randomUUID();
    let width: number | undefined;
    let height: number | undefined;

    if (file.type.startsWith('image/')) {
      try {
        const dims = await readImageDimensions(file);
        width = dims.width;
        height = dims.height;
      } catch {
        // Non-fatal if image dimensions cannot be decoded upfront.
      }
    }

    const record: StoredAssetRecord = {
      id,
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      width,
      height,
      createdAt: new Date().toISOString(),
      metadata,
      blob: file,
    };

    const db = await getPlayKitDB();
    await db.put('assets', record);

    const objectUrl = URL.createObjectURL(file);
    this.urlCache.set(id, objectUrl);

    return {
      id: record.id,
      fileName: record.fileName,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
      width: record.width,
      height: record.height,
      createdAt: record.createdAt,
      metadata: record.metadata,
    };
  }

  async uploadBlob(
    blob: Blob,
    fileName: string,
    metadata?: Record<string, unknown>
  ): Promise<StoredAsset> {
    const file = new File([blob], fileName, {
      type: blob.type || 'image/png',
      lastModified: Date.now(),
    });
    return this.upload(file, metadata);
  }

  async getUrl(assetId: string): Promise<string> {
    const cached = this.urlCache.get(assetId);
    if (cached) return cached;

    const db = await getPlayKitDB();
    const record = await db.get('assets', assetId);
    if (!record) {
      throw new Error(`Asset ${assetId} not found in local IndexedDB storage.`);
    }

    const url = URL.createObjectURL(record.blob);
    this.urlCache.set(assetId, url);
    return url;
  }

  async getRecord(assetId: string): Promise<StoredAssetRecord | undefined> {
    const db = await getPlayKitDB();
    return db.get('assets', assetId);
  }

  async getBlob(assetId: string): Promise<Blob> {
    const record = await this.getRecord(assetId);
    if (!record) {
      throw new Error(`Asset ${assetId} not found.`);
    }
    return record.blob;
  }

  /**
   * Produces a compressed, analysis-sized JPEG base64 payload transiently for Gemini vision
   * without duplicating or modifying the original stored Blob.
   */
  async getTransientBase64ForAnalysis(
    assetId: string,
    maxEdge = 1024
  ): Promise<{ base64: string; mimeType: string }> {
    const record = await this.getRecord(assetId);
    if (!record) {
      throw new Error(`Asset ${assetId} not found.`);
    }

    const objectUrl = URL.createObjectURL(record.blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Failed to decode screenshot for analysis.'));
        el.src = objectUrl;
      });

      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to create offscreen canvas for analysis.');
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const base64 = dataUrl.split(',')[1] ?? '';
      return { base64, mimeType: 'image/jpeg' };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  async delete(assetId: string): Promise<void> {
    const cached = this.urlCache.get(assetId);
    if (cached) {
      URL.revokeObjectURL(cached);
      this.urlCache.delete(assetId);
    }
    const db = await getPlayKitDB();
    await db.delete('assets', assetId);
  }

  revokeAllUrls(): void {
    for (const url of this.urlCache.values()) {
      URL.revokeObjectURL(url);
    }
    this.urlCache.clear();
  }
}
