import Konva from 'konva';
import { renderLayerToKonvaNode } from './canvas-engine';
import { normalizeHexColor } from '@/lib/utils/color';
import type { CanvasDocument } from '@/lib/types/playkit';

export async function renderCanvasDocumentToDataUrl(
  doc: CanvasDocument,
  format: 'png' | 'jpeg' = 'png',
  pixelRatio = 1
): Promise<string> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '-99999px';
  container.style.width = `${doc.width}px`;
  container.style.height = `${doc.height}px`;
  document.body.appendChild(container);

  const stage = new Konva.Stage({
    container,
    width: doc.width,
    height: doc.height,
  });

  try {
    const layer = new Konva.Layer();
    stage.add(layer);

    if (doc.backgroundColor && doc.backgroundColor !== 'transparent') {
      layer.add(
        new Konva.Rect({
          x: 0,
          y: 0,
          width: doc.width,
          height: doc.height,
          fill: normalizeHexColor(doc.backgroundColor, '#0F172A'),
        })
      );
    }

    for (const item of doc.layers) {
      const node = await renderLayerToKonvaNode(item);
      if (node) {
        layer.add(node as Konva.Shape | Konva.Group);
      }
    }

    layer.draw();
    return stage.toDataURL({
      mimeType: format === 'jpeg' ? 'image/jpeg' : 'image/png',
      quality: 0.94,
      pixelRatio,
    });
  } finally {
    stage.destroy();
    container.remove();
  }
}

export async function renderCanvasDocumentToBlob(
  doc: CanvasDocument,
  format: 'png' | 'jpeg' = 'png'
): Promise<Blob> {
  const dataUrl = await renderCanvasDocumentToDataUrl(doc, format, 1);
  const res = await fetch(dataUrl);
  return res.blob();
}
