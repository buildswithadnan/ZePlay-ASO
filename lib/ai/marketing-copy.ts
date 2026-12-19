import { runStructuredInteraction } from './gemini-client';
import type { MarketingSuite, ScreenshotAnalysisResult } from '@/lib/types/playkit';

export async function generateMarketingSuite(params: {
  appName: string;
  category: string;
  description: string;
  developerName: string;
  targetAudience: string;
  targetCountries: string;
  analysis?: ScreenshotAnalysisResult;
}): Promise<MarketingSuite> {
  const prompt = [
    `Generate a complete Google Play Store marketing, ASO, and launch copy suite for "${params.appName}" by "${params.developerName}".`,
    `Category: ${params.category}`,
    `Description: ${params.description}`,
    `Target Audience: ${params.targetAudience}`,
    `Target Countries: ${params.targetCountries}`,
    params.analysis
      ? `Verified Features from Screenshots: ${params.analysis.coreFeatures.join('; ')}. User Benefits: ${params.analysis.userBenefits.join('; ')}.`
      : '',
    `Requirements:`,
    `- hooks: Exactly 15 distinct marketing hooks covering all 8 angles: problem_focused, benefit_focused, curiosity_driven, feature_focused, productivity_focused, emotional, professional, direct_response.`,
    `- listing.title: STRICTLY <= 30 characters.`,
    `- listing.shortDescription: STRICTLY <= 80 characters.`,
    `- listing.fullDescription: Well-structured Google Play description (<= 3800 characters) grounded strictly in real app features.`,
    `- aso: Primary, secondary, long-tail, feature, and audience keywords. DO NOT invent or include fake search volume numbers or ranking percentages.`,
    `- channels: LinkedIn post, X post (<= 280 chars), Instagram caption, Facebook post, Product Hunt tagline & description, Website hero headline & subheadline, Email announcement subject & body.`,
  ]
    .filter(Boolean)
    .join('\n');

  const schema = {
    type: 'object',
    properties: {
      hooks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            angle: {
              type: 'string',
              enum: [
                'problem_focused',
                'benefit_focused',
                'curiosity_driven',
                'feature_focused',
                'productivity_focused',
                'emotional',
                'professional',
                'direct_response',
              ],
            },
            text: { type: 'string' },
          },
          required: ['id', 'angle', 'text'],
        },
      },
      listing: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          shortDescription: { type: 'string' },
          fullDescription: { type: 'string' },
          featureHighlights: { type: 'array', items: { type: 'string' } },
          keywords: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'title',
          'shortDescription',
          'fullDescription',
          'featureHighlights',
          'keywords',
        ],
      },
      channels: {
        type: 'object',
        properties: {
          linkedinPost: { type: 'string' },
          xPost: { type: 'string' },
          instagramCaption: { type: 'string' },
          facebookPost: { type: 'string' },
          productHuntTagline: { type: 'string' },
          productHuntDescription: { type: 'string' },
          websiteHeroHeadline: { type: 'string' },
          websiteHeroSubheadline: { type: 'string' },
          emailSubject: { type: 'string' },
          emailBody: { type: 'string' },
        },
        required: [
          'linkedinPost',
          'xPost',
          'instagramCaption',
          'facebookPost',
          'productHuntTagline',
          'productHuntDescription',
          'websiteHeroHeadline',
          'websiteHeroSubheadline',
          'emailSubject',
          'emailBody',
        ],
      },
      aso: {
        type: 'object',
        properties: {
          primaryKeywords: { type: 'array', items: { type: 'string' } },
          secondaryKeywords: { type: 'array', items: { type: 'string' } },
          longTailKeywords: { type: 'array', items: { type: 'string' } },
          featureKeywords: { type: 'array', items: { type: 'string' } },
          audienceKeywords: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'primaryKeywords',
          'secondaryKeywords',
          'longTailKeywords',
          'featureKeywords',
          'audienceKeywords',
        ],
      },
    },
    required: ['hooks', 'listing', 'channels', 'aso'],
  };

  const result = await runStructuredInteraction<Omit<MarketingSuite, 'generatedAt'>>({
    input: prompt,
    systemInstruction:
      'You are an experienced mobile app growth marketer and Google Play ASO specialist. Never fabricate search volumes, download numbers, or unsupported features. Strictly honor Google Play character limits (Title <= 30 chars, Short Description <= 80 chars, Full Description <= 4000 chars).',
    schema,
    thinkingLevel: 'medium',
  });

  // Enforce strict hard caps in case the model lands right on the edge
  return {
    ...result,
    listing: {
      ...result.listing,
      title: result.listing.title.slice(0, 30),
      shortDescription: result.listing.shortDescription.slice(0, 80),
      fullDescription: result.listing.fullDescription.slice(0, 4000),
    },
    generatedAt: new Date().toISOString(),
  };
}
