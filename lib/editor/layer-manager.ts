import type { CanvasDocument, CanvasLayer } from '@/lib/types/playkit';

export function updateLayer(
  doc: CanvasDocument,
  layerId: string,
  patch: Partial<CanvasLayer>
): CanvasDocument {
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    layers: doc.layers.map((layer) => (layer.id === layerId ? { ...layer, ...patch } : layer)),
  };
}

export function addLayer(doc: CanvasDocument, layer: CanvasLayer): CanvasDocument {
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    layers: [...doc.layers, layer],
  };
}

export function duplicateLayer(doc: CanvasDocument, layerId: string): {
  doc: CanvasDocument;
  newLayerId: string | null;
} {
  const index = doc.layers.findIndex((l) => l.id === layerId);
  if (index === -1) return { doc, newLayerId: null };
  const target = doc.layers[index];
  const copy: CanvasLayer = {
    ...target,
    id: crypto.randomUUID(),
    name: `${target.name} Copy`,
    x: target.x + 28,
    y: target.y + 28,
    locked: false,
  };
  const next = [...doc.layers];
  next.splice(index + 1, 0, copy);
  return {
    doc: { ...doc, updatedAt: new Date().toISOString(), layers: next },
    newLayerId: copy.id,
  };
}

export function deleteLayer(doc: CanvasDocument, layerId: string): CanvasDocument {
  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    layers: doc.layers.filter((l) => l.id !== layerId),
  };
}

export function reorderLayer(
  doc: CanvasDocument,
  layerId: string,
  direction: 'forward' | 'backward' | 'front' | 'back'
): CanvasDocument {
  const idx = doc.layers.findIndex((l) => l.id === layerId);
  if (idx === -1) return doc;
  const next = [...doc.layers];
  const [item] = next.splice(idx, 1);

  if (direction === 'forward') {
    next.splice(Math.min(next.length, idx + 1), 0, item);
  } else if (direction === 'backward') {
    next.splice(Math.max(0, idx - 1), 0, item);
  } else if (direction === 'front') {
    next.push(item);
  } else {
    next.unshift(item);
  }

  return { ...doc, updatedAt: new Date().toISOString(), layers: next };
}

export function toggleGroupLayers(
  doc: CanvasDocument,
  layerIds: string[]
): CanvasDocument {
  if (layerIds.length < 2) return doc;
  const existingGroupIds = new Set(
    doc.layers.filter((l) => layerIds.includes(l.id) && l.groupId).map((l) => l.groupId)
  );
  const shouldUngroup = existingGroupIds.size === 1 && doc.layers.filter((l) => layerIds.includes(l.id)).every((l) => l.groupId);
  const newGroupId = shouldUngroup ? undefined : crypto.randomUUID();

  return {
    ...doc,
    updatedAt: new Date().toISOString(),
    layers: doc.layers.map((l) =>
      layerIds.includes(l.id) ? { ...l, groupId: newGroupId } : l
    ),
  };
}

export function nudgeLayer(
  doc: CanvasDocument,
  layerId: string,
  dx: number,
  dy: number
): CanvasDocument {
  const target = doc.layers.find((l) => l.id === layerId);
  if (!target || target.locked) return doc;
  return updateLayer(doc, layerId, {
    x: Math.round(target.x + dx),
    y: Math.round(target.y + dy),
  });
}
