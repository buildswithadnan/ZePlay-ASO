import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import { fixScreenshotAsset } from '@/lib/compliance/auto-fix';
import { authorizedPost } from '@/src/lib/api-client';
import {
  buildDefaultConcepts,
  generateProjectCanvasSuite,
} from '@/lib/editor/document-schema';
import type {
  CreativeConcept,
  MarketingSuite,
  PlayKitProject,
  ScreenshotAnalysisResult,
  ScreenshotAssetRecord,
} from '@/lib/types/playkit';

interface ScreenshotAnalyzerPanelProps {
  project: PlayKitProject;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
  onNextStep: () => void;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;

const ScreenshotPreviewCard: React.FC<{
  shot: ScreenshotAssetRecord;
  index: number;
  total: number;
  fixing: boolean;
  onMove: (index: number, delta: -1 | 1) => void;
  onReplace: (index: number, file: File) => void;
  onRemove: (index: number) => void;
  onAutoFix: (index: number) => void;
}> = ({ shot, index, total, fixing, onMove, onReplace, onRemove, onAutoFix }) => {
  const [url, setUrl] = useState<string | null>(null);
  const minDim = Math.min(shot.width || 0, shot.height || 0);
  const maxDim = Math.max(shot.width || 0, shot.height || 0);
  const dimsOk =
    minDim >= 320 &&
    maxDim <= 3840 &&
    maxDim <= minDim * 2 &&
    shot.sizeBytes <= MAX_FILE_BYTES;
  const ratioLabel = minDim > 0 ? (maxDim / minDim).toFixed(2) : '—';

  useEffect(() => {
    let mounted = true;
    localAssetAdapter
      .getUrl(shot.assetId)
      .then((u) => {
        if (mounted) setUrl(u);
      })
      .catch(() => {
        if (mounted) setUrl(null);
      });
    return () => {
      mounted = false;
    };
  }, [shot.assetId]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
      <div className="aspect-[9/16] max-h-72 bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden border-b border-slate-200 dark:border-slate-800">
        {url ? (
          <img
            src={url}
            alt={shot.fileName}
            className="w-full h-full object-contain"
          />
        ) : (
          <span className="text-xs text-slate-400">Loading preview...</span>
        )}
      </div>

      <div className="p-3 space-y-2.5">
        <div>
          <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
            {index + 1}. {shot.fileName}
          </p>
          <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {shot.width}×{shot.height} · {(shot.sizeBytes / 1024).toFixed(0)} KB
          </p>
          {!dimsOk && (
            <button
              type="button"
              disabled={fixing}
              onClick={() => onAutoFix(index)}
              className="mt-1.5 w-full inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-semibold rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" />
              <span>
                {fixing ? 'Fixing...' : `Fix Ratio (${ratioLabel}:1 → 2:1)`}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-1 pt-1">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMove(index, -1)}
              aria-label="Move screenshot left"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={index === total - 1}
              onClick={() => onMove(index, 1)}
              aria-label="Move screenshot right"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1">
            <label
              title="Replace screenshot"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onReplace(index, file);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => onRemove(index)}
              aria-label="Remove screenshot"
              className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-red-600 hover:border-red-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ScreenshotAnalyzerPanel: React.FC<ScreenshotAnalyzerPanelProps> = ({
  project,
  onUpdateProject,
  onNextStep,
}) => {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [kitStatus, setKitStatus] = useState<string | null>(null);
  const [fixingShotId, setFixingShotId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFilesAdded = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setError(null);
    setUploading(true);
    try {
      const nextShots = [...project.screenshots];
      for (const file of files) {
        if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
          throw new Error(`Unsupported format for "${file.name}". Use PNG or JPEG.`);
        }
        if (file.size > MAX_FILE_BYTES) {
          throw new Error(`"${file.name}" exceeds the 8 MB Google Play limit.`);
        }
        const stored = await localAssetAdapter.upload(file, {
          role: 'screenshot',
          projectId: project.id,
        });
        nextShots.push({
          id: crypto.randomUUID(),
          assetId: stored.id,
          fileName: stored.fileName,
          mimeType: stored.mimeType,
          width: stored.width || 1080,
          height: stored.height || 1920,
          sizeBytes: stored.sizeBytes,
          order: nextShots.length,
          createdAt: stored.createdAt,
        });
      }

      const activeConcept =
        project.concepts.find((c) => c.id === project.selectedConceptId) ||
        project.concepts[0] ||
        buildDefaultConcepts(project)[0];

      const updated: PlayKitProject = {
        ...project,
        screenshots: nextShots,
        canvases: generateProjectCanvasSuite(
          { ...project, screenshots: nextShots },
          activeConcept
        ),
      };
      await onUpdateProject(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload screenshots.');
    } finally {
      setUploading(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= project.screenshots.length) return;
    const next = [...project.screenshots];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const normalized = next.map((s, idx) => ({ ...s, order: idx }));
    await onUpdateProject({ ...project, screenshots: normalized });
  };

  const handleReplace = async (index: number, file: File) => {
    setError(null);
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') {
      setError('Replacement screenshot must be PNG or JPEG.');
      return;
    }
    const oldShot = project.screenshots[index];
    const stored = await localAssetAdapter.upload(file, { role: 'screenshot' });
    await localAssetAdapter.delete(oldShot.assetId).catch(() => undefined);

    const next = project.screenshots.map((s, idx) =>
      idx === index
        ? {
            ...s,
            assetId: stored.id,
            fileName: stored.fileName,
            mimeType: stored.mimeType,
            width: stored.width || 1080,
            height: stored.height || 1920,
            sizeBytes: stored.sizeBytes,
          }
        : s
    );
    const nextCanvases = project.canvases.map((doc) => ({
      ...doc,
      layers: doc.layers.map((layer) =>
        layer.assetId === oldShot.assetId
          ? { ...layer, assetId: stored.id, name: `Screen: ${stored.fileName}` }
          : layer
      ),
      updatedAt: new Date().toISOString(),
    }));
    await onUpdateProject({ ...project, screenshots: next, canvases: nextCanvases });
  };

  const handleAutoFixScreenshot = async (index: number) => {
    const shot = project.screenshots[index];
    if (!shot) return;
    setError(null);
    setFixingShotId(shot.id);
    try {
      const { updatedShot, oldAssetId } = await fixScreenshotAsset(shot);
      const nextShots = project.screenshots.map((s, idx) =>
        idx === index ? updatedShot : s
      );
      const nextCanvases = project.canvases.map((doc) => ({
        ...doc,
        layers: doc.layers.map((layer) =>
          layer.assetId === oldAssetId
            ? { ...layer, assetId: updatedShot.assetId, name: `Screen: ${updatedShot.fileName}` }
            : layer
        ),
        updatedAt: new Date().toISOString(),
      }));
      await localAssetAdapter.delete(oldAssetId).catch(() => undefined);
      await onUpdateProject({
        ...project,
        screenshots: nextShots,
        canvases: nextCanvases,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to auto-fix screenshot dimensions.');
    } finally {
      setFixingShotId(null);
    }
  };

  const handleRemove = async (index: number) => {
    const removed = project.screenshots[index];
    await localAssetAdapter.delete(removed.assetId).catch(() => undefined);
    const next = project.screenshots
      .filter((_, i) => i !== index)
      .map((s, idx) => ({ ...s, order: idx }));
    await onUpdateProject({ ...project, screenshots: next });
  };

  const handleAnalyzeWithGemini = async () => {
    if (project.screenshots.length === 0) {
      setError('Upload at least one Android screenshot before running Gemini analysis.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const transientPayloads = await Promise.all(
        project.screenshots.slice(0, 10).map(async (shot) => {
          const { base64, mimeType } = await localAssetAdapter.getTransientBase64ForAnalysis(
            shot.assetId,
            1024
          );
          return {
            screenshotId: shot.id,
            fileName: shot.fileName,
            mimeType,
            base64,
          };
        })
      );

      const { analysis } = await authorizedPost<{ analysis: ScreenshotAnalysisResult }>(
        '/api/ai/analyze-screenshots',
        {
          appName: project.name,
          category: project.category,
          description: project.description,
          targetAudience: project.targetAudience,
          screenshots: transientPayloads,
        }
      );

      const activeConcept =
        project.concepts.find((c) => c.id === project.selectedConceptId) ||
        project.concepts[0] ||
        buildDefaultConcepts(project)[0];

      const updatedProject: PlayKitProject = {
        ...project,
        analysis,
      };
      updatedProject.canvases = generateProjectCanvasSuite(updatedProject, activeConcept);
      await onUpdateProject(updatedProject);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenshot analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerateFullKit = async () => {
    if (project.screenshots.length === 0) {
      setError('Upload at least one Android screenshot before generating the full launch kit.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      setKitStatus('1/3 Analyzing real Android screenshots...');
      const transientPayloads = await Promise.all(
        project.screenshots.slice(0, 10).map(async (shot) => {
          const { base64, mimeType } = await localAssetAdapter.getTransientBase64ForAnalysis(
            shot.assetId,
            1024
          );
          return {
            screenshotId: shot.id,
            fileName: shot.fileName,
            mimeType,
            base64,
          };
        })
      );

      const { analysis } = await authorizedPost<{ analysis: ScreenshotAnalysisResult }>(
        '/api/ai/analyze-screenshots',
        {
          appName: project.name,
          category: project.category,
          description: project.description,
          targetAudience: project.targetAudience,
          screenshots: transientPayloads,
        }
      );

      setKitStatus('2/3 Generating creative directions & marketing copy...');
      const [directionsRes, marketingRes] = await Promise.all([
        authorizedPost<{ concepts: CreativeConcept[] }>('/api/ai/creative-direction', {
          appName: project.name,
          category: project.category,
          description: project.description,
          brandColors: project.brandColors,
          analysis,
        }),
        authorizedPost<{ marketing: MarketingSuite }>('/api/ai/marketing', {
          appName: project.name,
          category: project.category,
          description: project.description,
          developerName: project.developerName,
          targetAudience: project.targetAudience,
          targetCountries: project.targetCountries,
          analysis,
        }),
      ]);

      const concepts =
        directionsRes.concepts.length > 0 ? directionsRes.concepts : buildDefaultConcepts(project);
      const selectedConcept = concepts[0];

      setKitStatus('3/3 Building screenshot, banner & icon canvases...');
      const updatedProject: PlayKitProject = {
        ...project,
        analysis,
        concepts,
        selectedConceptId: selectedConcept.id,
        marketing: marketingRes.marketing,
      };
      updatedProject.canvases = generateProjectCanvasSuite(updatedProject, selectedConcept);
      await onUpdateProject(updatedProject);
      setKitStatus(null);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Full launch kit generation failed.');
      setKitStatus(null);
    } finally {
      setAnalyzing(false);
    }
  };

  const updateAnalysisField = async (patch: Partial<ScreenshotAnalysisResult>) => {
    if (!project.analysis) return;
    await onUpdateProject({
      ...project,
      analysis: {
        ...project.analysis,
        ...patch,
      },
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Screenshots &amp; Gemini Vision Analysis
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Upload your real Android screenshots. Files stay in browser IndexedDB and are processed transiently during analysis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleGenerateFullKit}
            disabled={analyzing || project.screenshots.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>{kitStatus || (analyzing ? 'Generating...' : 'Generate Full Launch Kit')}</span>
          </button>
          <button
            type="button"
            onClick={handleAnalyzeWithGemini}
            disabled={analyzing || project.screenshots.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <span>{analyzing && !kitStatus ? 'Analyzing...' : 'Analyze Only'}</span>
          </button>
          <button
            type="button"
            onClick={onNextStep}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer whitespace-nowrap"
          >
            <span>Creative Direction</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Drag & Drop Uploader */}
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files) void handleFilesAdded(e.dataTransfer.files);
        }}
        className={`block rounded-xl border-2 border-dashed p-8 text-center transition-colors cursor-pointer ${
          dragging
            ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/20'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400'
        }`}
      >
        <UploadCloud className="w-8 h-8 text-blue-600 mx-auto mb-2.5" />
        <p className="text-sm font-semibold text-slate-900 dark:text-white mb-1">
          {uploading ? 'Saving screenshots to IndexedDB...' : 'Drop Android screenshots here or browse files'}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          PNG or JPEG · 320px–3840px · Max 8 MB each · Original files preserved untouched
        </p>
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void handleFilesAdded(e.target.files);
          }}
        />
      </label>

      {/* Uploaded Screenshots Grid */}
      {project.screenshots.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {project.screenshots.map((shot, idx) => (
            <ScreenshotPreviewCard
              key={shot.id}
              shot={shot}
              index={idx}
              total={project.screenshots.length}
              fixing={fixingShotId === shot.id}
              onMove={handleMove}
              onReplace={handleReplace}
              onRemove={handleRemove}
              onAutoFix={handleAutoFixScreenshot}
            />
          ))}
        </div>
      )}

      {/* Structured Analysis Editor */}
      {project.analysis && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Extracted Product Insights (Editable)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Review and refine Gemini’s findings before generating creative templates or marketing copy.
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Application Purpose
              </label>
              <textarea
                rows={3}
                value={project.analysis.appPurpose}
                onChange={(e) => void updateAnalysisField({ appPurpose: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Visual Identity &amp; UI Patterns
              </label>
              <textarea
                rows={3}
                value={project.analysis.visualIdentity}
                onChange={(e) => void updateAnalysisField({ visualIdentity: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Core Features (one per line)
              </label>
              <textarea
                rows={4}
                value={project.analysis.coreFeatures.join('\n')}
                onChange={(e) =>
                  void updateAnalysisField({
                    coreFeatures: e.target.value.split('\n').filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                User Benefits &amp; Marketing Opportunities (one per line)
              </label>
              <textarea
                rows={4}
                value={project.analysis.userBenefits.join('\n')}
                onChange={(e) =>
                  void updateAnalysisField({
                    userBenefits: e.target.value.split('\n').filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Detected Color Swatches */}
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-2">
              Extracted Color Palette
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {project.analysis.colorPalette.map((hex, i) => (
                <div key={`${hex}-${i}`} className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-300">
                  <span
                    className="w-5 h-5 rounded border border-slate-300 dark:border-slate-700"
                    style={{ backgroundColor: hex }}
                  />
                  <span>{hex}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Per-screen suggested headlines */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
              Per-Screenshot Headline Suggestions
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {project.analysis.screens.map((scr, idx) => (
                <div
                  key={scr.screenshotId || idx}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                >
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Screen {idx + 1} · {scr.screenTitle}
                  </div>
                  <input
                    type="text"
                    value={scr.suggestedHeadline}
                    onChange={(e) => {
                      const nextScreens = project.analysis!.screens.map((item, sIdx) =>
                        sIdx === idx ? { ...item, suggestedHeadline: e.target.value } : item
                      );
                      void updateAnalysisField({ screens: nextScreens });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={scr.suggestedSubtitle}
                    onChange={(e) => {
                      const nextScreens = project.analysis!.screens.map((item, sIdx) =>
                        sIdx === idx ? { ...item, suggestedSubtitle: e.target.value } : item
                      );
                      void updateAnalysisField({ screens: nextScreens });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
