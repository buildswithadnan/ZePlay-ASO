import { normalizeConcept, normalizeHexColor } from '@/lib/utils/color';
import type {
  CanvasDocument,
  CanvasLayer,
  CreativeConcept,
  PlayKitProject,
  ScreenshotAssetRecord,
} from '@/lib/types/playkit';

export function buildDefaultConcepts(project: PlayKitProject): CreativeConcept[] {
  const p = normalizeHexColor(project.brandColors.primary, '#2563EB');
  const s = normalizeHexColor(project.brandColors.secondary, '#0F172A');
  const a = normalizeHexColor(project.brandColors.accent, '#0EA5E9');

  return [
    {
      id: 'concept-minimal-professional',
      style: 'minimal_professional',
      title: 'Minimal Professional',
      rationale: 'Clean architectural light surface with high-contrast editorial headlines.',
      palette: {
        background: '#F8FAFC',
        backgroundEnd: '#E2E8F0',
        surface: '#FFFFFF',
        accent: p,
        textPrimary: '#0F172A',
        textSecondary: '#475569',
      },
      typography: {
        displayFont: 'Plus Jakarta Sans',
        bodyFont: 'DM Sans',
        headlineWeight: 700,
      },
      backgroundStyle: 'editorial_grid',
      screenshotComposition: 'centered_elevated',
      headlineStrategy: 'Concise 3–5 word value statement paired with a calm explanatory subtitle.',
      deviceStyle: 'obsidian_frame',
    },
    {
      id: 'concept-premium-modern',
      style: 'premium_modern',
      title: 'Premium Modern',
      rationale: 'Deep slate gradient stage with luminous highlights and floating device geometry.',
      palette: {
        background: s,
        backgroundEnd: '#1E293B',
        surface: '#0F172A',
        accent: a,
        textPrimary: '#F8FAFC',
        textSecondary: '#CBD5E1',
      },
      typography: {
        displayFont: 'Plus Jakarta Sans',
        bodyFont: 'DM Sans',
        headlineWeight: 800,
      },
      backgroundStyle: 'gradient',
      screenshotComposition: 'angled_showcase',
      headlineStrategy: 'Benefit-led headline with sharp feature callout pill.',
      deviceStyle: 'titanium_frame',
    },
    {
      id: 'concept-bold-marketing',
      style: 'bold_marketing',
      title: 'Bold Marketing',
      rationale: 'High-contrast brand color backdrop engineered for instant store browse conversion.',
      palette: {
        background: p,
        backgroundEnd: s,
        surface: '#FFFFFF',
        accent: a,
        textPrimary: '#FFFFFF',
        textSecondary: '#E2E8F0',
      },
      typography: {
        displayFont: 'Plus Jakarta Sans',
        bodyFont: 'DM Sans',
        headlineWeight: 800,
      },
      backgroundStyle: 'geometric',
      screenshotComposition: 'top_bleed',
      headlineStrategy: 'Action-first hook highlighting measurable user outcomes.',
      deviceStyle: 'frameless_glass',
    },
  ];
}

