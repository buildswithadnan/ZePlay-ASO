import { runStructuredInteraction } from './gemini-client';
import { normalizeHexColor } from '@/lib/utils/color';
import type { ScreenshotAnalysisResult } from '@/lib/types/playkit';

export interface TransientScreenshotInput {
  screenshotId: string;
  fileName: string;
  mimeType: string;
  base64: string;
}

export interface AnalyzeScreenshotsParams {
  appName: string;
  category: string;
  description: string;
  targetAudience: string;
  screenshots: TransientScreenshotInput[];
}

export async function analyzeAppScreenshots(
  params: AnalyzeScreenshotsParams
): Promise<ScreenshotAnalysisResult> {
  const contentBlocks: Array<
    | { type: 'text'; text: string }
    | { type: 'image'; mime_type: string; data: string }
  > = [
    {
      type: 'text',
      text: [
        `Analyze these ${params.screenshots.length} Android app screenshots for "${params.appName}" (Category: ${params.category}).`,
        `Developer description: ${params.description || 'Not provided'}`,
        `Target audience: ${params.targetAudience || 'General Android users'}`,
        `Screenshots order & IDs (return one screens entry per screenshot in exact order using these exact screenshotId values):`,
        ...params.screenshots.map(
          (s, idx) => `${idx + 1}. screenshotId="${s.screenshotId}" (${s.fileName})`
        ),
        `Important: Ground every feature, UI pattern, and headline strictly in what is visibly present in the screenshots and developer description. Never invent unsupported capabilities. Extract hex color codes observed in the UI WITH a leading # (e.g. #2563EB).`,
      ].join('\n'),
    },
  ];

  for (const shot of params.screenshots) {
    contentBlocks.push({
      type: 'image',
      mime_type: shot.mimeType,
      data: shot.base64,
    });
  }

  const schema = {
    type: 'object',
    properties: {
      appPurpose: { type: 'string' },
      coreFeatures: { type: 'array', items: { type: 'string' } },
      visualIdentity: { type: 'string' },
      colorPalette: { type: 'array', items: { type: 'string' } },
      uiPatterns: { type: 'array', items: { type: 'string' } },
      userBenefits: { type: 'array', items: { type: 'string' } },
      targetAudience: { type: 'string' },
      marketingOpportunities: { type: 'array', items: { type: 'string' } },
      screens: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            screenshotId: { type: 'string' },
            screenTitle: { type: 'string' },
            detectedElements: { type: 'array', items: { type: 'string' } },
            suggestedHeadline: { type: 'string' },
            suggestedSubtitle: { type: 'string' },
            highlightFeature: { type: 'string' },
          },
          required: [
            'screenshotId',
            'screenTitle',
            'detectedElements',
            'suggestedHeadline',
            'suggestedSubtitle',
            'highlightFeature',
          ],
        },
      },
    },
    required: [
      'appPurpose',
      'coreFeatures',
      'visualIdentity',
      'colorPalette',
      'uiPatterns',
      'userBenefits',
      'targetAudience',
      'marketingOpportunities',
      'screens',
    ],
  };

  const result = await runStructuredInteraction<Omit<ScreenshotAnalysisResult, 'analyzedAt'>>({
    input: contentBlocks,
    systemInstruction:
      'You are an expert Google Play Store product analyst and ASO creative director. Inspect the provided Android screenshots carefully and return accurate, grounded structured JSON. Keep suggestedHeadline crisp (3 to 6 words) and suggestedSubtitle clear (6 to 12 words). Always prefix hex codes with # (like #2563EB) in colorPalette.',
    schema,
    thinkingLevel: 'medium',
  });

  const normalizedScreens = params.screenshots.map((inputShot, idx) => {
    const matched =
      result.screens.find((s) => s.screenshotId === inputShot.screenshotId) ||
      result.screens[idx];
    if (matched) {
      return {
        ...matched,
        screenshotId: inputShot.screenshotId,
      };
    }
    return {
      screenshotId: inputShot.screenshotId,
      screenTitle: inputShot.fileName,
      detectedElements: [],
      suggestedHeadline: result.coreFeatures[idx] || params.appName,
      suggestedSubtitle: result.userBenefits[idx] || result.appPurpose.slice(0, 72),
      highlightFeature: result.coreFeatures[idx] || params.category,
    };
  });

  return {
    ...result,
    colorPalette: (result.colorPalette ?? []).map((c) => normalizeHexColor(c, '#2563EB')),
    screens: normalizedScreens,
    analyzedAt: new Date().toISOString(),
  };
}
