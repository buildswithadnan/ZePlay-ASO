import React, { useState } from 'react';
import { ArrowRight, Check, RefreshCw, Sparkles } from 'lucide-react';
import { authorizedPost } from '@/src/lib/api-client';
import { generateProjectCanvasSuite } from '@/lib/editor/document-schema';
import { normalizeConcept } from '@/lib/utils/color';
import type { CreativeConcept, PlayKitProject } from '@/lib/types/playkit';

interface CreativeDirectionPanelProps {
  project: PlayKitProject;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
  onOpenEditor: () => void;
}

const STYLE_LABELS: Record<CreativeConcept['style'], string> = {
  minimal_professional: '01. Minimal Professional',
  premium_modern: '02. Premium Modern',
  bold_marketing: '03. Bold Marketing',
};

export const CreativeDirectionPanel: React.FC<CreativeDirectionPanelProps> = ({
  project,
  onUpdateProject,
  onOpenEditor,
}) => {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateConcepts = async () => {
    setError(null);
    setGenerating(true);
    try {
      const { concepts } = await authorizedPost<{ concepts: CreativeConcept[] }>(
        '/api/ai/creative-direction',
        {
          appName: project.name,
          category: project.category,
          description: project.description,
          brandColors: project.brandColors,
          analysis: project.analysis,
        }
      );

      const selected = concepts[0];
      const nextProject: PlayKitProject = {
        ...project,
        concepts,
        selectedConceptId: selected?.id,
      };
      if (selected) {
        nextProject.canvases = generateProjectCanvasSuite(nextProject, selected);
      }
      await onUpdateProject(nextProject);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate creative directions.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSelectConcept = async (concept: CreativeConcept) => {
    const nextProject: PlayKitProject = {
      ...project,
      selectedConceptId: concept.id,
      canvases: generateProjectCanvasSuite(project, concept),
    };
    await onUpdateProject(nextProject);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Creative Direction Concepts
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select or regenerate a visual system to build a cohesive Play Store screenshot sequence, feature banner, and icon.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleGenerateConcepts}
            disabled={generating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {generating ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? 'Generating Concepts...' : 'Regenerate with Gemini'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenEditor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer whitespace-nowrap"
          >
            <span>Open Design Studio</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {project.concepts.map((rawConcept) => {
          const concept = normalizeConcept(rawConcept);
          const isSelected = concept.id === project.selectedConceptId;
          return (
            <div
              key={concept.id}
              className={`rounded-xl border transition-colors bg-white dark:bg-slate-900 flex flex-col overflow-hidden ${
                isSelected
                  ? 'border-blue-600 ring-1 ring-blue-600'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {/* Visual Swatch Banner */}
              <div
                className="p-6 border-b border-slate-200/50 dark:border-slate-800"
                style={{
                  background: `linear-gradient(135deg, ${concept.palette.background}, ${concept.palette.backgroundEnd})`,
                  color: concept.palette.textPrimary,
                }}
              >
                <p className="text-xs font-medium opacity-80 mb-2">
                  {STYLE_LABELS[concept.style]}
                </p>
                <h3 className="font-display text-xl font-bold mb-1.5">{concept.title}</h3>
                <p className="text-xs opacity-85 leading-relaxed">{concept.rationale}</p>
              </div>

              {/* Specs */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-4 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block mb-1.5">
                      Color Palette
                    </span>
                    <div className="flex items-center gap-2">
                      {[
                        concept.palette.background,
                        concept.palette.backgroundEnd,
                        concept.palette.accent,
                        concept.palette.textPrimary,
                      ].map((hex, i) => (
                        <div key={i} className="flex items-center gap-1">
                          <span
                            className="w-5 h-5 rounded border border-slate-300 dark:border-slate-700"
                            style={{ backgroundColor: hex }}
                          />
                        </div>
                      ))}
                      <span className="font-mono text-[11px] text-slate-500 ml-1">
                        {concept.palette.accent}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Typography</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {concept.typography.displayFont}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Device Style</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {concept.deviceStyle.replace('_', ' ')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Composition</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {concept.screenshotComposition.replace('_', ' ')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Backdrop</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {concept.backgroundStyle.replace('_', ' ')}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 dark:text-slate-400 block mb-0.5">
                      Headline Strategy
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {concept.headlineStrategy}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSelectConcept(concept)}
                  className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                  <span>{isSelected ? 'Active Creative System' : 'Apply This Direction'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