export function createPhoneScreenshotDocument(params: {
  project: PlayKitProject;
  screenshot: ScreenshotAssetRecord;
  index: number;
  concept: CreativeConcept;
  headline?: string;
  subtitle?: string;
  highlightFeature?: string;
  svgBackdrop?: string;
  kind?: 'screenshot_phone' | 'screenshot_tablet';
}): CanvasDocument {
  const { project, screenshot, index } = params;
  const concept = normalizeConcept(params.concept);
  const isTablet = params.kind === 'screenshot_tablet';
  const width = isTablet ? 1200 : 1080;
  const height = 1920;

  const screenAnalysis =
    project.analysis?.screens.find((s) => s.screenshotId === screenshot.id) ||
    project.analysis?.screens[index];
  const headline =
    params.headline ||
    screenAnalysis?.suggestedHeadline ||
    (index === 0 ? `${project.name} at a Glance` : `Smart Workflow #${index + 1}`);
  const subtitle =
    params.subtitle ||
    screenAnalysis?.suggestedSubtitle ||
    project.description.slice(0, 72) ||
    'Designed for effortless everyday productivity on Android.';
  const highlight =
    params.highlightFeature ||
    screenAnalysis?.highlightFeature ||
    project.analysis?.coreFeatures[index] ||
    project.category;

  const isAngled = concept.screenshotComposition === 'angled_showcase';
  const isTopBleed = concept.screenshotComposition === 'top_bleed';

  const frameW = isTablet ? 860 : 720;
  const frameH = isTablet ? 1360 : 1440;
  const frameX = Math.round((width - frameW) / 2) + (isAngled ? 20 : 0);
  const frameY = isTopBleed ? 430 : 480;
  const bezel = concept.deviceStyle === 'frameless_glass' ? 14 : 24;
  const rotation = isAngled ? (index % 2 === 0 ? -3.5 : 3.5) : 0;

  const layers: CanvasLayer[] = [
    {
      id: crypto.randomUUID(),
      type: 'background',
      name: 'Background Canvas',
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      shapeKind: 'rect',
      fill: concept.palette.background,
      gradientFrom: concept.palette.background,
      gradientTo: concept.palette.backgroundEnd,
      gradientAngle: 145,
    },
    ...(params.svgBackdrop
      ? [
          {
            id: crypto.randomUUID(),
            type: 'icon' as const,
            name: 'AI Vector Backdrop',
            x: 0,
            y: 0,
            width,
            height,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            opacity: 0.42,
            visible: true,
            locked: false,
            svgMarkup: params.svgBackdrop,
          },
        ]
      : []),
    {
      id: crypto.randomUUID(),
      type: 'shape',
      name: 'Decorative Arc',
      x: index % 2 === 0 ? -180 : width - 480,
      y: 920,
      width: 680,
      height: 680,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.16,
      visible: true,
      locked: false,
      shapeKind: 'circle',
      fill: concept.palette.accent,
    },
    {
      id: crypto.randomUUID(),
      type: 'shape',
      name: 'Feature Pill',
      x: Math.round((width - 360) / 2),
      y: 96,
      width: 360,
      height: 54,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.95,
      visible: true,
      locked: false,
      shapeKind: 'pill',
      fill: concept.palette.accent,
      cornerRadius: 27,
    },
    {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'Feature Label',
      x: Math.round((width - 340) / 2),
      y: 109,
      width: 340,
      height: 34,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      text: highlight.slice(0, 28),
      fontFamily: concept.typography.bodyFont,
      fontSize: 24,
      fontWeight: 700,
      align: 'center',
      fill: '#FFFFFF',
    },
    {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'Headline',
      x: 84,
      y: 176,
      width: width - 168,
      height: 150,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      text: headline,
      fontFamily: concept.typography.displayFont,
      fontSize: isTablet ? 74 : 68,
      fontWeight: concept.typography.headlineWeight,
      lineHeight: 1.12,
      align: 'center',
      fill: concept.palette.textPrimary,
    },
    {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'Subtitle',
      x: 110,
      y: 340,
      width: width - 220,
      height: 96,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.88,
      visible: true,
      locked: false,
      text: subtitle,
      fontFamily: concept.typography.bodyFont,
      fontSize: 34,
      fontWeight: 500,
      lineHeight: 1.32,
      align: 'center',
      fill: concept.palette.textSecondary,
    },
    {
      id: crypto.randomUUID(),
      type: 'device_frame',
      name: 'Android Device Frame',
      x: frameX,
      y: frameY,
      width: frameW,
      height: frameH,
      rotation,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      deviceStyle: concept.deviceStyle,
      fill:
        concept.deviceStyle === 'titanium_frame'
          ? '#334155'
          : concept.deviceStyle === 'frameless_glass'
            ? '#1E293B'
            : '#090D16',
      stroke: concept.deviceStyle === 'titanium_frame' ? '#94A3B8' : '#334155',
      strokeWidth: 4,
      cornerRadius: 58,
      shadowBlur: 48,
      shadowColor: '#000000',
      shadowOpacity: 0.32,
      shadowOffsetY: 22,
    },
    {
      id: crypto.randomUUID(),
      type: 'screenshot',
      name: `Screen: ${screenshot.fileName}`,
      x: frameX + bezel,
      y: frameY + bezel,
      width: frameW - bezel * 2,
      height: frameH - bezel * 2,
      rotation,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      assetId: screenshot.assetId,
      cornerRadius: 42,
    },
  ];

  return {
    id: `${params.kind || 'screenshot_phone'}-${screenshot.id}`,
    projectId: project.id,
    kind: params.kind || 'screenshot_phone',
    name: `${isTablet ? 'Tablet' : 'Phone'} ${index + 1}`,
    width,
    height,
    screenshotId: screenshot.id,
    locale: project.language,
    backgroundColor: concept.palette.background,
    layers,
    updatedAt: new Date().toISOString(),
  };
}

