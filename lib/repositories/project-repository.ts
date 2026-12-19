import { getPlayKitDB } from '@/lib/storage/indexeddb';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import type { ExportRecord, PlayKitProject } from '@/lib/types/playkit';

export class ProjectRepository {
  async migrateToLocalOwner(ownerUid: string): Promise<void> {
    const db = await getPlayKitDB();
    const tx = db.transaction(['projects', 'exports'], 'readwrite');
    const projectStore = tx.objectStore('projects');
    const exportStore = tx.objectStore('exports');

    for (const project of await projectStore.getAll()) {
      if (project.ownerUid !== ownerUid) {
        await projectStore.put({ ...project, ownerUid });
      }
    }

    for (const record of await exportStore.getAll()) {
      if (record.ownerUid !== ownerUid) {
        await exportStore.put({ ...record, ownerUid });
      }
    }

    await tx.done;
  }

  async listByOwner(ownerUid: string): Promise<PlayKitProject[]> {
    const db = await getPlayKitDB();
    const projects = await db.getAllFromIndex('projects', 'by-owner', ownerUid);
    return projects.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }

  async getById(projectId: string, ownerUid: string): Promise<PlayKitProject | null> {
    const db = await getPlayKitDB();
    const project = await db.get('projects', projectId);
    if (!project || project.ownerUid !== ownerUid) return null;
    return project;
  }

  async save(project: PlayKitProject): Promise<PlayKitProject> {
    const db = await getPlayKitDB();
    const updated: PlayKitProject = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    await db.put('projects', updated);
    return updated;
  }

  async delete(projectId: string, ownerUid: string): Promise<void> {
    const db = await getPlayKitDB();
    const existing = await this.getById(projectId, ownerUid);
    if (!existing) return;

    // Clean up associated binary blobs in IndexedDB
    if (existing.logoAssetId) {
      await localAssetAdapter.delete(existing.logoAssetId).catch(() => undefined);
    }
    for (const shot of existing.screenshots) {
      await localAssetAdapter.delete(shot.assetId).catch(() => undefined);
    }

    await db.delete('projects', projectId);
  }

  async listExportsByOwner(ownerUid: string, limit = 12): Promise<ExportRecord[]> {
    const db = await getPlayKitDB();
    const items = await db.getAllFromIndex('exports', 'by-owner', ownerUid);
    return items
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async recordExport(record: ExportRecord): Promise<void> {
    const db = await getPlayKitDB();
    await db.put('exports', record);
  }
}

export const projectRepository = new ProjectRepository();
