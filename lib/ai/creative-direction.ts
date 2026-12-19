import { runStructuredInteraction } from './gemini-client';
import { normalizeConcept } from '@/lib/utils/color';
import type { BrandColors, CreativeConcept, ScreenshotAnalysisResult } from '@/lib/types/playkit';

export async function generateCreativeDirections(params: {
  appName: string;
  category: string;
  description: string;
  brandColors: BrandColors;
  analysis?: ScreenshotAnalysisResult;
}): Promise<CreativeConcept[]> {
  const prompt = [
    `Create exactly 3 distinct Google Play Store visual creative direction concepts for "${params.appName}" (${params.category}).`,
    `App Description: ${params.description}`,
    `Brand Colors: primary=${params.brandColors.primary}, secondary=${params.brandColors.secondary}, accent=${params.brandColors.accent}`,
    params.analysis
      ? `App Analysis Summary: Purpose="${params.analysis.appPurpose}". Visual Identity="${params.analysis.visualIdentity}". Core Features=${params.analysis.coreFeatures.join(', ')}.`
      : '',
    `The 3 concepts MUST correspond to these exact 3 styles in order:`,
    `1. style="minimal_professional" (editorial clarity, architectural spacing, calm contrast)`,
    `2. style="premium_modern" (sleek dark or luminous slate gradients, refined glass surfaces, precision typography)`,
    `3. style="bold_marketing" (high-contrast conversion energy, strong primary/accent interplay, punchy display headlines)`,
    `Use readable Google Fonts like "Plus Jakarta Sans", "DM Sans", "Outfit", "Manrope", or "Bricolage Grotesque". Ensure high WCAG contrast between background and textPrimary.`,
  ]
    .filter(Boolean)
    .join('\n');

  const schema = {
    type: 'object',
    properties: {
      concepts: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            style: {
              type: 'string',
              enum: ['minimal_professional', 'premium_modern', 'bold_marketing'],
            },
            title: { type: 'string' },
            rationale: { type: 'string' },
            palette: {
              type: 'object',
              properties: {
                background: { type: 'string' },
                backgroundEnd: { type: 'string' },
                surface: { type: 'string' },
                accent: { type: 'string' },
                textPrimary: { type: 'string' },
                textSecondary: { type: 'string' },
              },
              required: [
                'background',
                'backgroundEnd',
                'surface',
                'accent',
                'textPrimary',
                'textSecondary',
              ],
            },
            typography: {
              type: 'object',
              properties: {
                displayFont: { type: 'string' },
                bodyFont: { type: 'string' },
                headlineWeight: { type: 'integer' },
              },
              required: ['displayFont', 'bodyFont', 'headlineWeight'],
            },
            backgroundStyle: {
              type: 'string',
              enum: ['gradient', 'geometric', 'editorial_grid'],
            },
            screenshotComposition: {
              type: 'string',
              enum: ['centered_elevated', 'angled_showcase', 'top_bleed', 'floating_cards'],
            },
            headlineStrategy: { type: 'string' },
            deviceStyle: {
              type: 'string',
              enum: ['obsidian_frame', 'titanium_frame', 'frameless_glass'],
            },
          },
          required: [
            'id',
            'style',
            'title',
            'rationale',
            'palette',
            'typography',
            'backgroundStyle',
            'screenshotComposition',
            'headlineStrategy',
            'deviceStyle',
          ],
        },
      },
    },
    required: ['concepts'],
  };

  const data = await runStructuredInteraction<{ concepts: CreativeConcept[] }>({
    input: prompt,
    systemInstruction:
      'You are a senior mobile brand director creating 3 distinct Google Play creative systems. Always return valid 6-digit hex color codes WITH a leading # (e.g. #F8FAFC, #0F172A) and ensure textPrimary has >= 4.5:1 contrast against background and backgroundEnd.',
    schema,
    thinkingLevel: 'low',
  });

  return (data.concepts ?? []).slice(0, 3).map(normalizeConcept);
}