export function createFeatureGraphicDocument(params: {
  project: PlayKitProject;
  concept: CreativeConcept;
  svgBackdrop?: string;
}): CanvasDocument {
  const { project } = params;
  const concept = normalizeConcept(params.concept);
  const width = 1024;
  const height = 500;
  const firstShot = project.screenshots[0];

  const layers: CanvasLayer[] = [
    {
      id: crypto.randomUUID(),
      type: 'background',
      name: 'Feature Background',
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      shapeKind: 'rect',
      fill: concept.palette.background,
      gradientFrom: concept.palette.background,
      gradientTo: concept.palette.backgroundEnd,
      gradientAngle: 120,
    },
    {
      id: crypto.randomUUID(),
      type: 'shape',
      name: 'Accent Orb',
      x: 680,
      y: -120,
      width: 480,
      height: 480,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.22,
      visible: true,
      locked: false,
      shapeKind: 'circle',
      fill: concept.palette.accent,
    },
  ];

  if (params.svgBackdrop) {
    layers.push({
      id: crypto.randomUUID(),
      type: 'icon',
      name: 'AI Vector Backdrop',
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.35,
      visible: true,
      locked: false,
      svgMarkup: params.svgBackdrop,
    });
  }

  if (project.logoAssetId) {
    layers.push({
      id: crypto.randomUUID(),
      type: 'logo',
      name: 'App Logo',
      x: 64,
      y: 72,
      width: 72,
      height: 72,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      assetId: project.logoAssetId,
      cornerRadius: 16,
    });
  }

  layers.push(
    {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'App Headline',
      x: 64,
      y: project.logoAssetId ? 168 : 112,
      width: 520,
      height: 124,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      text: project.name,
      fontFamily: concept.typography.displayFont,
      fontSize: 54,
      fontWeight: 800,
      lineHeight: 1.1,
      align: 'left',
      fill: concept.palette.textPrimary,
    },
    {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'Value Tagline',
      x: 64,
      y: project.logoAssetId ? 250 : 200,
      width: 500,
      height: 110,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.88,
      visible: true,
      locked: false,
      text:
        project.marketing?.listing.shortDescription ||
        project.analysis?.appPurpose.slice(0, 88) ||
        project.description.slice(0, 88),
      fontFamily: concept.typography.bodyFont,
      fontSize: 24,
      fontWeight: 500,
      lineHeight: 1.35,
      align: 'left',
      fill: concept.palette.textSecondary,
    },
    {
      id: crypto.randomUUID(),
      type: 'shape',
      name: 'Category Pill',
      x: 64,
      y: 388,
      width: 220,
      height: 44,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      shapeKind: 'pill',
      fill: concept.palette.accent,
      cornerRadius: 22,
    },
    {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'Category Label',
      x: 64,
      y: 400,
      width: 220,
      height: 24,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      text: project.category,
      fontFamily: concept.typography.bodyFont,
      fontSize: 18,
      fontWeight: 700,
      align: 'center',
      fill: '#FFFFFF',
    },
    {
      id: crypto.randomUUID(),
      type: 'device_frame',
      name: 'Feature Phone Frame',
      x: 648,
      y: 44,
      width: 290,
      height: 540,
      rotation: 6,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      deviceStyle: concept.deviceStyle,
      fill: '#090D16',
      stroke: '#334155',
      strokeWidth: 3,
      cornerRadius: 34,
      shadowBlur: 32,
      shadowColor: '#000000',
      shadowOpacity: 0.35,
      shadowOffsetY: 16,
    }
  );

  if (firstShot) {
    layers.push({
      id: crypto.randomUUID(),
      type: 'screenshot',
      name: 'Featured App Screen',
      x: 660,
      y: 56,
      width: 266,
      height: 516,
      rotation: 6,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      assetId: firstShot.assetId,
      cornerRadius: 26,
    });
  }

  return {
    id: 'feature_graphic',
    projectId: project.id,
    kind: 'feature_graphic',
    name: 'Feature Graphic (1024×500)',
    width,
    height,
    locale: project.language,
    backgroundColor: concept.palette.background,
    layers,
    updatedAt: new Date().toISOString(),
  };
}

