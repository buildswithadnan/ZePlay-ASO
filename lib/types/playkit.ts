export type SupportedLocale = 'en' | 'ur' | 'ar' | 'es' | 'fr' | 'de' | 'pt' | 'hi';

export interface LanguageOption {
  code: SupportedLocale;
  name: string;
  nativeName: string;
  rtl: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', rtl: false },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', rtl: true },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', rtl: true },
  { code: 'es', name: 'Spanish', nativeName: 'Español', rtl: false },
  { code: 'fr', name: 'French', nativeName: 'Français', rtl: false },
  { code: 'de', name: 'German', nativeName: 'Deutsch', rtl: false },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', rtl: false },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', rtl: false },
];

export const PLAY_STORE_CATEGORIES = [
  'Productivity',
  'Finance',
  'Health & Fitness',
  'Education',
  'Business',
  'Tools',
  'Lifestyle',
  'Photography',
  'Shopping',
  'Social',
  'Travel & Local',
  'Food & Drink',
  'Music & Audio',
  'Art & Design',
  'Entertainment',
] as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  lastSeenAt: string;
}

export interface BrandColors {
  primary: string;
  secondary: string;
  accent: string;
}

export interface ScreenshotAssetRecord {
  id: string;
  assetId: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  order: number;
  createdAt: string;
}

export interface ScreenAnalysisItem {
  screenshotId: string;
  screenTitle: string;
  detectedElements: string[];
  suggestedHeadline: string;
  suggestedSubtitle: string;
  highlightFeature: string;
}

export interface ScreenshotAnalysisResult {
  appPurpose: string;
  coreFeatures: string[];
  visualIdentity: string;
  colorPalette: string[];
  uiPatterns: string[];
  userBenefits: string[];
  targetAudience: string;
  marketingOpportunities: string[];
  screens: ScreenAnalysisItem[];
  analyzedAt: string;
}

export type CreativeConceptStyle = 'minimal_professional' | 'premium_modern' | 'bold_marketing';

export interface CreativeConcept {
  id: string;
  style: CreativeConceptStyle;
  title: string;
  rationale: string;
  palette: {
    background: string;
    backgroundEnd: string;
    surface: string;
    accent: string;
    textPrimary: string;
    textSecondary: string;
  };
  typography: {
    displayFont: string;
    bodyFont: string;
    headlineWeight: number;
  };
  backgroundStyle: 'gradient' | 'geometric' | 'editorial_grid';
  screenshotComposition: 'centered_elevated' | 'angled_showcase' | 'top_bleed' | 'floating_cards';
  headlineStrategy: string;
  deviceStyle: 'obsidian_frame' | 'titanium_frame' | 'frameless_glass';
}

export type CanvasKind = 'screenshot_phone' | 'screenshot_tablet' | 'feature_graphic' | 'app_icon';

export type CanvasLayerType =
  | 'background'
  | 'shape'
  | 'device_frame'
  | 'screenshot'
  | 'logo'
  | 'text'
  | 'icon'
  | 'image';

export interface CanvasLayer {
  id: string;
  type: CanvasLayerType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  groupId?: string;
  // Background / shape props
  shapeKind?: 'rect' | 'circle' | 'pill' | 'accent_line';
  fill?: string;
  gradientFrom?: string;
  gradientTo?: string;
  gradientAngle?: number;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
  shadowBlur?: number;
  shadowColor?: string;
  shadowOpacity?: number;
  shadowOffsetY?: number;
  // Text props
  text?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  align?: 'left' | 'center' | 'right';
  // Image / screenshot / logo / svg props
  assetId?: string;
  svgMarkup?: string;
  deviceStyle?: 'obsidian_frame' | 'titanium_frame' | 'frameless_glass';
}

export interface CanvasDocument {
  id: string;
  projectId: string;
  kind: CanvasKind;
  name: string;
  width: number;
  height: number;
  screenshotId?: string;
  locale?: SupportedLocale;
  backgroundColor: string;
  layers: CanvasLayer[];
  updatedAt: string;
}

export type MarketingAngle =
  | 'problem_focused'
  | 'benefit_focused'
  | 'curiosity_driven'
  | 'feature_focused'
  | 'productivity_focused'
  | 'emotional'
  | 'professional'
  | 'direct_response';

export interface MarketingHook {
  id: string;
  angle: MarketingAngle;
  text: string;
}

export interface PlayStoreListingCopy {
  title: string;
  shortDescription: string;
  fullDescription: string;
  featureHighlights: string[];
  keywords: string[];
}

export interface MarketingChannelsCopy {
  linkedinPost: string;
  xPost: string;
  instagramCaption: string;
  facebookPost: string;
  productHuntTagline: string;
  productHuntDescription: string;
  websiteHeroHeadline: string;
  websiteHeroSubheadline: string;
  emailSubject: string;
  emailBody: string;
}

export interface AsoKeywordGroups {
  primaryKeywords: string[];
  secondaryKeywords: string[];
  longTailKeywords: string[];
  featureKeywords: string[];
  audienceKeywords: string[];
}

export interface MarketingSuite {
  hooks: MarketingHook[];
  listing: PlayStoreListingCopy;
  channels: MarketingChannelsCopy;
  aso: AsoKeywordGroups;
  generatedAt: string;
}

export interface LocalizedContent {
  locale: SupportedLocale;
  languageName: string;
  rtl: boolean;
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
  updatedAt: string;
}

export interface PlayKitProject {
  id: string;
  ownerUid: string;
  name: string;
  category: string;
  description: string;
  packageName: string;
  developerName: string;
  targetAudience: string;
  targetCountries: string;
  language: SupportedLocale;
  brandColors: BrandColors;
  logoAssetId?: string;
  screenshots: ScreenshotAssetRecord[];
  analysis?: ScreenshotAnalysisResult;
  concepts: CreativeConcept[];
  selectedConceptId?: string;
  canvases: CanvasDocument[];
  marketing?: MarketingSuite;
  localizations: Record<string, LocalizedContent>;
  createdAt: string;
  updatedAt: string;
}

export interface ExportRecord {
  id: string;
  projectId: string;
  projectName: string;
  ownerUid: string;
  kind: 'zip_package' | 'app_icon' | 'feature_graphic' | 'screenshot';
  fileName: string;
  format: 'png' | 'jpeg' | 'zip';
  sizeBytes: number;
  createdAt: string;
}
