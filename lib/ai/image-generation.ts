import { runStructuredInteraction } from './gemini-client';
import { normalizeHexColor, sanitizeSvgMarkup } from '@/lib/utils/color';
import type { BrandColors } from '@/lib/types/playkit';

export interface VectorArtworkConcept {
  id: string;
  title: string;
  rationale: string;
  backgroundFrom: string;
  backgroundTo: string;
  accentColor: string;
  svgMarkup: string;
}

export async function generateVectorDesignConcepts(params: {
  kind: 'app_icon' | 'feature_graphic' | 'screenshot_bg';
  appName: string;
  category: string;
  description: string;
  brandColors: BrandColors;
}): Promise<VectorArtworkConcept[]> {
  const dimensions =
    params.kind === 'app_icon'
      ? '512x512'
      : params.kind === 'feature_graphic'
        ? '1024x500'
        : '1080x1920';

  const rolePrompt =
    params.kind === 'app_icon'
      ? `Each svgMarkup must be a self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"> representing a clean, geometric, recognizable app emblem/monogram without small unreadable text.`
      : params.kind === 'feature_graphic'
        ? `Each svgMarkup must be a self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 500"> decorative architectural/geometric backdrop motif (soft translucent shapes, curves, subtle grid lines) suitable behind headlines and a phone mockup.`
        : `Each svgMarkup must be a self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"> decorative vertical portrait backdrop motif (architectural arcs, soft radial glows, diagonal mesh lines, clean geometric accents) placed over the gradient behind a smartphone mockup and top headline.`;

  const prompt = [
    `Design 3 clean, crisp SVG artwork concepts for a Google Play ${params.kind.replace('_', ' ')} (${dimensions}) for "${params.appName}" (${params.category}).`,
    `App description: ${params.description}`,
    `Brand colors: primary=${normalizeHexColor(params.brandColors.primary, '#2563EB')}, secondary=${normalizeHexColor(params.brandColors.secondary, '#0F172A')}, accent=${normalizeHexColor(params.brandColors.accent, '#0EA5E9')}`,
    rolePrompt,
    `IMPORTANT: Prefix EVERY hex color in backgroundFrom, backgroundTo, accentColor, and inside SVG attributes with # (e.g. #F8FAFC, #0F172A).`,
  ].join('\n');

  const schema = {
    type: 'object',
    properties: {
      concepts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            rationale: { type: 'string' },
            backgroundFrom: { type: 'string' },
            backgroundTo: { type: 'string' },
            accentColor: { type: 'string' },
            svgMarkup: { type: 'string' },
          },
          required: [
            'id',
            'title',
            'rationale',
            'backgroundFrom',
            'backgroundTo',
            'accentColor',
            'svgMarkup',
          ],
        },
      },
    },
    required: ['concepts'],
  };

  const data = await runStructuredInteraction<{ concepts: VectorArtworkConcept[] }>({
    input: prompt,
    systemInstruction:
      'You are an expert vector iconographer and visual systems designer. Output clean, valid inline SVG markup using geometric primitives (<defs>, <linearGradient>, <rect>, <circle>, <path>) with zero external URLs or scripts. Always include leading # on all hex colors.',
    schema,
    thinkingLevel: 'low',
  });

  return (data.concepts ?? []).slice(0, 3).map((c, idx) => ({
    ...c,
    id: c.id || `vector-${params.kind}-${idx + 1}`,
    backgroundFrom: normalizeHexColor(c.backgroundFrom, params.brandColors.primary || '#0F172A'),
    backgroundTo: normalizeHexColor(c.backgroundTo, params.brandColors.secondary || '#1E293B'),
    accentColor: normalizeHexColor(c.accentColor, params.brandColors.accent || '#0EA5E9'),
    svgMarkup: sanitizeSvgMarkup(c.svgMarkup),
  }));
}
