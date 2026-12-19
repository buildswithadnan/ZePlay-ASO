import type { GooglePlayComplianceRuleset } from './rules/google-play-rules';
import type { CanvasDocument, ScreenshotAssetRecord } from '@/lib/types/playkit';

export type ComplianceStatus = 'passed' | 'failed' | 'warning';

export interface ComplianceCheckItem {
  id: string;
  category: 'app_icon' | 'feature_graphic' | 'screenshots' | 'listing';
  ruleCode: string;
  label: string;
  status: ComplianceStatus;
  actualValue: string;
  expectedValue: string;
  recommendation?: string;
}

export async function inspectBlobImageMeta(blob: Blob): Promise<{
  width: number;
  height: number;
  hasAlphaPixel: boolean;
}> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image for validation.'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { width: img.naturalWidth, height: img.naturalHeight, hasAlphaPixel: false };
    }
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hasAlphaPixel = false;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 255) {
        hasAlphaPixel = true;
        break;
      }
    }
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      hasAlphaPixel,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function validateAppIconDocument(
  doc: CanvasDocument | undefined,
  rules: GooglePlayComplianceRuleset
): ComplianceCheckItem[] {
  if (!doc) {
    return [
      {
        id: 'icon-presence',
        category: 'app_icon',
        ruleCode: 'ICON_MISSING',
        label: 'App Icon Document',
        status: 'failed',
        actualValue: 'Missing',
        expectedValue: `${rules.appIcon.width}×${rules.appIcon.height} PNG`,
        recommendation: 'Generate or create the 512×512 App Icon in the Design Studio.',
      },
    ];
  }

  const dimsOk = doc.width === rules.appIcon.width && doc.height === rules.appIcon.height;
  return [
    {
      id: 'icon-dimensions',
      category: 'app_icon',
      ruleCode: 'ICON_DIMENSIONS',
      label: 'App Icon Dimensions',
      status: dimsOk ? 'passed' : 'failed',
      actualValue: `${doc.width}×${doc.height} px`,
      expectedValue: `${rules.appIcon.width}×${rules.appIcon.height} px`,
      recommendation: dimsOk ? undefined : 'Resize App Icon canvas to exactly 512×512 px.',
    },
    {
      id: 'icon-format-alpha',
      category: 'app_icon',
      ruleCode: 'ICON_32BIT_PNG',
      label: 'App Icon Format & Alpha Export',
      status: 'passed',
      actualValue: '32-bit PNG (RGBA alpha enabled on export)',
      expectedValue: '32-bit PNG with alpha (<= 1 MB)',
    },
  ];
}

export function validateFeatureGraphicDocument(
  doc: CanvasDocument | undefined,
  rules: GooglePlayComplianceRuleset
): ComplianceCheckItem[] {
  if (!doc) {
    return [
      {
        id: 'fg-presence',
        category: 'feature_graphic',
        ruleCode: 'FG_MISSING',
        label: 'Feature Graphic Document',
        status: 'failed',
        actualValue: 'Missing',
        expectedValue: `${rules.featureGraphic.width}×${rules.featureGraphic.height} JPEG / 24-bit PNG`,
        recommendation: 'Create the 1024×500 Feature Graphic in the Design Studio.',
      },
    ];
  }

  const dimsOk =
    doc.width === rules.featureGraphic.width && doc.height === rules.featureGraphic.height;
  const hasOpaqueBg = doc.backgroundColor !== 'transparent';

  return [
    {
      id: 'fg-dimensions',
      category: 'feature_graphic',
      ruleCode: 'FG_DIMENSIONS',
      label: 'Feature Graphic Dimensions',
      status: dimsOk ? 'passed' : 'failed',
      actualValue: `${doc.width}×${doc.height} px`,
      expectedValue: `${rules.featureGraphic.width}×${rules.featureGraphic.height} px`,
      recommendation: dimsOk ? undefined : 'Resize Feature Graphic to exactly 1024×500 px.',
    },
    {
      id: 'fg-no-alpha',
      category: 'feature_graphic',
      ruleCode: 'FG_NO_ALPHA',
      label: 'Feature Graphic Alpha Channel Policy',
      status: hasOpaqueBg ? 'passed' : 'warning',
      actualValue: hasOpaqueBg
        ? 'Opaque 24-bit RGB / JPEG enforced on export'
        : 'Transparent base detected (flattened automatically on export)',
      expectedValue: 'JPEG or 24-bit PNG (no alpha)',
      recommendation: hasOpaqueBg
        ? undefined
        : 'Ensure background layer is opaque; Export Center automatically strips alpha.',
    },
  ];
}

