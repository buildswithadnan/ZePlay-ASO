import {
  GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1,
  type GooglePlayComplianceRuleset,
} from './rules/google-play-rules';
import {
  runGooglePlayComplianceAudit,
} from './compliance-engine';
import type { ComplianceCheckItem } from './image-validator';
import {
  buildDefaultConcepts,
  createAppIconDocument,
  createFeatureGraphicDocument,
} from '@/lib/editor/document-schema';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import type {
  CanvasDocument,
  PlayKitProject,
  ScreenshotAssetRecord,
} from '@/lib/types/playkit';

export interface AutoFixResult {
  project: PlayKitProject;
  fixedCount: number;
  summary: string[];
}

export interface CompliantDimensions {
  targetWidth: number;
  targetHeight: number;
  drawWidth: number;
  drawHeight: number;
  drawX: number;
  drawY: number;
  reason: string;
}

/**
 * Computes Google Play compliant dimensions (320–3840 px, max 2:1 aspect ratio)
 * without cropping any part of the original screenshot UI.
 */
export function computeCompliantScreenshotDimensions(
  srcWidth: number,
  srcHeight: number,
  rules: GooglePlayComplianceRuleset = GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1
): CompliantDimensions {
  const safeW = Math.max(1, Math.round(srcWidth || 1080));
  const safeH = Math.max(1, Math.round(srcHeight || 1920));
  const minAllowed = rules.screenshot.minDimension;
  const maxAllowed = rules.screenshot.maxDimension;
  const maxRatio = rules.screenshot.maxAspectRatioMultiplier;

  let drawW = safeW;
  let drawH = safeH;

  // 1. Clamp max edge down if larger than 3840 px
  const currentMax = Math.max(drawW, drawH);
  if (currentMax > maxAllowed) {
    const scale = maxAllowed / currentMax;
    drawW = Math.max(1, Math.floor(drawW * scale));
    drawH = Math.max(1, Math.floor(drawH * scale));
  }

  // 2. Scale up if shorter edge is smaller than 320 px
  const currentMin = Math.min(drawW, drawH);
  if (currentMin < minAllowed) {
    const scale = minAllowed / currentMin;
    drawW = Math.ceil(drawW * scale);
    drawH = Math.ceil(drawH * scale);
    // Re-clamp max edge if scaling up pushed long edge past maxAllowed
    const newMax = Math.max(drawW, drawH);
    if (newMax > maxAllowed) {
      const clampScale = maxAllowed / newMax;
      drawW = Math.max(1, Math.floor(drawW * clampScale));
      drawH = Math.max(1, Math.floor(drawH * clampScale));
    }
  }

  // 3. Enforce max 2:1 aspect ratio via non-destructive edge padding (no cropping)
  let targetW = drawW;
  let targetH = drawH;
  const reasons: string[] = [];

  if (drawW !== safeW || drawH !== safeH) {
    reasons.push(`resized ${safeW}×${safeH} → ${drawW}×${drawH}`);
  }

  if (targetH > targetW * maxRatio) {
    targetW = Math.ceil(targetH / maxRatio);
    reasons.push('padded width to meet 2:1 ratio');
  } else if (targetW > targetH * maxRatio) {
    targetH = Math.ceil(targetW / maxRatio);
    reasons.push('padded height to meet 2:1 ratio');
  }

  targetW = Math.min(maxAllowed, Math.max(minAllowed, targetW));
  targetH = Math.min(maxAllowed, Math.max(minAllowed, targetH));

  // Ensure drawn image always fits cleanly inside target canvas
  const fitScale = Math.min(1, targetW / drawW, targetH / drawH);
  drawW = Math.max(1, Math.round(drawW * fitScale));
  drawH = Math.max(1, Math.round(drawH * fitScale));

  const drawX = Math.round((targetW - drawW) / 2);
  const drawY = Math.round((targetH - drawH) / 2);

  return {
    targetWidth: targetW,
    targetHeight: targetH,
    drawWidth: drawW,
    drawHeight: drawH,
    drawX,
    drawY,
    reason: reasons.length > 0 ? reasons.join(', ') : `${targetW}×${targetH} px`,
  };
}

