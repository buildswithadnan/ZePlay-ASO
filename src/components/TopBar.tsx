import React from 'react';
import { LogOut, Moon, Plus, Sun } from 'lucide-react';
import type { UserProfile } from '@/lib/types/playkit';

interface TopBarProps {
  user: UserProfile;
  activeView: 'dashboard' | 'workspace';
  activeProjectName?: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigateDashboard: () => void;
  onOpenNewProject: () => void;
  onExitLocalWorkspace: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  user,
  activeView,
  activeProjectName,
  darkMode,
  onToggleDarkMode,
  onNavigateDashboard,
  onOpenNewProject,
  onExitLocalWorkspace,
}) => {
  return (
    <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-6 flex items-center justify-between gap-8 shrink-0">
      {/* Zone 1: Brand / Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onNavigateDashboard}
          className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          PlayKit AI
        </button>
        {activeView === 'workspace' && activeProjectName && (
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 min-w-0">
            <span aria-hidden="true">/</span>
            <span className="truncate font-medium text-slate-900 dark:text-slate-100 max-w-[240px]">
              {activeProjectName}
            </span>
          </div>
        )}
      </div>

      {/* Zone 2: Clean single-line navigation links */}
      <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
        <button
          type="button"
          onClick={onNavigateDashboard}
          className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            activeView === 'dashboard'
              ? 'text-slate-900 dark:text-white underline underline-offset-4 decoration-blue-600'
              : 'hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Projects
        </button>
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{darkMode ? 'Light' : 'Dark'}</span>
        </button>
      </nav>

      {/* Zone 3: User profile & primary action */}
      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden sm:flex items-center gap-2.5">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-semibold flex items-center justify-center">
              {(user.displayName[0] || 'P').toUpperCase()}
            </div>
          )}
          <div className="text-left leading-tight max-w-[160px]">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {user.displayName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenNewProject}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </button>

        <button
          type="button"
          onClick={onExitLocalWorkspace}
          title="Exit local workspace"
          aria-label="Exit local workspace"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