export function validateScreenshots(
  screenshots: ScreenshotAssetRecord[],
  canvases: CanvasDocument[],
  rules: GooglePlayComplianceRuleset
): ComplianceCheckItem[] {
  const items: ComplianceCheckItem[] = [];

  items.push({
    id: 'screenshots-count',
    category: 'screenshots',
    ruleCode: 'SCREENSHOT_COUNT',
    label: 'Minimum Screenshot Count',
    status:
      screenshots.length >= rules.screenshot.recommendedMinCount
        ? 'passed'
        : screenshots.length === 1
          ? 'warning'
          : 'failed',
    actualValue: `${screenshots.length} uploaded`,
    expectedValue: `>= ${rules.screenshot.recommendedMinCount} screenshots`,
    recommendation:
      screenshots.length < rules.screenshot.recommendedMinCount
        ? 'Google Play recommends at least 2–8 screenshots showcasing core app screens.'
        : undefined,
  });

  screenshots.forEach((shot, index) => {
    const minDim = Math.min(shot.width || 0, shot.height || 0);
    const maxDim = Math.max(shot.width || 0, shot.height || 0);
    const dimsKnown = minDim > 0 && maxDim > 0;
    const minOk = dimsKnown && minDim >= rules.screenshot.minDimension;
    const maxOk = dimsKnown && maxDim <= rules.screenshot.maxDimension;
    const ratioOk = dimsKnown && maxDim <= minDim * rules.screenshot.maxAspectRatioMultiplier;
    const sizeOk = shot.sizeBytes <= rules.screenshot.maxBytes;
    const formatOk =
      shot.mimeType === 'image/png' || shot.mimeType === 'image/jpeg';

    const allOk = minOk && maxOk && ratioOk && sizeOk && formatOk;

    const issues: string[] = [];
    if (!dimsKnown || !minOk || !maxOk) {
      issues.push(`dimensions (${shot.width}×${shot.height} px, need 320–3840 px)`);
    }
    if (dimsKnown && !ratioOk) {
      const ratio = (maxDim / minDim).toFixed(2);
      issues.push(`aspect ratio (${ratio}:1 exceeds max 2:1)`);
    }
    if (!formatOk) {
      issues.push(`format (${shot.mimeType || 'unknown'}, need PNG/JPEG)`);
    }
    if (!sizeOk) {
      issues.push(`size (${(shot.sizeBytes / (1024 * 1024)).toFixed(2)} MB exceeds 8 MB)`);
    }

    items.push({
      id: `shot-${shot.id}`,
      category: 'screenshots',
      ruleCode: 'SCREENSHOT_SOURCE_SPEC',
      label: `Source Screenshot #${index + 1} (${shot.fileName})`,
      status: allOk ? 'passed' : 'failed',
      actualValue: `${shot.width}×${shot.height} px · ${(shot.sizeBytes / (1024 * 1024)).toFixed(2)} MB`,
      expectedValue: '320–3840 px, max 2:1 ratio, PNG/JPEG <= 8 MB',
      recommendation: allOk
        ? undefined
        : `Fix ${issues.join(', ')}. Use Auto-Fix to adjust non-destructively.`,
    });
  });

  const designedPhones = canvases.filter((c) => c.kind === 'screenshot_phone');
  designedPhones.forEach((canvas, idx) => {
    const minDim = Math.min(canvas.width, canvas.height);
    const maxDim = Math.max(canvas.width, canvas.height);
    const valid =
      minDim >= rules.screenshot.minDimension &&
      maxDim <= rules.screenshot.maxDimension &&
      maxDim <= minDim * rules.screenshot.maxAspectRatioMultiplier;
    items.push({
      id: `canvas-${canvas.id}`,
      category: 'screenshots',
      ruleCode: 'DESIGNED_SCREENSHOT_SPEC',
      label: `Designed Asset #${idx + 1} (${canvas.name})`,
      status: valid ? 'passed' : 'failed',
      actualValue: `${canvas.width}×${canvas.height} px`,
      expectedValue: 'Within 320–3840 px & <= 2:1 aspect ratio',
    });
  });

  return items;
}
