import { runStructuredInteraction } from './gemini-client';
import { SUPPORTED_LANGUAGES, type LocalizedContent, type SupportedLocale } from '@/lib/types/playkit';

export async function localizePlayKitContent(params: {
  targetLocale: SupportedLocale;
  appName: string;
  listing: {
    title: string;
    shortDescription: string;
    fullDescription: string;
  };
  screenCopy: Array<{
    screenshotId: string;
    headline: string;
    subtitle: string;
  }>;
  marketingSnippet: string;
}): Promise<LocalizedContent> {
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code === params.targetLocale);
  if (!lang) {
    throw new Error(`Unsupported locale: ${params.targetLocale}`);
  }

  const prompt = [
    `Localize the following Google Play Store app listing, screenshot headlines, and marketing blurb into ${lang.name} (${lang.nativeName}).`,
    `App Name: ${params.appName}`,
    `Title (keep <= 30 chars if possible): ${params.listing.title}`,
    `Short Description (keep <= 80 chars): ${params.listing.shortDescription}`,
    `Full Description: ${params.listing.fullDescription}`,
    `Marketing Blurb: ${params.marketingSnippet}`,
    `Screenshot Copy to translate:`,
    ...params.screenCopy.map(
      (s) => `- screenshotId="${s.screenshotId}": headline="${s.headline}" | subtitle="${s.subtitle}"`
    ),
    `Keep screenshot headlines crisp (2 to 6 words) so they fit cleanly on Google Play promotional banners.`,
  ].join('\n');

  const schema = {
    type: 'object',
    properties: {
      listing: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          shortDescription: { type: 'string' },
          fullDescription: { type: 'string' },
        },
        required: ['title', 'shortDescription', 'fullDescription'],
      },
      screenCopy: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            screenshotId: { type: 'string' },
            headline: { type: 'string' },
            subtitle: { type: 'string' },
          },
          required: ['screenshotId', 'headline', 'subtitle'],
        },
      },
      marketingSnippet: { type: 'string' },
    },
    required: ['listing', 'screenCopy', 'marketingSnippet'],
  };

  const scriptHint =
    lang.code === 'ur'
      ? 'Write strictly in Urdu using Perso-Arabic (Nastaliq/Urdu) script — never Devanagari, Malayalam, or Roman Urdu.'
      : lang.code === 'ar'
        ? 'Write strictly in Modern Standard Arabic using Arabic script.'
        : lang.code === 'hi'
          ? 'Write strictly in Hindi using Devanagari script.'
          : `Write strictly in natural ${lang.name}.`;

  const translated = await runStructuredInteraction<{
    listing: { title: string; shortDescription: string; fullDescription: string };
    screenCopy: Array<{ screenshotId: string; headline: string; subtitle: string }>;
    marketingSnippet: string;
  }>({
    input: `${prompt}\n${scriptHint}`,
    systemInstruction: `You are a native ${lang.name} (${lang.nativeName}) mobile app localization specialist. ${scriptHint} Produce natural, culturally idiomatic ${lang.name} copy respecting Google Play Store length guidelines.`,
    schema,
    thinkingLevel: 'medium',
  });

  return {
    locale: lang.code,
    languageName: lang.name,
    rtl: lang.rtl,
    listing: {
      title: translated.listing.title.slice(0, 30),
      shortDescription: translated.listing.shortDescription.slice(0, 80),
      fullDescription: translated.listing.fullDescription.slice(0, 4000),
    },
    screenCopy: translated.screenCopy,
    marketingSnippet: translated.marketingSnippet,
    updatedAt: new Date().toISOString(),
  };
}
