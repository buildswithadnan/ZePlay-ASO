import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Konva from 'konva';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  Hand,
  ImagePlus,
  Layers,
  Lock,
  MousePointer,
  Plus,
  Redo2,
  Shapes,
  Sparkles,
  Tablet,
  Trash2,
  Type,
  Undo2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  computeSnapGuides,
  renderLayerToKonvaNode,
  type SnapGuideLine,
} from '@/lib/editor/canvas-engine';
import {
  addLayer,
  deleteLayer,
  duplicateLayer,
  nudgeLayer,
  reorderLayer,
  updateLayer,
} from '@/lib/editor/layer-manager';
import {
  buildDefaultConcepts,
  createAppIconDocument,
  createFeatureGraphicDocument,
  createPhoneScreenshotDocument,
} from '@/lib/editor/document-schema';
import { exportCanvasDocumentBlob, triggerBlobDownload } from '@/lib/export/image-exporter';
import { localAssetAdapter } from '@/lib/storage/storage-provider';
import { authorizedPost } from '@/src/lib/api-client';
import { normalizeHexColor } from '@/lib/utils/color';
import type { VectorArtworkConcept } from '@/lib/ai/image-generation';
import type { CanvasDocument, CanvasLayer, ExportRecord, PlayKitProject } from '@/lib/types/playkit';

interface DesignStudioEditorProps {
  project: PlayKitProject;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
  onRecordExport: (record: ExportRecord) => Promise<void>;
}

