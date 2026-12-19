import React from 'react';
import {
  Archive,
  ArrowLeft,
  Globe,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Palette,
} from 'lucide-react';
import { ScreenshotAnalyzerPanel } from './ScreenshotAnalyzerPanel';
import { CreativeDirectionPanel } from './CreativeDirectionPanel';
import { DesignStudioEditor } from './DesignStudioEditor';
import { MarketingStudioPanel } from './MarketingStudioPanel';
import { LocalizationPanel } from './LocalizationPanel';
import { ComplianceExportPanel } from './ComplianceExportPanel';
import type { ExportRecord, PlayKitProject } from '@/lib/types/playkit';

export type WorkspaceTab =
  | 'screenshots'
  | 'direction'
  | 'editor'
  | 'marketing'
  | 'localize'
  | 'export';

interface WorkspaceProps {
  project: PlayKitProject;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
  onRecordExport: (record: ExportRecord) => Promise<void>;
  onBackDashboard: () => void;
}

const WORKSPACE_SECTIONS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'screenshots', label: '01. Screenshots', icon: ImageIcon },
  { id: 'direction', label: '02. Creative Direction', icon: Palette },
  { id: 'editor', label: '03. Design Studio', icon: Layers },
  { id: 'marketing', label: '04. Marketing & ASO', icon: Megaphone },
  { id: 'localize', label: '05. Localization', icon: Globe },
  { id: 'export', label: '06. Compliance & Export', icon: Archive },
];

export const Workspace: React.FC<WorkspaceProps> = ({
  project,
  activeTab,
  onSelectTab,
  onUpdateProject,
  onRecordExport,
  onBackDashboard,
}) => {
  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0">
      {/* Left 240px Workspace Sidebar */}
      <aside className="w-full lg:w-60 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 flex flex-col justify-between gap-6 shrink-0">
        <div className="space-y-5">
          <div>
            <button
              type="button"
              onClick={onBackDashboard}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-3 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Projects</span>
            </button>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
              {project.name}
            </h2>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {project.packageName}
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {WORKSPACE_SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block pt-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
          <div className="flex justify-between">
            <span>Screenshots</span>
            <span className="font-mono tabular-nums">{project.screenshots.length}</span>
          </div>
          <div className="flex justify-between">
            <span>Canvas Docs</span>
            <span className="font-mono tabular-nums">{project.canvases.length}</span>
          </div>
          <div className="flex justify-between">
            <span>Locales</span>
            <span className="font-mono tabular-nums">
              {Object.keys(project.localizations).length}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0 p-6 lg:p-8 overflow-y-auto">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'screenshots' && (
            <ScreenshotAnalyzerPanel
              project={project}
              onUpdateProject={onUpdateProject}
              onNextStep={() => onSelectTab('direction')}
            />
          )}
          {activeTab === 'direction' && (
            <CreativeDirectionPanel
              project={project}
              onUpdateProject={onUpdateProject}
              onOpenEditor={() => onSelectTab('editor')}
            />
          )}
          {activeTab === 'editor' && (
            <DesignStudioEditor
              project={project}
              onUpdateProject={onUpdateProject}
              onRecordExport={onRecordExport}
            />
          )}
          {activeTab === 'marketing' && (
            <MarketingStudioPanel
              project={project}
              onUpdateProject={onUpdateProject}
            />
          )}
          {activeTab === 'localize' && (
            <LocalizationPanel
              project={project}
              onUpdateProject={onUpdateProject}
              onOpenEditor={() => onSelectTab('editor')}
            />
          )}
          {activeTab === 'export' && (
            <ComplianceExportPanel
              project={project}
              onUpdateProject={onUpdateProject}
              onRecordExport={onRecordExport}
            />
          )}
        </div>
      </main>
    </div>
  );
};
