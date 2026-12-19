import React, { useState } from 'react';
import { Globe, Layers, Sparkles } from 'lucide-react';
import { authorizedPost } from '@/src/lib/api-client';
import {
  buildDefaultConcepts,
  createPhoneScreenshotDocument,
} from '@/lib/editor/document-schema';
import {
  SUPPORTED_LANGUAGES,
  type LocalizedContent,
  type PlayKitProject,
  type SupportedLocale,
} from '@/lib/types/playkit';

interface LocalizationPanelProps {
  project: PlayKitProject;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
  onOpenEditor: () => void;
}

export const LocalizationPanel: React.FC<LocalizationPanelProps> = ({
  project,
  onUpdateProject,
  onOpenEditor,
}) => {
  const [selectedLocale, setSelectedLocale] = useState<SupportedLocale>('ur');
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canvasNotice, setCanvasNotice] = useState<string | null>(null);

  const activeLocalization = project.localizations[selectedLocale];
  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLocale)!;

  const handleTranslate = async () => {
    setError(null);
    setTranslating(true);
    try {
      const screenCopy = project.screenshots.map((shot, idx) => {
        const doc = project.canvases.find(
          (c) => c.kind === 'screenshot_phone' && c.screenshotId === shot.id
        );
        const headlineLayer = doc?.layers.find((l) => l.name === 'Headline');
        const subtitleLayer = doc?.layers.find((l) => l.name === 'Subtitle');
        return {
          screenshotId: shot.id,
          headline:
            headlineLayer?.text ||
            project.analysis?.screens[idx]?.suggestedHeadline ||
            `${project.name} Screen ${idx + 1}`,
          subtitle:
            subtitleLayer?.text ||
            project.analysis?.screens[idx]?.suggestedSubtitle ||
            project.description.slice(0, 64),
        };
      });

      const { localized } = await authorizedPost<{ localized: LocalizedContent }>(
        '/api/ai/localize',
        {
          targetLocale: selectedLocale,
          appName: project.name,
          listing: {
            title: project.marketing?.listing.title || project.name,
            shortDescription:
              project.marketing?.listing.shortDescription || project.description.slice(0, 80),
            fullDescription:
              project.marketing?.listing.fullDescription || project.description,
          },
          screenCopy,
          marketingSnippet:
            project.marketing?.hooks[0]?.text || project.description.slice(0, 140),
        }
      );

      await onUpdateProject({
        ...project,
        localizations: {
          ...project.localizations,
          [selectedLocale]: localized,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Localization request failed.');
    } finally {
      setTranslating(false);
    }
  };

  const handleUpdateLocalized = (patch: Partial<LocalizedContent>) => {
    if (!activeLocalization) return;
    void onUpdateProject({
      ...project,
      localizations: {
        ...project.localizations,
        [selectedLocale]: {
          ...activeLocalization,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      },
    });
  };

  const handleSpawnLocalizedCanvases = async () => {
    if (!activeLocalization || project.screenshots.length === 0) return;
    const concept =
      project.concepts.find((c) => c.id === project.selectedConceptId) ||
      project.concepts[0] ||
      buildDefaultConcepts(project)[0];

    const newDocs = project.screenshots.map((shot, idx) => {
      const copy = activeLocalization.screenCopy.find((s) => s.screenshotId === shot.id);
      const doc = createPhoneScreenshotDocument({
        project,
        screenshot: shot,
        index: idx,
        concept,
        headline: copy?.headline,
        subtitle: copy?.subtitle,
      });
      return {
        ...doc,
        id: `screenshot_phone-${selectedLocale}-${shot.id}`,
        name: `${langMeta.code.toUpperCase()} Phone ${idx + 1}`,
        locale: selectedLocale,
      };
    });

    const filtered = project.canvases.filter(
      (c) => !(c.kind === 'screenshot_phone' && c.locale === selectedLocale)
    );
    await onUpdateProject({
      ...project,
      canvases: [...filtered, ...newDocs],
    });
    setCanvasNotice(
      `Created ${newDocs.length} localized ${langMeta.name} canvas layouts in Design Studio.`
    );
    setTimeout(() => setCanvasNotice(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            8-Language Localization &amp; RTL Studio
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Localize store listings, screenshot headlines, and marketing copy with native RTL support for Urdu and Arabic.
          </p>
        </div>

        <button
          type="button"
          onClick={handleTranslate}
          disabled={translating}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>{translating ? `Translating to ${langMeta.name}...` : `Generate ${langMeta.name} Localization`}</span>
        </button>
      </div>

      {/* Language Selector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isReady = Boolean(project.localizations[lang.code]);
          const isSelected = selectedLocale === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => setSelectedLocale(lang.code)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                <span>{lang.name}</span>
                {lang.rtl && <span className="text-[10px] font-mono text-blue-600">RTL</span>}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang.nativeName}
              </div>
              <div className="text-[10px] mt-2 font-medium text-slate-400">
                {isReady ? 'Translated' : 'Not generated'}
              </div>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {canvasNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{canvasNotice}</span>
          <button
            type="button"
            onClick={onOpenEditor}
            className="font-semibold underline cursor-pointer"
          >
            Open Design Studio
          </button>
        </div>
      )}

      {!activeLocalization ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
          <Globe className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            No {langMeta.name} ({langMeta.nativeName}) translation generated yet.
          </p>
          <button
            type="button"
            onClick={handleTranslate}
            disabled={translating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Translate to {langMeta.name}</span>
          </button>
        </div>
      ) : (
        <div
          dir={activeLocalization.rtl ? 'rtl' : 'ltr'}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3" dir="ltr">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {activeLocalization.languageName} · Direction:{' '}
              <span className="font-mono font-semibold">
                {activeLocalization.rtl ? 'RTL (Right-to-Left)' : 'LTR (Left-to-Right)'}
              </span>
            </div>
            {project.screenshots.length > 0 && (
              <button
                type="button"
                onClick={handleSpawnLocalizedCanvases}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>Create Localized Canvas Set</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Localized App Title ({activeLocalization.listing.title.length}/30)
              </label>
              <input
                type="text"
                value={activeLocalization.listing.title}
                onChange={(e) =>
                  handleUpdateLocalized({
                    listing: { ...activeLocalization.listing, title: e.target.value },
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Localized Short Description ({activeLocalization.listing.shortDescription.length}/80)
              </label>
              <input
                type="text"
                value={activeLocalization.listing.shortDescription}
                onChange={(e) =>
                  handleUpdateLocalized({
                    listing: {
                      ...activeLocalization.listing,
                      shortDescription: e.target.value,
                    },
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Localized Full Description ({activeLocalization.listing.fullDescription.length}/4000)
            </label>
            <textarea
              rows={6}
              value={activeLocalization.listing.fullDescription}
              onChange={(e) =>
                handleUpdateLocalized({
                  listing: {
                    ...activeLocalization.listing,
                    fullDescription: e.target.value,
                  },
                })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 leading-relaxed"
            />
          </div>

          {activeLocalization.screenCopy.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                Localized Screenshot Headlines
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeLocalization.screenCopy.map((item, idx) => (
                  <div
                    key={item.screenshotId || idx}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2"
                  >
                    <input
                      type="text"
                      value={item.headline}
                      onChange={(e) => {
                        const nextCopy = activeLocalization.screenCopy.map((sc, sIdx) =>
                          sIdx === idx ? { ...sc, headline: e.target.value } : sc
                        );
                        handleUpdateLocalized({ screenCopy: nextCopy });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={item.subtitle}
                      onChange={(e) => {
                        const nextCopy = activeLocalization.screenCopy.map((sc, sIdx) =>
                          sIdx === idx ? { ...sc, subtitle: e.target.value } : sc
                        );
                        handleUpdateLocalized({ screenCopy: nextCopy });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