export const DesignStudioEditor: React.FC<DesignStudioEditorProps> = ({
  project,
  onUpdateProject,
  onRecordExport,
}) => {
  const [activeDocId, setActiveDocId] = useState<string>(
    () => project.canvases[0]?.id ?? ''
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(0.34);
  const [panMode, setPanMode] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [clipboardLayer, setClipboardLayer] = useState<CanvasLayer | null>(null);
  const [historyPast, setHistoryPast] = useState<CanvasDocument[]>([]);
  const [historyFuture, setHistoryFuture] = useState<CanvasDocument[]>([]);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [exporting, setExporting] = useState(false);
  const [aiConcepts, setAiConcepts] = useState<VectorArtworkConcept[]>([]);
  const [loadingConcepts, setLoadingConcepts] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const guideLayerRef = useRef<Konva.Layer | null>(null);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  const activeDoc = useMemo(
    () => project.canvases.find((c) => c.id === activeDocId) ?? project.canvases[0] ?? null,
    [project.canvases, activeDocId]
  );

  const selectedLayer = useMemo(
    () => activeDoc?.layers.find((l) => l.id === selectedLayerId) ?? null,
    [activeDoc, selectedLayerId]
  );

  // Fit canvas zoom nicely to viewport when switching document kinds
  const fitCanvasToViewport = useCallback((doc: CanvasDocument | null) => {
    if (!doc || !viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const availW = Math.max(320, rect.width - 72);
    const availH = Math.max(320, rect.height - 72);
    const ratio = Math.min(availW / doc.width, availH / doc.height, 1);
    setZoom(Math.max(0.18, Number(ratio.toFixed(2))));
    setPanOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (activeDoc && activeDoc.id !== activeDocId) {
      setActiveDocId(activeDoc.id);
    }
  }, [activeDoc, activeDocId]);

  useEffect(() => {
    fitCanvasToViewport(activeDoc);
    setSelectedLayerId(null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setAiConcepts([]);
  }, [activeDoc?.id, fitCanvasToViewport]);

  const commitDocUpdate = useCallback(
    (nextDoc: CanvasDocument, pushHistory = true) => {
      if (!activeDoc) return;
      if (pushHistory) {
        setHistoryPast((prev) => [...prev.slice(-24), activeDoc]);
        setHistoryFuture([]);
      }
      setSaveStatus('saving');
      const nextCanvases = project.canvases.map((c) =>
        c.id === nextDoc.id ? nextDoc : c
      );
      void onUpdateProject({ ...project, canvases: nextCanvases }).then(() => {
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 1200);
      });
    },
    [activeDoc, onUpdateProject, project]
  );

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0 || !activeDoc) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [activeDoc, ...f]);
    commitDocUpdate(prev, false);
  }, [historyPast, activeDoc, commitDocUpdate]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0 || !activeDoc) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, activeDoc]);
    commitDocUpdate(next, false);
  }, [historyFuture, activeDoc, commitDocUpdate]);

  // Mount & sync Konva Stage whenever activeDoc changes
  useEffect(() => {
    if (!stageContainerRef.current || !activeDoc) return;
    let cancelled = false;

    const container = stageContainerRef.current;
    container.innerHTML = '';

    const stage = new Konva.Stage({
      container,
      width: Math.round(activeDoc.width * zoom),
      height: Math.round(activeDoc.height * zoom),
      scaleX: zoom,
      scaleY: zoom,
    });
    stageRef.current = stage;

    const mainLayer = new Konva.Layer();
    const guideLayer = new Konva.Layer();
    guideLayerRef.current = guideLayer;
    stage.add(mainLayer);
    stage.add(guideLayer);

    if (activeDoc.backgroundColor && activeDoc.backgroundColor !== 'transparent') {
      mainLayer.add(
        new Konva.Rect({
          x: 0,
          y: 0,
          width: activeDoc.width,
          height: activeDoc.height,
          fill: normalizeHexColor(activeDoc.backgroundColor, '#0F172A'),
          listening: false,
        })
      );
    }

    const transformer = new Konva.Transformer({
      rotateEnabled: true,
      enabledAnchors: [
        'top-left',
        'top-right',
        'bottom-left',
        'bottom-right',
        'middle-left',
        'middle-right',
      ],
      borderStroke: '#2563EB',
      anchorStroke: '#2563EB',
      anchorFill: '#FFFFFF',
      anchorSize: 9,
    });
    transformerRef.current = transformer;
    guideLayer.add(transformer);

    const drawGuides = (guides: SnapGuideLine[]) => {
      guideLayer.find('.snap-guide').forEach((n) => n.destroy());
      for (const g of guides) {
        guideLayer.add(
          new Konva.Line({
            name: 'snap-guide',
            points:
              g.orientation === 'V'
                ? [g.position, 0, g.position, activeDoc.height]
                : [0, g.position, activeDoc.width, g.position],
            stroke: '#2563EB',
            strokeWidth: 2 / zoom,
            dash: [8 / zoom, 6 / zoom],
            listening: false,
          })
        );
      }
      guideLayer.batchDraw();
    };

    stage.on('mousedown touchstart', (e) => {
      if (e.target === stage) {
        setSelectedLayerId(null);
        transformer.nodes([]);
        guideLayer.batchDraw();
      }
    });

    (async () => {
      const nodeMap = new Map<string, Konva.Node>();

      for (const layerModel of activeDoc.layers) {
        const node = await renderLayerToKonvaNode(layerModel);
        if (cancelled) return;
        if (!node) continue;

        node.draggable(!layerModel.locked && !panMode && layerModel.type !== 'background');
        mainLayer.add(node as Konva.Shape | Konva.Group);
        nodeMap.set(layerModel.id, node);

        node.on('mousedown touchstart', (e) => {
          if (panMode) return;
          e.cancelBubble = true;
          setSelectedLayerId(layerModel.id);
          if (!layerModel.locked && layerModel.type !== 'background') {
            transformer.nodes([node]);
            guideLayer.batchDraw();
          } else {
            transformer.nodes([]);
          }
        });

        node.on('dragmove', () => {
          const isCircle = layerModel.shapeKind === 'circle';
          const rawX = isCircle ? node.x() - layerModel.width / 2 : node.x();
          const rawY = isCircle ? node.y() - layerModel.height / 2 : node.y();
          const snap = computeSnapGuides(activeDoc, {
            ...layerModel,
            x: rawX,
            y: rawY,
          });
          node.x(isCircle ? snap.x + layerModel.width / 2 : snap.x);
          node.y(isCircle ? snap.y + layerModel.height / 2 : snap.y);
          drawGuides(snap.guides);
        });

        node.on('dragend', () => {
          drawGuides([]);
          const isCircle = layerModel.shapeKind === 'circle';
          const nextX = Math.round(isCircle ? node.x() - layerModel.width / 2 : node.x());
          const nextY = Math.round(isCircle ? node.y() - layerModel.height / 2 : node.y());
          commitDocUpdate(updateLayer(activeDoc, layerModel.id, { x: nextX, y: nextY }));
        });

        node.on('transformend', () => {
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          const nextW = Math.max(20, Math.round(layerModel.width * scaleX));
          const nextH = Math.max(20, Math.round(layerModel.height * scaleY));
          const isCircle = layerModel.shapeKind === 'circle';
          const nextX = Math.round(isCircle ? node.x() - nextW / 2 : node.x());
          const nextY = Math.round(isCircle ? node.y() - nextH / 2 : node.y());
          commitDocUpdate(
            updateLayer(activeDoc, layerModel.id, {
              x: nextX,
              y: nextY,
              width: nextW,
              height: nextH,
              rotation: Math.round(node.rotation()),
            })
          );
        });
      }

      if (selectedLayerId) {
        const activeNode = nodeMap.get(selectedLayerId);
        const layerMeta = activeDoc.layers.find((l) => l.id === selectedLayerId);
        if (activeNode && layerMeta && !layerMeta.locked && layerMeta.type !== 'background') {
          transformer.nodes([activeNode]);
        }
      }

      mainLayer.batchDraw();
      guideLayer.batchDraw();
    })();

    return () => {
      cancelled = true;
      stage.destroy();
      stageRef.current = null;
    };
  }, [activeDoc, zoom, panMode, selectedLayerId, commitDocUpdate]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (!activeDoc || !selectedLayerId) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        const found = activeDoc.layers.find((l) => l.id === selectedLayerId);
        if (found) setClipboardLayer(found);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
        if (clipboardLayer) {
          e.preventDefault();
          const pasted: CanvasLayer = {
            ...clipboardLayer,
            id: crypto.randomUUID(),
            name: `${clipboardLayer.name} Copy`,
            x: clipboardLayer.x + 32,
            y: clipboardLayer.y + 32,
            locked: false,
          };
          commitDocUpdate(addLayer(activeDoc, pasted));
          setSelectedLayerId(pasted.id);
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const res = duplicateLayer(activeDoc, selectedLayerId);
        commitDocUpdate(res.doc);
        if (res.newLayerId) setSelectedLayerId(res.newLayerId);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const layer = activeDoc.layers.find((l) => l.id === selectedLayerId);
        if (layer && layer.type !== 'background' && !layer.locked) {
          e.preventDefault();
          commitDocUpdate(deleteLayer(activeDoc, selectedLayerId));
          setSelectedLayerId(null);
        }
      } else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        commitDocUpdate(nudgeLayer(activeDoc, selectedLayerId, dx, dy));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDoc, selectedLayerId, clipboardLayer, handleUndo, handleRedo, commitDocUpdate]);

  const handleAddText = () => {
    if (!activeDoc) return;
    const layer: CanvasLayer = {
      id: crypto.randomUUID(),
      type: 'text',
      name: 'Custom Headline',
      x: Math.round(activeDoc.width * 0.12),
      y: Math.round(activeDoc.height * 0.15),
      width: Math.round(activeDoc.width * 0.76),
      height: 110,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      text: 'New Editable Headline',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: activeDoc.kind === 'feature_graphic' ? 42 : 58,
      fontWeight: 700,
      align: 'center',
      fill: '#FFFFFF',
    };
    commitDocUpdate(addLayer(activeDoc, layer));
    setSelectedLayerId(layer.id);
  };

  const handleAddShape = (shapeKind: 'rect' | 'circle' | 'pill') => {
    if (!activeDoc) return;
    const layer: CanvasLayer = {
      id: crypto.randomUUID(),
      type: 'shape',
      name: shapeKind === 'circle' ? 'Accent Circle' : shapeKind === 'pill' ? 'Pill Badge' : 'Accent Card',
      x: Math.round(activeDoc.width * 0.25),
      y: Math.round(activeDoc.height * 0.25),
      width: shapeKind === 'pill' ? 320 : 240,
      height: shapeKind === 'pill' ? 64 : 240,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.9,
      visible: true,
      locked: false,
      shapeKind,
      fill: project.brandColors.accent || '#0EA5E9',
      cornerRadius: shapeKind === 'pill' ? 32 : 24,
    };
    commitDocUpdate(addLayer(activeDoc, layer));
    setSelectedLayerId(layer.id);
  };

  const handleUploadImageLayer = async (file: File) => {
    if (!activeDoc) return;
    const stored = await localAssetAdapter.upload(file, { role: 'canvas-image' });
    const size = Math.min(activeDoc.width, activeDoc.height) * 0.38;
    const layer: CanvasLayer = {
      id: crypto.randomUUID(),
      type: 'image',
      name: file.name,
      x: Math.round((activeDoc.width - size) / 2),
      y: Math.round((activeDoc.height - size) / 2),
      width: Math.round(size),
      height: Math.round(size),
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      assetId: stored.id,
      cornerRadius: 24,
    };
    commitDocUpdate(addLayer(activeDoc, layer));
    setSelectedLayerId(layer.id);
  };

  const handleAddTabletVariants = async () => {
    const activeConcept =
      project.concepts.find((c) => c.id === project.selectedConceptId) ||
      project.concepts[0] ||
      buildDefaultConcepts(project)[0];

    const existingTabletIds = new Set(
      project.canvases.filter((c) => c.kind === 'screenshot_tablet').map((c) => c.screenshotId)
    );
    const toAdd = project.screenshots
      .filter((s) => !existingTabletIds.has(s.id))
      .map((shot, idx) =>
        createPhoneScreenshotDocument({
          project,
          screenshot: shot,
          index: idx,
          concept: activeConcept,
          kind: 'screenshot_tablet',
        })
      );

    if (toAdd.length === 0) return;
    const nextCanvases = [...project.canvases, ...toAdd];
    await onUpdateProject({ ...project, canvases: nextCanvases });
    setActiveDocId(toAdd[0].id);
  };

  const handleGenerateAiVectorConcepts = async () => {
    if (!activeDoc) return;
    const conceptKind =
      activeDoc.kind === 'app_icon'
        ? 'app_icon'
        : activeDoc.kind === 'feature_graphic'
          ? 'feature_graphic'
          : 'screenshot_bg';
    setAiError(null);
    setLoadingConcepts(true);
    try {
      const { concepts } = await authorizedPost<{ concepts: VectorArtworkConcept[] }>(
        '/api/ai/vector-concepts',
        {
          kind: conceptKind,
          appName: project.name,
          category: project.category,
          description: project.description,
          brandColors: project.brandColors,
        }
      );
      setAiConcepts(concepts);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate AI concepts.');
    } finally {
      setLoadingConcepts(false);
    }
  };

  const handleApplyVectorConcept = (conceptItem: VectorArtworkConcept) => {
    if (!activeDoc) return;
    const baseConcept =
      project.concepts.find((c) => c.id === project.selectedConceptId) ||
      project.concepts[0] ||
      buildDefaultConcepts(project)[0];

    const safeFrom = normalizeHexColor(conceptItem.backgroundFrom, baseConcept.palette.background);
    const safeTo = normalizeHexColor(conceptItem.backgroundTo, baseConcept.palette.backgroundEnd);
    const safeAccent = normalizeHexColor(conceptItem.accentColor, baseConcept.palette.accent);

    const customConcept = {
      ...baseConcept,
      palette: {
        ...baseConcept.palette,
        background: safeFrom,
        backgroundEnd: safeTo,
        accent: safeAccent,
      },
    };

    if (activeDoc.kind === 'app_icon') {
      commitDocUpdate(
        createAppIconDocument({
          project,
          concept: customConcept,
          svgEmblem: conceptItem.svgMarkup,
        })
      );
      return;
    }

    if (activeDoc.kind === 'feature_graphic') {
      commitDocUpdate(
        createFeatureGraphicDocument({
          project,
          concept: customConcept,
          svgBackdrop: conceptItem.svgMarkup,
        })
      );
      return;
    }

    // For phone/tablet screenshot canvases, update the background gradient and add/replace the AI SVG backdrop layer
    const nextLayers = activeDoc.layers
      .filter((l) => l.name !== 'AI Vector Backdrop')
      .map((l) =>
        l.type === 'background'
          ? {
              ...l,
              fill: safeFrom,
              gradientFrom: safeFrom,
              gradientTo: safeTo,
            }
          : l
      );
    const bgIndex = nextLayers.findIndex((l) => l.type === 'background');
    const backdropLayer: CanvasLayer = {
      id: crypto.randomUUID(),
      type: 'icon',
      name: 'AI Vector Backdrop',
      x: 0,
      y: 0,
      width: activeDoc.width,
      height: activeDoc.height,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 0.42,
      visible: true,
      locked: false,
      svgMarkup: conceptItem.svgMarkup,
    };
    nextLayers.splice(bgIndex >= 0 ? bgIndex + 1 : 0, 0, backdropLayer);
    commitDocUpdate({
      ...activeDoc,
      backgroundColor: safeFrom,
      layers: nextLayers,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportCurrent = async (format: 'png' | 'jpeg') => {
    if (!activeDoc) return;
    setExporting(true);
    try {
      const blob = await exportCanvasDocumentBlob({ doc: activeDoc, format });
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      const fileName = `${activeDoc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      triggerBlobDownload(blob, fileName);
      await onRecordExport({
        id: crypto.randomUUID(),
        projectId: project.id,
        projectName: project.name,
        ownerUid: project.ownerUid,
        kind:
          activeDoc.kind === 'app_icon'
            ? 'app_icon'
            : activeDoc.kind === 'feature_graphic'
              ? 'feature_graphic'
              : 'screenshot',
        fileName,
        format,
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
      });
    } finally {
      setExporting(false);
    }
  };

  if (!activeDoc) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Upload screenshots or create a project to open the Design Studio.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Document Tabs & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {project.canvases.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setActiveDocId(doc.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                doc.id === activeDoc.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900'
              }`}
            >
              {doc.name}
            </button>
          ))}
          {project.screenshots.length > 0 &&
            !project.canvases.some((c) => c.kind === 'screenshot_tablet') && (
              <button
                type="button"
                onClick={handleAddTabletVariants}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer whitespace-nowrap"
              >
                <Tablet className="w-3.5 h-3.5" />
                <span>+ Tablet Screens</span>
              </button>
            )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mr-1">
            {activeDoc.width}×{activeDoc.height}px
            {saveStatus === 'saving' ? ' · Saving...' : saveStatus === 'saved' ? ' · Saved' : ''}
          </span>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportCurrent('png')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export PNG</span>
          </button>
          {activeDoc.kind !== 'app_icon' && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportCurrent('jpeg')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <span>JPEG</span>
            </button>
          )}
        </div>
      </div>

      {/* AI Concept Strip for Screenshots, Feature Graphic & App Icon */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              {activeDoc.kind === 'app_icon'
                ? 'AI App Icon Concepts (512×512 Editable Vectors)'
                : activeDoc.kind === 'feature_graphic'
                  ? 'AI Feature Graphic Concepts (1024×500 Editable Backdrops)'
                  : `AI Background Concepts (${activeDoc.width}×${activeDoc.height} Editable Backdrops)`}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Generate 3 custom Gemini vector concepts tailored to {project.name} and apply to this canvas.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateAiVectorConcepts}
            disabled={loadingConcepts}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{loadingConcepts ? 'Generating...' : 'Generate 3 AI Concepts'}</span>
          </button>
        </div>
        {aiError && <p className="text-xs text-red-600">{aiError}</p>}
        {aiConcepts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {aiConcepts.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleApplyVectorConcept(c)}
                className="text-left p-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 transition-colors flex items-center gap-3 cursor-pointer"
              >
                <div
                  className="w-12 h-12 rounded-lg shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center"
                  style={{
                    background: `linear-gradient(135deg, ${c.backgroundFrom}, ${c.backgroundTo})`,
                  }}
                >
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(c.svgMarkup)}`}
                    alt={c.title}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {c.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {c.rationale}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main 3-Pane Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch min-h-[640px]">
        {/* Left: Layer Stack */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <Layers className="w-3.5 h-3.5 text-blue-600" />
              <span>Layers ({activeDoc.layers.length})</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleAddText}
                title="Add Text"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Type className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAddShape('rect')}
                title="Add Shape"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Shapes className="w-3.5 h-3.5" />
              </button>
              <label
                title="Add Image / Logo"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadImageLayer(f);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 max-h-[560px]">
            {[...activeDoc.layers].reverse().map((layer) => {
              const isSelected = layer.id === selectedLayerId;
              return (
                <div
                  key={layer.id}
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`px-3 py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{layer.name}</div>
                    <div className="text-[10px] text-slate-400 uppercase">{layer.type}</div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        commitDocUpdate(
                          updateLayer(activeDoc, layer.id, { visible: !layer.visible })
                        );
                      }}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      {layer.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        commitDocUpdate(
                          updateLayer(activeDoc, layer.id, { locked: !layer.locked })
                        );
                      }}
                      className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      {layer.locked ? (
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: Konva Interactive Viewport */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 flex flex-col overflow-hidden">
          {/* Canvas Toolbar */}
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPanMode(false)}
                title="Select Tool"
                className={`p-1.5 rounded cursor-pointer ${
                  !panMode
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <MousePointer className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPanMode(true)}
                title="Pan Canvas"
                className={`p-1.5 rounded cursor-pointer ${
                  panMode
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
              </button>
              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title="Undo (Ctrl+Z)"
                className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title="Redo (Ctrl+Shift+Z)"
                className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
              {selectedLayer && (
                <>
                  <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
                  <button
                    type="button"
                    onClick={() => {
                      const res = duplicateLayer(activeDoc, selectedLayer.id);
                      commitDocUpdate(res.doc);
                      if (res.newLayerId) setSelectedLayerId(res.newLayerId);
                    }}
                    title="Duplicate Layer"
                    className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitDocUpdate(reorderLayer(activeDoc, selectedLayer.id, 'forward'))
                    }
                    title="Bring Forward"
                    className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitDocUpdate(reorderLayer(activeDoc, selectedLayer.id, 'backward'))
                    }
                    title="Send Backward"
                    className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  {selectedLayer.type !== 'background' && (
                    <button
                      type="button"
                      onClick={() => {
                        commitDocUpdate(deleteLayer(activeDoc, selectedLayer.id));
                        setSelectedLayerId(null);
                      }}
                      title="Delete Layer"
                      className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.15, Number((z - 0.08).toFixed(2))))}
                className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300 w-10 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.08).toFixed(2))))}
                className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => fitCanvasToViewport(activeDoc)}
                className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Fit
              </button>
            </div>
          </div>

          {/* Stage Wrapper */}
          <div
            ref={viewportRef}
            onMouseDown={(e) => {
              if (!panMode) return;
              isPanningRef.current = true;
              panStartRef.current = {
                x: e.clientX - panOffset.x,
                y: e.clientY - panOffset.y,
              };
            }}
            onMouseMove={(e) => {
              if (!isPanningRef.current) return;
              setPanOffset({
                x: e.clientX - panStartRef.current.x,
                y: e.clientY - panStartRef.current.y,
              });
            }}
            onMouseUp={() => {
              isPanningRef.current = false;
            }}
            onMouseLeave={() => {
              isPanningRef.current = false;
            }}
            className={`flex-1 studio-grid-bg overflow-auto flex items-center justify-center p-8 min-h-[540px] ${
              panMode ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            <div
              style={{
                transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
              }}
              className="shadow-2xl ring-1 ring-slate-900/10 dark:ring-white/10 bg-transparent"
            >
              <div ref={stageContainerRef} />
            </div>
          </div>
        </div>

        {/* Right: Element Property Inspector */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              {selectedLayer ? selectedLayer.name : 'Canvas Inspector'}
            </span>
            {selectedLayer && (
              <span className="text-[11px] font-mono text-slate-400">{selectedLayer.type}</span>
            )}
          </div>

          <div className="p-4 space-y-4 overflow-y-auto max-h-[560px] text-xs">
            {!selectedLayer ? (
              <div className="space-y-4">
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                  Click any layer on the canvas or in the layer list to edit typography, colors,
                  coordinates, opacity, or drop shadows.
                </p>
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="font-medium text-slate-700 dark:text-slate-200">Quick Add Elements</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleAddText}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Headline</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('pill')}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Pill Badge</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddShape('circle')}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Circle Glow</span>
                    </button>
                    <label className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Plus className="w-3.5 h-3.5" />
                      <span>Logo / Photo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImageLayer(f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Position & Size */}
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: 'x', label: 'X', val: selectedLayer.x },
                    { key: 'y', label: 'Y', val: selectedLayer.y },
                    { key: 'width', label: 'Width', val: selectedLayer.width },
                    { key: 'height', label: 'Height', val: selectedLayer.height },
                  ].map((field) => (
                    <label key={field.key} className="block">
                      <span className="text-[11px] text-slate-500 block mb-1">{field.label}</span>
                      <input
                        type="number"
                        value={Math.round(field.val)}
                        onChange={(e) =>
                          commitDocUpdate(
                            updateLayer(activeDoc, selectedLayer.id, {
                              [field.key]: Number(e.target.value) || 0,
                            })
                          )
                        }
                        className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </label>
                  ))}
                </div>

                {/* Rotation & Opacity */}
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] text-slate-500 block mb-1">Rotation (°)</span>
                    <input
                      type="number"
                      value={Math.round(selectedLayer.rotation)}
                      onChange={(e) =>
                        commitDocUpdate(
                          updateLayer(activeDoc, selectedLayer.id, {
                            rotation: Number(e.target.value) || 0,
                          })
                        )
                      }
                      className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-500 block mb-1">
                      Opacity ({Math.round(selectedLayer.opacity * 100)}%)
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={selectedLayer.opacity}
                      onChange={(e) =>
                        commitDocUpdate(
                          updateLayer(activeDoc, selectedLayer.id, {
                            opacity: Number(e.target.value),
                          })
                        )
                      }
                      className="w-full mt-2"
                    />
                  </label>
                </div>

                {/* Text Controls */}
                {selectedLayer.type === 'text' && (
                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <label className="block">
                      <span className="text-[11px] text-slate-500 block mb-1">Text Copy</span>
                      <textarea
                        rows={3}
                        value={selectedLayer.text || ''}
                        onChange={(e) =>
                          commitDocUpdate(
                            updateLayer(activeDoc, selectedLayer.id, { text: e.target.value })
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block">
                        <span className="text-[11px] text-slate-500 block mb-1">Font Size</span>
                        <input
                          type="number"
                          min={10}
                          max={320}
                          value={selectedLayer.fontSize || 36}
                          onChange={(e) =>
                            commitDocUpdate(
                              updateLayer(activeDoc, selectedLayer.id, {
                                fontSize: Math.max(10, Number(e.target.value) || 24),
                              })
                            )
                          }
                          className="w-full px-2.5 py-1.5 font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500 block mb-1">Alignment</span>
                        <select
                          value={selectedLayer.align || 'left'}
                          onChange={(e) =>
                            commitDocUpdate(
                              updateLayer(activeDoc, selectedLayer.id, {
                                align: e.target.value as 'left' | 'center' | 'right',
                              })
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-[11px] text-slate-500 block mb-1">Font Family</span>
                      <select
                        value={selectedLayer.fontFamily || 'Plus Jakarta Sans'}
                        onChange={(e) =>
                          commitDocUpdate(
                            updateLayer(activeDoc, selectedLayer.id, {
                              fontFamily: e.target.value,
                            })
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      >
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                        <option value="DM Sans">DM Sans</option>
                        <option value="JetBrains Mono">JetBrains Mono</option>
                        <option value="Georgia">Georgia</option>
                      </select>
                    </label>
                  </div>
                )}

                {/* Color & Gradient Controls */}
                {(selectedLayer.type === 'text' ||
                  selectedLayer.type === 'shape' ||
                  selectedLayer.type === 'background' ||
                  selectedLayer.type === 'device_frame') && (
                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block">
                        <span className="text-[11px] text-slate-500 block mb-1">
                          {selectedLayer.gradientFrom ? 'Gradient Start' : 'Fill Color'}
                        </span>
                        <input
                          type="color"
                          value={normalizeHexColor(
                            selectedLayer.gradientFrom || selectedLayer.fill,
                            '#2563EB'
                          )}
                          onChange={(e) =>
                            commitDocUpdate(
                              updateLayer(
                                activeDoc,
                                selectedLayer.id,
                                selectedLayer.gradientFrom
                                  ? { gradientFrom: e.target.value, fill: e.target.value }
                                  : { fill: e.target.value }
                              )
                            )
                          }
                          className="w-full h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                        />
                      </label>

                      {selectedLayer.gradientTo && (
                        <label className="block">
                          <span className="text-[11px] text-slate-500 block mb-1">
                            Gradient End
                          </span>
                          <input
                            type="color"
                            value={normalizeHexColor(selectedLayer.gradientTo, '#1E293B')}
                            onChange={(e) =>
                              commitDocUpdate(
                                updateLayer(activeDoc, selectedLayer.id, {
                                  gradientTo: e.target.value,
                                })
                              )
                            }
                            className="w-full h-8 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
                          />
                        </label>
                      )}
                    </div>

                    {selectedLayer.type !== 'text' && (
                      <label className="block">
                        <span className="text-[11px] text-slate-500 block mb-1">
                          Corner Radius ({selectedLayer.cornerRadius || 0}px)
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={160}
                          value={selectedLayer.cornerRadius || 0}
                          onChange={(e) =>
                            commitDocUpdate(
                              updateLayer(activeDoc, selectedLayer.id, {
                                cornerRadius: Number(e.target.value),
                              })
                            )
                          }
                          className="w-full"
                        />
                      </label>
                    )}
                  </div>
                )}

                {/* Swap real screenshot inside screenshot layer */}
                {selectedLayer.type === 'screenshot' && project.screenshots.length > 1 && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <label className="block">
                      <span className="text-[11px] text-slate-500 block mb-1">
                        Source Android Screenshot
                      </span>
                      <select
                        value={selectedLayer.assetId || ''}
                        onChange={(e) =>
                          commitDocUpdate(
                            updateLayer(activeDoc, selectedLayer.id, {
                              assetId: e.target.value,
                            })
                          )
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                      >
                        {project.screenshots.map((shot, idx) => (
                          <option key={shot.id} value={shot.assetId}>
                            {idx + 1}. {shot.fileName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
