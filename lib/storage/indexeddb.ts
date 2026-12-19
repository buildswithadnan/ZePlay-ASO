import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { ExportRecord, PlayKitProject, UserProfile } from '@/lib/types/playkit';

export interface StoredAssetRecord {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  createdAt: string;
  metadata?: Record<string, unknown>;
  blob: Blob;
}

interface PlayKitDBSchema extends DBSchema {
  assets: {
    key: string;
    value: StoredAssetRecord;
  };
  projects: {
    key: string;
    value: PlayKitProject;
    indexes: { 'by-owner': string };
  };
  users: {
    key: string;
    value: UserProfile;
  };
  exports: {
    key: string;
    value: ExportRecord;
    indexes: { 'by-owner': string; 'by-project': string };
  };
}

const DB_NAME = 'playkit-ai-studio';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PlayKitDBSchema>> | null = null;

export function getPlayKitDB(): Promise<IDBPDatabase<PlayKitDBSchema>> {
  if (typeof window === 'undefined') {
    throw new Error('IndexedDB is only available in browser environments.');
  }
  if (!dbPromise) {
    dbPromise = openDB<PlayKitDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-owner', 'ownerUid');
        }
        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'uid' });
        }
        if (!db.objectStoreNames.contains('exports')) {
          const exportStore = db.createObjectStore('exports', { keyPath: 'id' });
          exportStore.createIndex('by-owner', 'ownerUid');
          exportStore.createIndex('by-project', 'projectId');
        }
      },
    });
  }
  return dbPromise;
}
