import React, { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { authorizedPost } from '@/src/lib/api-client';
import type {
  MarketingAngle,
  MarketingSuite,
  PlayKitProject,
} from '@/lib/types/playkit';

interface MarketingStudioPanelProps {
  project: PlayKitProject;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
}

const ANGLE_LABELS: Record<MarketingAngle, string> = {
  problem_focused: 'Problem-Focused',
  benefit_focused: 'Benefit-Focused',
  curiosity_driven: 'Curiosity-Driven',
  feature_focused: 'Feature-Focused',
  productivity_focused: 'Productivity-Focused',
  emotional: 'Emotional',
  professional: 'Professional',
  direct_response: 'Direct-Response',
};

export const MarketingStudioPanel: React.FC<MarketingStudioPanelProps> = ({
  project,
  onUpdateProject,
}) => {
  const [tab, setTab] = useState<'listing' | 'hooks' | 'channels' | 'aso'>('listing');
  const [angleFilter, setAngleFilter] = useState<'all' | MarketingAngle>('all');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const { marketing } = await authorizedPost<{ marketing: MarketingSuite }>(
        '/api/ai/marketing',
        {
          appName: project.name,
          category: project.category,
          description: project.description,
          developerName: project.developerName,
          targetAudience: project.targetAudience,
          targetCountries: project.targetCountries,
          analysis: project.analysis,
        }
      );
      await onUpdateProject({ ...project, marketing });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate marketing suite.');
    } finally {
      setGenerating(false);
    }
  };

  const suite = project.marketing;

  const updateListing = (patch: Partial<MarketingSuite['listing']>) => {
    if (!suite) return;
    void onUpdateProject({
      ...project,
      marketing: {
        ...suite,
        listing: { ...suite.listing, ...patch },
      },
    });
  };

  const updateChannels = (patch: Partial<MarketingSuite['channels']>) => {
    if (!suite) return;
    void onUpdateProject({
      ...project,
      marketing: {
        ...suite,
        channels: { ...suite.channels, ...patch },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            AI Marketing &amp; ASO Studio
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            15 conversion hooks, Google Play listing copy with strict limit counters, channel announcements, and ASO keywords.
          </p>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>{generating ? 'Generating Copy...' : suite ? 'Regenerate Marketing Suite' : 'Generate Marketing Suite'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {!suite ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            Generate your complete Play Store listing copy, 15 marketing hooks, launch posts, and ASO keyword matrix grounded in your app analysis.
          </p>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{generating ? 'Generating...' : 'Generate Marketing Copy'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Sub-navigation */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {[
              { id: 'listing', label: 'Play Store Listing' },
              { id: 'hooks', label: `Marketing Hooks (${suite.hooks.length})` },
              { id: 'channels', label: 'Social & Launch Copy' },
              { id: 'aso', label: 'ASO Keywords' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Play Store Listing */}
          {tab === 'listing' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    App Title
                  </label>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      suite.listing.title.length > 30 ? 'text-red-600 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {suite.listing.title.length} / 30
                  </span>
                </div>
                <input
                  type="text"
                  value={suite.listing.title}
                  onChange={(e) => updateListing({ title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Short Description
                  </label>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      suite.listing.shortDescription.length > 80
                        ? 'text-red-600 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {suite.listing.shortDescription.length} / 80
                  </span>
                </div>
                <input
                  type="text"
                  value={suite.listing.shortDescription}
                  onChange={(e) => updateListing({ shortDescription: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Full Description
                  </label>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        suite.listing.fullDescription.length > 4000
                          ? 'text-red-600 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {suite.listing.fullDescription.length} / 4000
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText('full-desc', suite.listing.fullDescription)}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      {copiedId === 'full-desc' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === 'full-desc' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>
                <textarea
                  rows={10}
                  value={suite.listing.fullDescription}
                  onChange={(e) => updateListing({ fullDescription: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Tab 2: 15 Marketing Hooks */}
          {tab === 'hooks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAngleFilter('all')}
                  className={`px-3 py-1 text-xs rounded-md border cursor-pointer ${
                    angleFilter === 'all'
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  All Angles
                </button>
                {Object.entries(ANGLE_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAngleFilter(key as MarketingAngle)}
                    className={`px-3 py-1 text-xs rounded-md border cursor-pointer ${
                      angleFilter === key
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {suite.hooks
                  .filter((h) => angleFilter === 'all' || h.angle === angleFilter)
                  .map((hook, idx) => (
                    <div
                      key={hook.id || idx}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                          {ANGLE_LABELS[hook.angle] || hook.angle}
                        </span>
                        <p className="text-sm text-slate-900 dark:text-slate-100 leading-snug">
                          {hook.text}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(hook.id || String(idx), hook.text)}
                        className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
                      >
                        {copiedId === (hook.id || String(idx)) ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Tab 3: Social & Launch Channels */}
          {tab === 'channels' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {(
                [
                  ['linkedinPost', 'LinkedIn Launch Post', 5],
                  ['xPost', 'X (Twitter) Post', 3],
                  ['instagramCaption', 'Instagram Caption', 4],
                  ['facebookPost', 'Facebook Post', 4],
                  ['productHuntTagline', 'Product Hunt Tagline', 2],
                  ['productHuntDescription', 'Product Hunt Maker Comment', 4],
                  ['websiteHeroHeadline', 'Website Hero Headline', 2],
                  ['websiteHeroSubheadline', 'Website Hero Subheadline', 3],
                  ['emailSubject', 'Launch Email Subject', 2],
                  ['emailBody', 'Launch Email Body', 6],
                ] as const
              ).map(([field, label, rows]) => (
                <div
                  key={field}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {label}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText(field, suite.channels[field])}
                      className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline cursor-pointer"
                    >
                      {copiedId === field ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === field ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={rows}
                    value={suite.channels[field]}
                    onChange={(e) => updateChannels({ [field]: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 leading-relaxed"
                  />
                </div>
              ))}
            </div>
          )}

          {/* Tab 4: ASO Assistant */}
          {tab === 'aso' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Keyword groups derived from your verified app features and target audience. PlayKit AI intentionally omits fabricated search volume or difficulty scores.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {(
                  [
                    ['primaryKeywords', 'Primary Keywords'],
                    ['secondaryKeywords', 'Secondary Keywords'],
                    ['longTailKeywords', 'Long-Tail Queries'],
                    ['featureKeywords', 'Feature Keywords'],
                    ['audienceKeywords', 'Audience Intent Keywords'],
                  ] as const
                ).map(([groupKey, title]) => (
                  <div
                    key={groupKey}
                    className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                        {title}
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(groupKey, suite.aso[groupKey].join(', '))
                        }
                        className="text-[11px] text-blue-600 hover:underline cursor-pointer"
                      >
                        {copiedId === groupKey ? 'Copied' : 'Copy CSV'}
                      </button>
                    </div>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {suite.aso[groupKey].map((kw, i) => (
                        <li key={i} className="font-mono">
                          {kw}
                        </li>
                      ))}
                    </ul>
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
