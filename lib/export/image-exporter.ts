import { renderCanvasDocumentToDataUrl } from '@/lib/editor/export-renderer';
import type { CanvasDocument } from '@/lib/types/playkit';

export async function exportCanvasDocumentBlob(params: {
  doc: CanvasDocument;
  format: 'png' | 'jpeg';
  flattenAlpha?: boolean;
}): Promise<Blob> {
  const rawDataUrl = await renderCanvasDocumentToDataUrl(params.doc, 'png', 1);

  try {
    const response = await fetch('/api/export/process-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        imageDataUrl: rawDataUrl,
        width: params.doc.width,
        height: params.doc.height,
        format: params.format,
        stripAlpha:
          params.flattenAlpha ??
          (params.doc.kind === 'feature_graphic' || params.format === 'jpeg'),
        backgroundColor:
          params.doc.backgroundColor && params.doc.backgroundColor !== 'transparent'
            ? params.doc.backgroundColor
            : '#0F172A',
      }),
    });

    if (response.ok) {
      return await response.blob();
    }
  } catch {
    // Fallback to direct client canvas encoding if offline
  }

  const res = await fetch(
    params.format === 'jpeg'
      ? await renderCanvasDocumentToDataUrl(params.doc, 'jpeg', 1)
      : rawDataUrl
  );
  return res.blob();
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
