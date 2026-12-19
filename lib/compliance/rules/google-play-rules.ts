export interface GooglePlayComplianceRuleset {
  version: string;
  effectiveLabel: string;
  appIcon: {
    width: number;
    height: number;
    allowedFormats: readonly ('png')[];
    requireAlphaChannel: boolean;
    maxBytes: number;
  };
  featureGraphic: {
    width: number;
    height: number;
    allowedFormats: readonly ('png' | 'jpeg')[];
    allowAlphaChannel: boolean;
    maxBytes: number;
  };
  screenshot: {
    minDimension: number;
    maxDimension: number;
    maxAspectRatioMultiplier: number;
    allowedFormats: readonly ('png' | 'jpeg')[];
    maxBytes: number;
    recommendedMinCount: number;
  };
  listing: {
    titleMax: number;
    shortDescriptionMax: number;
    fullDescriptionMax: number;
    packageNamePattern: RegExp;
  };
}

export const GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1: GooglePlayComplianceRuleset = {
  version: '2026.1',
  effectiveLabel: 'Google Play Console Technical Spec v2026.1',
  appIcon: {
    width: 512,
    height: 512,
    allowedFormats: ['png'],
    requireAlphaChannel: true,
    maxBytes: 1024 * 1024, // 1 MB
  },
  featureGraphic: {
    width: 1024,
    height: 500,
    allowedFormats: ['png', 'jpeg'],
    allowAlphaChannel: false,
    maxBytes: 15 * 1024 * 1024,
  },
  screenshot: {
    minDimension: 320,
    maxDimension: 3840,
    maxAspectRatioMultiplier: 2,
    allowedFormats: ['png', 'jpeg'],
    maxBytes: 8 * 1024 * 1024, // 8 MB
    recommendedMinCount: 2,
  },
  listing: {
    titleMax: 30,
    shortDescriptionMax: 80,
    fullDescriptionMax: 4000,
    packageNamePattern: /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/,
  },
};