function sampleEdgeBackgroundColor(
  img: HTMLImageElement,
  padHorizontal: boolean
): string {
  const probeW = Math.min(img.naturalWidth || 100, 120);
  const probeH = Math.min(img.naturalHeight || 100, 120);
  const probe = document.createElement('canvas');
  probe.width = probeW;
  probe.height = probeH;
  const ctx = probe.getContext('2d');
  if (!ctx) return '#0F172A';

  ctx.drawImage(img, 0, 0, probeW, probeH);
  const data = ctx.getImageData(0, 0, probeW, probeH).data;

  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;

  const samplePixel = (x: number, y: number) => {
    const idx = (y * probeW + x) * 4;
    if (data[idx + 3] < 128) return;
    r += data[idx];
    g += data[idx + 1];
    b += data[idx + 2];
    count += 1;
  };

  if (padHorizontal) {
    for (let y = 0; y < probeH; y += 2) {
      samplePixel(0, y);
      samplePixel(probeW - 1, y);
    }
  } else {
    for (let x = 0; x < probeW; x += 2) {
      samplePixel(x, 0);
      samplePixel(x, probeH - 1);
    }
  }

  if (count === 0) return '#0F172A';
  const rr = Math.round(r / count);
  const gg = Math.round(g / count);
  const bb = Math.round(b / count);
  return `rgb(${rr}, ${gg}, ${bb})`;
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not encode resized screenshot image.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

/**
 * Transforms a screenshot asset in IndexedDB so it satisfies all Google Play specs
 * (dimensions, <= 2:1 aspect ratio, PNG/JPEG format, <= 8 MB) without cropping UI.
 */
export async function fixScreenshotAsset(
  shot: ScreenshotAssetRecord,
  rules: GooglePlayComplianceRuleset = GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1
): Promise<{
  updatedShot: ScreenshotAssetRecord;
  oldAssetId: string;
  description: string;
}> {
  const originalBlob = await localAssetAdapter.getBlob(shot.assetId);
  const objectUrl = URL.createObjectURL(originalBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode "${shot.fileName}" for auto-fix.`));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || shot.width || 1080;
    const srcH = img.naturalHeight || shot.height || 1920;
    const dims = computeCompliantScreenshotDimensions(srcW, srcH, rules);
    const padHorizontal = dims.drawX > 0;

    const canvas = document.createElement('canvas');
    canvas.width = dims.targetWidth;
    canvas.height = dims.targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas context for auto-fix.');
    }

    if (dims.drawX > 0 || dims.drawY > 0) {
      const fillColor = sampleEdgeBackgroundColor(img, padHorizontal);
      ctx.fillStyle = fillColor;
      ctx.fillRect(0, 0, dims.targetWidth, dims.targetHeight);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dims.drawX, dims.drawY, dims.drawWidth, dims.drawHeight);

    const preferredMime =
      shot.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png';
    let outBlob = await canvasToBlob(
      canvas,
      preferredMime,
      preferredMime === 'image/jpeg' ? 0.92 : undefined
    );
    let outMime = preferredMime;

    // Fallback to compressed JPEG if output exceeds 8 MB Play Store limit
    if (outBlob.size > rules.screenshot.maxBytes) {
      outMime = 'image/jpeg';
      for (const q of [0.9, 0.84, 0.76, 0.68, 0.58]) {
        outBlob = await canvasToBlob(canvas, 'image/jpeg', q);
        if (outBlob.size <= rules.screenshot.maxBytes) break;
      }
    }

    const baseName = shot.fileName.replace(/\.[^.]+$/, '');
    const ext = outMime === 'image/jpeg' ? 'jpg' : 'png';
    const nextFileName = `${baseName}.${ext}`;

    const stored = await localAssetAdapter.uploadBlob(outBlob, nextFileName, {
      role: 'screenshot',
      autoFixedFrom: shot.assetId,
    });

    const updatedShot: ScreenshotAssetRecord = {
      ...shot,
      assetId: stored.id,
      fileName: stored.fileName,
      mimeType: outMime,
      width: dims.targetWidth,
      height: dims.targetHeight,
      sizeBytes: outBlob.size,
    };

    return {
      updatedShot,
      oldAssetId: shot.assetId,
      description: `${shot.fileName}: ${srcW}×${srcH} → ${dims.targetWidth}×${dims.targetHeight} px (${(
        outBlob.size /
        (1024 * 1024)
      ).toFixed(2)} MB)`,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function resizeCanvasDocumentProportionally(
  doc: CanvasDocument,
  targetW: number,
  targetH: number
): CanvasDocument {
  const sx = doc.width > 0 ? targetW / doc.width : 1;
  const sy = doc.height > 0 ? targetH / doc.height : 1;
  const fontScale = Math.min(sx, sy);

  return {
    ...doc,
    width: targetW,
    height: targetH,
    layers: doc.layers.map((layer) => ({
      ...layer,
      x: Math.round(layer.x * sx),
      y: Math.round(layer.y * sy),
      width: Math.max(1, Math.round(layer.width * sx)),
      height: Math.max(1, Math.round(layer.height * sy)),
      fontSize: layer.fontSize ? Math.max(12, Math.round(layer.fontSize * fontScale)) : layer.fontSize,
    })),
    updatedAt: new Date().toISOString(),
  };
}

function trimToMaxWords(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const slice = trimmed.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > Math.floor(maxLen * 0.5)) {
    return slice.slice(0, lastSpace).trim();
  }
  return slice.trim();
}

function buildValidPackageName(raw: string, appName: string): string {
  const slug = (appName || 'app')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .replace(/^[0-9]+/, '') || 'app';
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '.')
    .split('.')
    .map((part) => part.replace(/[^a-z0-9_]/g, '').replace(/^[0-9_]+/, ''))
    .filter(Boolean);

  if (cleaned.length >= 2) {
    return cleaned.join('.');
  }
  if (cleaned.length === 1) {
    return `com.playkit.${cleaned[0]}`;
  }
  return `com.playkit.${slug}`;
}

function getActiveConcept(project: PlayKitProject) {
  return (
    project.concepts.find((c) => c.id === project.selectedConceptId) ||
    project.concepts[0] ||
    buildDefaultConcepts(project)[0]
  );
}

/**
 * Fixes a single failed compliance check or all failed compliance checks at once.
 */
export async function autoFixComplianceIssues(
  project: PlayKitProject,
  targetCheck?: ComplianceCheckItem,
  rules: GooglePlayComplianceRuleset = GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1
): Promise<AutoFixResult> {
  const report = runGooglePlayComplianceAudit(project, rules);
  const failedChecks = targetCheck
    ? [targetCheck]
    : report.checks.filter((c) => c.status === 'failed');

  if (failedChecks.length === 0) {
    return { project, fixedCount: 0, summary: [] };
  }

  let nextProject: PlayKitProject = {
    ...project,
    screenshots: [...project.screenshots],
    canvases: [...project.canvases],
  };
  const summary: string[] = [];
  const oldAssetIdsToCleanup: string[] = [];
  const concept = getActiveConcept(nextProject);

  for (const check of failedChecks) {
    switch (check.ruleCode) {
      case 'SCREENSHOT_SOURCE_SPEC': {
        const shotId = check.id.replace(/^shot-/, '');
        const idx = nextProject.screenshots.findIndex((s) => s.id === shotId);
        if (idx === -1) break;
        const shot = nextProject.screenshots[idx];
        const { updatedShot, oldAssetId, description } = await fixScreenshotAsset(
          shot,
          rules
        );
        nextProject.screenshots[idx] = updatedShot;
        // Update canvas screenshot layers referencing the old assetId
        nextProject.canvases = nextProject.canvases.map((doc) => ({
          ...doc,
          layers: doc.layers.map((layer) =>
            layer.assetId === oldAssetId
              ? { ...layer, assetId: updatedShot.assetId, name: `Screen: ${updatedShot.fileName}` }
              : layer
          ),
          updatedAt: new Date().toISOString(),
        }));
        oldAssetIdsToCleanup.push(oldAssetId);
        summary.push(description);
        break;
      }

      case 'ICON_MISSING': {
        const iconDoc = createAppIconDocument({ project: nextProject, concept });
        nextProject.canvases.push(iconDoc);
        summary.push('Created 512×512 App Icon canvas');
        break;
      }

      case 'ICON_DIMENSIONS': {
        nextProject.canvases = nextProject.canvases.map((doc) =>
          doc.kind === 'app_icon'
            ? resizeCanvasDocumentProportionally(doc, rules.appIcon.width, rules.appIcon.height)
            : doc
        );
        summary.push(`Resized App Icon to ${rules.appIcon.width}×${rules.appIcon.height} px`);
        break;
      }

      case 'FG_MISSING': {
        const fgDoc = createFeatureGraphicDocument({ project: nextProject, concept });
        nextProject.canvases.push(fgDoc);
        summary.push('Created 1024×500 Feature Graphic canvas');
        break;
      }

      case 'FG_DIMENSIONS': {
        nextProject.canvases = nextProject.canvases.map((doc) =>
          doc.kind === 'feature_graphic'
            ? resizeCanvasDocumentProportionally(
                doc,
                rules.featureGraphic.width,
                rules.featureGraphic.height
              )
            : doc
        );
        summary.push(
          `Resized Feature Graphic to ${rules.featureGraphic.width}×${rules.featureGraphic.height} px`
        );
        break;
      }

      case 'DESIGNED_SCREENSHOT_SPEC': {
        const canvasId = check.id.replace(/^canvas-/, '');
        const doc = nextProject.canvases.find((c) => c.id === canvasId);
        if (!doc) break;
        const dims = computeCompliantScreenshotDimensions(doc.width, doc.height, rules);
        nextProject.canvases = nextProject.canvases.map((c) =>
          c.id === canvasId
            ? resizeCanvasDocumentProportionally(c, dims.targetWidth, dims.targetHeight)
            : c
        );
        summary.push(`${doc.name}: resized to ${dims.targetWidth}×${dims.targetHeight} px`);
        break;
      }

      case 'PACKAGE_NAME_FORMAT': {
        const nextPkg = buildValidPackageName(nextProject.packageName, nextProject.name);
        nextProject = { ...nextProject, packageName: nextPkg };
        summary.push(`Updated package name to ${nextPkg}`);
        break;
      }

      case 'TITLE_LENGTH': {
        const rawTitle = nextProject.marketing?.listing.title || nextProject.name || 'Android App';
        const fixedTitle = trimToMaxWords(rawTitle, rules.listing.titleMax);
        if (nextProject.marketing) {
          nextProject = {
            ...nextProject,
            marketing: {
              ...nextProject.marketing,
              listing: { ...nextProject.marketing.listing, title: fixedTitle },
            },
          };
        } else {
          nextProject = { ...nextProject, name: fixedTitle };
        }
        summary.push(`Trimmed App Title to ${fixedTitle.length}/${rules.listing.titleMax} chars`);
        break;
      }

      case 'SHORT_DESC_LENGTH': {
        const rawShort =
          nextProject.marketing?.listing.shortDescription ||
          nextProject.description ||
          `${nextProject.name} for Android.`;
        const fixedShort = trimToMaxWords(rawShort, rules.listing.shortDescriptionMax);
        if (nextProject.marketing) {
          nextProject = {
            ...nextProject,
            marketing: {
              ...nextProject.marketing,
              listing: { ...nextProject.marketing.listing, shortDescription: fixedShort },
            },
          };
        } else {
          nextProject = { ...nextProject, description: fixedShort };
        }
        summary.push(
          `Trimmed Short Description to ${fixedShort.length}/${rules.listing.shortDescriptionMax} chars`
        );
        break;
      }

      case 'FULL_DESC_LENGTH': {
        const rawFull = nextProject.marketing?.listing.fullDescription || nextProject.description;
        const fixedFull = trimToMaxWords(rawFull, rules.listing.fullDescriptionMax);
        if (nextProject.marketing) {
          nextProject = {
            ...nextProject,
            marketing: {
              ...nextProject.marketing,
              listing: { ...nextProject.marketing.listing, fullDescription: fixedFull },
            },
          };
        } else {
          nextProject = { ...nextProject, description: fixedFull };
        }
        summary.push(
          `Trimmed Full Description to ${fixedFull.length}/${rules.listing.fullDescriptionMax} chars`
        );
        break;
      }

      default:
        break;
    }
  }

  // Clean up replaced old blobs after new references are ready
  for (const oldId of oldAssetIdsToCleanup) {
    await localAssetAdapter.delete(oldId).catch(() => undefined);
  }

  nextProject.updatedAt = new Date().toISOString();

  return {
    project: nextProject,
    fixedCount: summary.length,
    summary,
  };
}

export function isAutoFixableRule(ruleCode: string): boolean {
  return [
    'SCREENSHOT_SOURCE_SPEC',
    'ICON_MISSING',
    'ICON_DIMENSIONS',
    'FG_MISSING',
    'FG_DIMENSIONS',
    'DESIGNED_SCREENSHOT_SPEC',
    'PACKAGE_NAME_FORMAT',
    'TITLE_LENGTH',
    'SHORT_DESC_LENGTH',
    'FULL_DESC_LENGTH',
  ].includes(ruleCode);
}
