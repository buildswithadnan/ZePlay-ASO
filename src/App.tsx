import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getActiveIdToken,
  signOutGoogle,
  subscribeAuthState,
  toUserProfile,
  verifyServerSession,
} from '@/lib/firebase/auth';
import { projectRepository } from '@/lib/repositories/project-repository';
import { userRepository } from '@/lib/repositories/user-repository';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import { AuthGate } from './components/AuthGate';
import { TopBar } from './components/TopBar';
import { Dashboard } from './components/Dashboard';
import { CreateProjectModal } from './components/CreateProjectModal';
import { Workspace, type WorkspaceTab } from './components/Workspace';
import { normalizeProjectColors } from '@/lib/utils/color';
import type { ExportRecord, PlayKitProject, UserProfile } from '@/lib/types/playkit';

const LOCAL_SESSION_KEY = 'playkit-local-session';

function createLocalProfile(): UserProfile {
  return {
    uid: 'local-playkit-user',
    email: '',
    displayName: 'Local Developer',
    photoURL: '',
    lastSeenAt: new Date().toISOString(),
  };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [localSession, setLocalSession] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [projects, setProjects] = useState<PlayKitProject[]>([]);
  const [exportsHistory, setExportsHistory] = useState<ExportRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('screenshots');
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('playkit-theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('playkit-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('playkit-theme', 'light');
    }
  }, [darkMode]);

  const loadUserWorkspaceData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [userProjects, userExports] = await Promise.all([
        projectRepository.listByOwner(uid),
        projectRepository.listExportsByOwner(uid),
      ]);
      const normalizedProjects = userProjects.map(normalizeProjectColors);
      setProjects(normalizedProjects);
      setExportsHistory(userExports);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeAuthState(async (firebaseUser) => {
      if (localStorage.getItem(LOCAL_SESSION_KEY) === 'true') {
        setLocalSession(true);
        setUser(createLocalProfile());
        setAuthError(null);
        try {
          await loadUserWorkspaceData('local-playkit-user');
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Unable to load local workspace data.'
          );
        } finally {
          setAuthReady(true);
        }
        return;
      }

      setLocalSession(false);
      if (!firebaseUser) {
        setUser(null);
        setProjects([]);
        setExportsHistory([]);
        setActiveProjectId(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = toUserProfile(firebaseUser);
        const token = await getActiveIdToken();
        if (token) {
          await verifyServerSession(token);
        }
        await userRepository.upsert(profile);
        setUser(profile);
        setAuthError(null);
        await loadUserWorkspaceData(profile.uid);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify Google authentication session.'
        );
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      unsubscribe();
      localAssetAdapter.revokeAllUrls();
    };
  }, [loadUserWorkspaceData]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const handleCreateProject = async (project: PlayKitProject) => {
    const saved = await projectRepository.save(normalizeProjectColors(project));
    setProjects((prev) => [saved, ...prev]);
    setActiveProjectId(saved.id);
    setActiveTab('screenshots');
  };

  const handleUpdateProject = async (updated: PlayKitProject) => {
    const saved = await projectRepository.save(normalizeProjectColors(updated));
    setProjects((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!user) return;
    await projectRepository.delete(projectId, user.uid);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
  };

  const handleRecordExport = async (record: ExportRecord) => {
    await projectRepository.recordExport(record);
    setExportsHistory((prev) => [record, ...prev].slice(0, 12));
  };

  const handleSignOut = async () => {
    if (localSession) {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setLocalSession(false);
      setUser(null);
      setProjects([]);
      setExportsHistory([]);
      setActiveProjectId(null);
      return;
    }
    await signOutGoogle();
    setActiveProjectId(null);
  };

  const handleContinueLocally = () => {
    localStorage.setItem(LOCAL_SESSION_KEY, 'true');
    setLocalSession(true);
    setUser(createLocalProfile());
    setAuthError(null);
    void loadUserWorkspaceData('local-playkit-user')
      .catch((err) => {
        setAuthError(err instanceof Error ? err.message : 'Unable to load local workspace data.');
      })
      .finally(() => setAuthReady(true));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Restoring PlayKit AI session...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        externalError={authError}
        onContinueLocally={handleContinueLocally}
        onSignedIn={() => {
          setAuthError(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      <TopBar
        user={user}
        activeView={activeProject ? 'workspace' : 'dashboard'}
        activeProjectName={activeProject?.name}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onNavigateDashboard={() => setActiveProjectId(null)}
        onOpenNewProject={() => setShowNewProjectModal(true)}
        onSignOut={() => void handleSignOut()}
      />

      {activeProject ? (
        <Workspace
          project={activeProject}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onUpdateProject={handleUpdateProject}
          onRecordExport={handleRecordExport}
          onBackDashboard={() => setActiveProjectId(null)}
        />
      ) : (
        <main className="flex-1">
          <Dashboard
            projects={projects}
            exportsHistory={exportsHistory}
            loading={loadingData}
            localSession={localSession}
            onCreateProject={() => setShowNewProjectModal(true)}
            onOpenProject={(projectId, tab) => {
              setActiveProjectId(projectId);
              setActiveTab(tab || 'screenshots');
            }}
            onDeleteProject={handleDeleteProject}
          />
        </main>
      )}

      {showNewProjectModal && (
        <CreateProjectModal
          ownerUid={user.uid}
          onClose={() => setShowNewProjectModal(false)}
          onCreate={handleCreateProject}
        />
      )}
    </div>
  );
}
