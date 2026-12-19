import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Download,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Search,
  Trash2,
} from 'lucide-react';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import type { ExportRecord, PlayKitProject } from '@/lib/types/playkit';

interface DashboardProps {
  projects: PlayKitProject[];
  exportsHistory: ExportRecord[];
  loading: boolean;
  localSession: boolean;
  onCreateProject: () => void;
  onOpenProject: (projectId: string, initialTab?: 'screenshots' | 'direction' | 'editor' | 'marketing' | 'localize' | 'export') => void;
  onDeleteProject: (projectId: string) => Promise<void>;
}

const ProjectThumbnail: React.FC<{ project: PlayKitProject }> = ({ project }) => {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const assetId = project.screenshots[0]?.assetId || project.logoAssetId;
    if (!assetId) {
      setThumbUrl(null);
      return;
    }
    localAssetAdapter
      .getUrl(assetId)
      .then((url) => {
        if (active) setThumbUrl(url);
      })
      .catch(() => {
        if (active) setThumbUrl(null);
      });
    return () => {
      active = false;
    };
  }, [project.screenshots, project.logoAssetId]);

  if (thumbUrl) {
    return (
      <img
        src={thumbUrl}
        alt={`${project.name} preview`}
        className="w-full h-full object-cover"
      />
    );
  }

  return (
    <div
      className="w-full h-full flex items-center justify-center text-white font-display font-bold text-2xl"
      style={{
        background: `linear-gradient(135deg, ${project.brandColors.primary}, ${project.brandColors.secondary})`,
      }}
    >
      {(project.name[0] || 'P').toUpperCase()}
    </div>
  );
};

export const Dashboard: React.FC<DashboardProps> = ({
  projects,
  exportsHistory,
  loading,
  localSession,
  onCreateProject,
  onOpenProject,
  onDeleteProject,
}) => {
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = projects.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.packageName.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      await onDeleteProject(id);
    } finally {
      setDeletingId(null);
    }
  };

  const latestProject = projects[0];

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-10">
      {/* Studio Overview & Quick Actions */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            {localSession
              ? 'Local-only workspace · Browser IndexedDB'
              : 'IndexedDB Local Workspace · Google OAuth Verified'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Play Store Projects
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onCreateProject}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Create Project</span>
          </button>

          {latestProject && (
            <>
              <button
                type="button"
                onClick={() => onOpenProject(latestProject.id, 'editor')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>Open Canvas Editor</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenProject(latestProject.id, 'marketing')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Megaphone className="w-3.5 h-3.5 text-blue-600" />
                <span>Marketing Studio</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenProject(latestProject.id, 'export')}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-blue-600" />
                <span>Export Package</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Search & Recent Projects */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Recent Projects ({filtered.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search app or package name..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
            <ImageIcon className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-1">
              {projects.length === 0 ? 'No projects created yet' : 'No matching projects'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-5">
              Create your first Play Store publishing workspace to upload Android screenshots,
              generate editable canvas graphics, and export a compliant ZIP bundle.
            </p>
            <button
              type="button"
              onClick={onCreateProject}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Create First Project</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((project) => {
              const readyItems = [
                project.screenshots.length > 0,
                Boolean(project.analysis),
                project.canvases.length > 0,
                Boolean(project.marketing),
              ].filter(Boolean).length;

              return (
                <div
                  key={project.id}
                  onClick={() => onOpenProject(project.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onOpenProject(project.id);
                  }}
                  className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-blue-500/60 transition-colors cursor-pointer flex flex-col"
                >
                  <div className="h-40 bg-slate-100 dark:bg-slate-800 relative overflow-hidden border-b border-slate-200 dark:border-slate-800">
                    <ProjectThumbnail project={project} />
                    <button
                      type="button"
                      onClick={(e) => handleDelete(e, project.id)}
                      disabled={deletingId === project.id}
                      aria-label={`Delete ${project.name}`}
                      className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 hover:text-red-600 border border-slate-200 dark:border-slate-700 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                          {project.name}
                        </h3>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 transition-colors" />
                      </div>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate mb-2">
                        {project.packageName}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{project.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{project.screenshots.length} screenshots</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{project.canvases.length} canvases</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Saved locally · {readyItems}/4 stages</span>
                      <span className="tabular-nums">
                        {new Date(project.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Exports Table */}
      <section className="space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Recent Local Exports
        </h2>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {exportsHistory.length === 0 ? (
            <div className="px-6 py-8 text-sm text-slate-500 dark:text-slate-400 text-center">
              No exports generated yet. Export an icon, feature graphic, or publishing ZIP from any project.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">File Name</th>
                    <th className="py-3 px-4">Project</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Size</th>
                    <th className="py-3 px-4 text-right">Exported</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {exportsHistory.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 px-4 font-mono text-slate-900 dark:text-slate-100">
                        {exp.fileName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                        {exp.projectName}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                        {exp.kind.replace('_', ' ')} ({exp.format.toUpperCase()})
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {(exp.sizeBytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-500 dark:text-slate-400">
                        {new Date(exp.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
