import Konva from 'konva';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import { normalizeHexColor, sanitizeSvgMarkup } from '@/lib/utils/color';
import type { CanvasDocument, CanvasLayer } from '@/lib/types/playkit';

const imageCache = new Map<string, HTMLImageElement>();

export async function resolveLayerImage(layer: CanvasLayer): Promise<HTMLImageElement | null> {
  if (layer.svgMarkup) {
    const safeSvg = sanitizeSvgMarkup(layer.svgMarkup);
    if (!safeSvg) return null;
    const cacheKey = `svg:${layer.id}:${safeSvg.length}:${safeSvg.slice(0, 64)}`;
    const cached = imageCache.get(cacheKey);
    if (cached) return cached;

    const svgBlob = new Blob([safeSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await loadImageElement(url);
      imageCache.set(cacheKey, img);
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  if (layer.assetId) {
    const cached = imageCache.get(`asset:${layer.assetId}`);
    if (cached) return cached;

    const url = await localAssetAdapter.getUrl(layer.assetId);
    const img = await loadImageElement(url);
    imageCache.set(`asset:${layer.assetId}`, img);
    return img;
  }

  return null;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load canvas image asset.'));
    img.src = src;
  });
}

export function getGradientEndpoints(
  width: number,
  height: number,
  angleDeg = 135
): { start: { x: number; y: number }; end: { x: number; y: number } } {
  const rad = (angleDeg * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const len = Math.sqrt(width * width + height * height) / 2;
  return {
    start: { x: cx - Math.cos(rad) * len, y: cy - Math.sin(rad) * len },
    end: { x: cx + Math.cos(rad) * len, y: cy + Math.sin(rad) * len },
  };
}

export interface SnapGuideLine {
  orientation: 'H' | 'V';
  position: number;
}

export function computeSnapGuides(
  doc: CanvasDocument,
  movingLayer: CanvasLayer,
  threshold = 12
): { x: number; y: number; guides: SnapGuideLine[] } {
  const verticalStops = [0, doc.width / 2, doc.width];
  const horizontalStops = [0, doc.height / 2, doc.height];

  for (const layer of doc.layers) {
    if (layer.id === movingLayer.id || !layer.visible || layer.type === 'background') continue;
    verticalStops.push(layer.x, layer.x + layer.width / 2, layer.x + layer.width);
    horizontalStops.push(layer.y, layer.y + layer.height / 2, layer.y + layer.height);
  }

  let nextX = movingLayer.x;
  let nextY = movingLayer.y;
  const guides: SnapGuideLine[] = [];

  const left = movingLayer.x;
  const centerX = movingLayer.x + movingLayer.width / 2;
  const right = movingLayer.x + movingLayer.width;

  for (const stop of verticalStops) {
    if (Math.abs(left - stop) < threshold) {
      nextX = stop;
      guides.push({ orientation: 'V', position: stop });
      break;
    }
    if (Math.abs(centerX - stop) < threshold) {
      nextX = stop - movingLayer.width / 2;
      guides.push({ orientation: 'V', position: stop });
      break;
    }
    if (Math.abs(right - stop) < threshold) {
      nextX = stop - movingLayer.width;
      guides.push({ orientation: 'V', position: stop });
      break;
    }
  }

  const top = movingLayer.y;
  const centerY = movingLayer.y + movingLayer.height / 2;
  const bottom = movingLayer.y + movingLayer.height;

  for (const stop of horizontalStops) {
    if (Math.abs(top - stop) < threshold) {
      nextY = stop;
      guides.push({ orientation: 'H', position: stop });
      break;
    }
    if (Math.abs(centerY - stop) < threshold) {
      nextY = stop - movingLayer.height / 2;
      guides.push({ orientation: 'H', position: stop });
      break;
    }
    if (Math.abs(bottom - stop) < threshold) {
      nextY = stop - movingLayer.height;
      guides.push({ orientation: 'H', position: stop });
      break;
    }
  }

  return { x: nextX, y: nextY, guides };
}

export async function renderLayerToKonvaNode(
  layer: CanvasLayer
): Promise<Konva.Node | null> {
  if (!layer.visible) return null;

  const common = {
    id: layer.id,
    name: layer.name,
    x: layer.x,
    y: layer.y,
    width: layer.width,
    height: layer.height,
    rotation: layer.rotation,
    scaleX: layer.scaleX,
    scaleY: layer.scaleY,
    opacity: layer.opacity,
  };

  if (layer.type === 'background' || layer.type === 'shape' || layer.type === 'device_frame') {
    const safeFill = normalizeHexColor(
      layer.fill,
      layer.type === 'shape' ? '#2563EB' : '#0F172A',
      layer.type === 'shape'
    );
    const safeStroke = layer.stroke
      ? normalizeHexColor(layer.stroke, '#334155', true)
      : undefined;

    if (layer.shapeKind === 'circle') {
      return new Konva.Circle({
        ...common,
        x: layer.x + layer.width / 2,
        y: layer.y + layer.height / 2,
        radius: Math.min(layer.width, layer.height) / 2,
        fill: safeFill,
        stroke: safeStroke,
        strokeWidth: layer.strokeWidth || 0,
      });
    }

    const rectConfig: Konva.RectConfig = {
      ...common,
      cornerRadius: layer.cornerRadius || 0,
      stroke: safeStroke,
      strokeWidth: layer.strokeWidth || 0,
      shadowBlur: layer.shadowBlur || 0,
      shadowColor: normalizeHexColor(layer.shadowColor, '#000000'),
      shadowOpacity: layer.shadowOpacity || 0,
      shadowOffsetY: layer.shadowOffsetY || 0,
    };

    if (layer.gradientFrom && layer.gradientTo) {
      const pts = getGradientEndpoints(layer.width, layer.height, layer.gradientAngle ?? 135);
      const fromColor = normalizeHexColor(layer.gradientFrom, '#0F172A');
      const toColor = normalizeHexColor(layer.gradientTo, '#1E293B');
      rectConfig.fillLinearGradientStartPoint = pts.start;
      rectConfig.fillLinearGradientEndPoint = pts.end;
      rectConfig.fillLinearGradientColorStops = [0, fromColor, 1, toColor];
    } else {
      rectConfig.fill = safeFill;
    }

    return new Konva.Rect(rectConfig);
  }

  if (layer.type === 'text') {
    return new Konva.Text({
      ...common,
      text: layer.text || '',
      fontFamily: layer.fontFamily || 'Plus Jakarta Sans',
      fontSize: layer.fontSize || 36,
      fontStyle: (layer.fontWeight || 600) >= 600 ? 'bold' : 'normal',
      lineHeight: layer.lineHeight || 1.2,
      align: layer.align || 'left',
      fill: normalizeHexColor(layer.fill, '#FFFFFF'),
    });
  }

  if (
    layer.type === 'screenshot' ||
    layer.type === 'logo' ||
    layer.type === 'icon' ||
    layer.type === 'image'
  ) {
    const img = await resolveLayerImage(layer);
    if (!img) return null;

    if (layer.cornerRadius && layer.cornerRadius > 0) {
      const group = new Konva.Group({
        ...common,
        clipFunc: (ctx) => {
          const r = layer.cornerRadius || 0;
          const w = layer.width;
          const h = layer.height;
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.lineTo(w - r, 0);
          ctx.quadraticCurveTo(w, 0, w, r);
          ctx.lineTo(w, h - r);
          ctx.quadraticCurveTo(w, h, w - r, h);
          ctx.lineTo(r, h);
          ctx.quadraticCurveTo(0, h, 0, h - r);
          ctx.lineTo(0, r);
          ctx.quadraticCurveTo(0, 0, r, 0);
          ctx.closePath();
        },
      });
      group.add(
        new Konva.Image({
          image: img,
          x: 0,
          y: 0,
          width: layer.width,
          height: layer.height,
        })
      );
      return group;
    }

    return new Konva.Image({
      ...common,
      image: img,
    });
  }

  return null;
}