export function createAppIconDocument(params: {
  project: PlayKitProject;
  concept: CreativeConcept;
  svgEmblem?: string;
}): CanvasDocument {
  const { project } = params;
  const concept = normalizeConcept(params.concept);
  const size = 512;
  const initial = (project.name.trim()[0] || 'P').toUpperCase();
  const iconFrom = normalizeHexColor(project.brandColors.primary, concept.palette.accent);
  const iconTo = normalizeHexColor(project.brandColors.secondary, concept.palette.backgroundEnd);

  const layers: CanvasLayer[] = [
    {
      id: crypto.randomUUID(),
      type: 'background',
      name: 'Icon Base',
      x: 0,
      y: 0,
      width: size,
      height: size,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      shapeKind: 'rect',
      fill: iconFrom,
      gradientFrom: iconFrom,
      gradientTo: iconTo,
      gradientAngle: 135,
      cornerRadius: 108,
    },
    {
      id: crypto.randomUUID(),
      type: 'shape',
      name: 'Inner Rim',
      x: 24,
      y: 24,
      width: 464,
      height: 464,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.18,
      visible: true,
      locked: false,
      shapeKind: 'rect',
      fill: 'transparent',
      stroke: '#FFFFFF',
      strokeWidth: 4,
      cornerRadius: 92,
    },
  ];

  if (params.svgEmblem) {
    layers.push({
      id: crypto.randomUUID(),
      type: 'icon',
      name: 'AI Vector Emblem',
      x: 64,
      y: 64,
      width: 384,
      height: 384,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      svgMarkup: params.svgEmblem,
    });
  } else if (project.logoAssetId) {
    layers.push({
      id: crypto.randomUUID(),
      type: 'logo',
      name: 'Uploaded Logo',
      x: 96,
      y: 96,
      width: 320,
      height: 320,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      assetId: project.logoAssetId,
      cornerRadius: 48,
    });
  } else {
    layers.push(
      {
        id: crypto.randomUUID(),
        type: 'shape',
        name: 'Monogram Badge',
        x: 116,
        y: 116,
        width: 280,
        height: 280,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 0.2,
        visible: true,
        locked: false,
        shapeKind: 'circle',
        fill: '#FFFFFF',
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        name: 'App Monogram',
        x: 96,
        y: 120,
        width: 320,
        height: 280,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        opacity: 1,
        visible: true,
        locked: false,
        text: initial,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 230,
        fontWeight: 800,
        align: 'center',
        fill: '#FFFFFF',
      }
    );
  }

  return {
    id: 'app_icon',
    projectId: project.id,
    kind: 'app_icon',
    name: 'App Icon (512×512)',
    width: size,
    height: size,
    locale: project.language,
    backgroundColor: 'transparent',
    layers,
    updatedAt: new Date().toISOString(),
  };
}

export function generateProjectCanvasSuite(
  project: PlayKitProject,
  concept: CreativeConcept
): CanvasDocument[] {
  const docs: CanvasDocument[] = [];
  project.screenshots.forEach((shot, index) => {
    docs.push(
      createPhoneScreenshotDocument({
        project,
        screenshot: shot,
        index,
        concept,
        kind: 'screenshot_phone',
      })
    );
  });
  docs.push(createFeatureGraphicDocument({ project, concept }));
  docs.push(createAppIconDocument({ project, concept }));
  return docs;
}
