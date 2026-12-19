import type { AssetStorageProvider } from './interfaces/asset-storage-provider';
import { LocalIndexedDBStorageAdapter } from './local-storage-adapter';

const localAdapter = new LocalIndexedDBStorageAdapter();

/**
 * Active storage provider.
 * Implements AssetStorageProvider using IndexedDB + Object URLs for zero-cost local persistence.
 * Replaceable with future ZeImage adapter without changing editor or repository code.
 */
export const assetStorageProvider: AssetStorageProvider = localAdapter;
export const localAssetAdapter = localAdapter;
