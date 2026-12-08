import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CopyPlus,
  Crop,
  Download,
  Plus,
  Redo2,
  RefreshCw,
  Scissors,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  AnnotationItem,
  AnnotationType,
  BreakdownStep,
  CropBox,
  DetectedRegion,
  ReferenceImage,
} from '../types/breakdown';
import {
  clamp01,
  createHistory,
  moveAnnotation,
  normalizeCropBox,
  pushHistory,
  redoHistory,
  resizeAnnotation,
  undoHistory,
  type HistoryStack,
} from '../utils/annotationMath';
import {
  cropImageToDataUrl,
  renderAnnotatedImageBlob,
  triggerDownloadBlob,
} from '../utils/canvasExport';

const ANNOTATION_TYPES: Array<{ value: AnnotationType; label: string }> = [
  { value: 'arrow', label: 'Arrow' },
  { value: 'curved_arrow', label: 'Curved Arrow' },
  { value: 'circle', label: 'Circle / Ellipse' },
  { value: 'rectangle', label: 'Rectangle Box' },
  { value: 'highlight', label: 'Highlight Region' },
  { value: 'numbered_marker', label: 'Numbered Marker' },
  { value: 'text_label', label: 'Text Label' },
  { value: 'callout', label: 'Callout' },
  { value: 'connecting_line', label: 'Connecting Line' },
  { value: 'underline', label: 'Underline' },
  { value: 'dashed_outline', label: 'Dashed Outline' },
  { value: 'focus_indicator', label: 'Focus Indicator' },
];

const COLOR_SWATCHES = ['#D97706', '#9A3412', '#1E3A8A', '#14532D', '#FFFFFF', '#1C1917'];

interface AnnotationCanvasProps {
  image: ReferenceImage;
  allImages: ReferenceImage[];
  steps: BreakdownStep[];
  currentStepId?: string;
  isReadOnly: boolean;
  onUpdateAnnotations: (imageId: string, annotations: AnnotationItem[]) => void;
  onExtractCrop: (parentImage: ReferenceImage, cropBox: CropBox, label: string, dataUrl: string) => Promise<void>;
  onReplaceImageFile: (imageId: string, file: File) => Promise<void>;
  onDuplicateImage: (imageId: string, targetStepId?: string) => void;
  onDeleteImageFromStep: (imageId: string, stepId?: string) => void;
  onMoveImageToStep: (imageId: string, fromStepId: string, toStepId: string) => void;
  onUpdateImageScale: (imageId: string, scale: number) => void;
}

export const AnnotationCanvas: React.FC<AnnotationCanvasProps> = ({
  image,
  allImages,
  steps,
  currentStepId,
  isReadOnly,
  onUpdateAnnotations,
  onExtractCrop,
  onReplaceImageFile,
  onDuplicateImage,
  onDeleteImageFromStep,
  onMoveImageToStep,
  onUpdateImageScale,
}) => {
  const [viewMode, setViewMode] = useState<'annotated' | 'original'>('annotated');
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [newAnnType, setNewAnnType] = useState<AnnotationType>('arrow');
  const [history, setHistory] = useState<HistoryStack<AnnotationItem[]>>(() =>
    createHistory(image.annotations)
  );
  const [showRegionOverlay, setShowRegionOverlay] = useState(false);
  const [isManualCropMode, setIsManualCropMode] = useState(false);
  const [manualCrop, setManualCrop] = useState<CropBox>({ x: 0.15, y: 0.15, width: 0.4, height: 0.6 });
  const [cropLabel, setCropLabel] = useState('Extracted Region');
  const [isExtracting, setIsExtracting] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const dragStateRef = useRef<{
    annId: string;
    mode: 'move' | 'resize' | 'endpoint';
    startNormX: number;
    startNormY: number;
    snapshot: AnnotationItem;
  } | null>(null);

  // Sync external annotation resets when switching projects/images
  useEffect(() => {
    setHistory(createHistory(image.annotations));
    setSelectedAnnId(null);
  }, [image.id]);

  const commitAnnotations = (next: AnnotationItem[], recordHistory = true) => {
    if (recordHistory) {
      setHistory((prev) => pushHistory(prev, next));
    }
    onUpdateAnnotations(image.id, next);
  };

  const handleUndo = () => {
    const nextStack = undoHistory(history);
    setHistory(nextStack);
    onUpdateAnnotations(image.id, nextStack.present);
  };

  const handleRedo = () => {
    const nextStack = redoHistory(history);
    setHistory(nextStack);
    onUpdateAnnotations(image.id, nextStack.present);
  };

  const getNormCoords = (clientX: number, clientY: number): { nx: number; ny: number } => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { nx: 0.5, ny: 0.5 };
    return {
      nx: clamp01((clientX - rect.left) / rect.width),
      ny: clamp01((clientY - rect.top) / rect.height),
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag || isReadOnly) return;
    const { nx, ny } = getNormCoords(e.clientX, e.clientY);
    const dx = nx - drag.startNormX;
    const dy = ny - drag.startNormY;

    const updated = image.annotations.map((ann) => {
      if (ann.id !== drag.annId) return ann;
      if (drag.mode === 'move') {
        return moveAnnotation(drag.snapshot, dx, dy);
      }
      if (drag.mode === 'resize') {
        return resizeAnnotation(
          drag.snapshot,
          (drag.snapshot.width ?? 0.12) + dx,
          (drag.snapshot.height ?? 0.12) + dy
        );
      }
      if (drag.mode === 'endpoint') {
        return {
          ...drag.snapshot,
          x2: clamp01((drag.snapshot.x2 ?? drag.snapshot.x + 0.12) + dx),
          y2: clamp01((drag.snapshot.y2 ?? drag.snapshot.y + 0.12) + dy),
        };
      }
      return ann;
    });

    onUpdateAnnotations(image.id, updated);
  };

  const handlePointerUp = () => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      setHistory((prev) => pushHistory(prev, image.annotations));
    }
  };

  const handleAddAnnotation = () => {
    const idx = image.annotations.length + 1;
    const base: AnnotationItem = {
      id: `ann-${Date.now()}-${idx}`,
      type: newAnnType,
      label: `Note ${idx}`,
      description: 'Explain why this visual element matters.',
      x: 0.32,
      y: 0.35,
      color: '#D97706',
      strokeWidth: 2.5,
      status: 'manual',
    };

    if (
      newAnnType === 'arrow' ||
      newAnnType === 'curved_arrow' ||
      newAnnType === 'callout' ||
      newAnnType === 'connecting_line' ||
      newAnnType === 'underline'
    ) {
      base.x2 = 0.52;
      base.y2 = newAnnType === 'underline' ? 0.35 : 0.48;
    } else if (
      newAnnType === 'circle' ||
      newAnnType === 'rectangle' ||
      newAnnType === 'highlight' ||
      newAnnType === 'dashed_outline' ||
      newAnnType === 'focus_indicator'
    ) {
      base.width = 0.22;
      base.height = 0.22;
    } else if (newAnnType === 'numbered_marker') {
      base.number = idx;
    }

    const next = [...image.annotations, base];
    commitAnnotations(next);
    setSelectedAnnId(base.id);
    setViewMode('annotated');
  };

  const selectedAnnotation = image.annotations.find((a) => a.id === selectedAnnId) || null;

  const updateSelected = (patch: Partial<AnnotationItem>) => {
    if (!selectedAnnotation) return;
    const next = image.annotations.map((a) =>
      a.id === selectedAnnotation.id ? { ...a, ...patch } : a
    );
    commitAnnotations(next);
  };

  const handleExtractRegion = async (region: DetectedRegion | CropBox, label: string) => {
    setIsExtracting(true);
    try {
      const box = normalizeCropBox({
        x: region.x,
        y: region.y,
        width: region.width,
        height: region.height,
      });
      const dataUrl = await cropImageToDataUrl(image.url, box);
      await onExtractCrop(image, box, label, dataUrl);
      setIsManualCropMode(false);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleExtractAllRegions = async () => {
    if (image.detectedRegions.length === 0) return;
    setIsExtracting(true);
    try {
      for (const region of image.detectedRegions) {
        const box = normalizeCropBox(region);
        const dataUrl = await cropImageToDataUrl(image.url, box);
        await onExtractCrop(image, box, region.label, dataUrl);
      }
      setShowRegionOverlay(false);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleDownloadOriginal = async () => {
    const resp = await fetch(image.url);
    const blob = await resp.blob();
    triggerDownloadBlob(blob, image.filename);
  };

  const handleDownloadAnnotated = async () => {
    const blob = await renderAnnotatedImageBlob(image);
    const baseName = image.filename.replace(/\.[^.]+$/, '');
    triggerDownloadBlob(blob, `${baseName}-annotated.png`);
  };

  const parentImage = image.parentImageId
    ? allImages.find((i) => i.id === image.parentImageId)
    : undefined;

  const displayScale = image.displayScale ?? 100;

  return (
    <div className="space-y-3" data-testid={`annotation-canvas-${image.id}`}>
      {/* Image Header & Mode Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-mono font-medium text-[#1C1917]">{image.filename}</span>
          {image.isCrop && parentImage && (
            <span className="text-[#78716C]">· Extracted from {parentImage.filename}</span>
          )}
          {image.analysis.isCollage && (
            <span className="text-[#9A3412] font-medium">
              · Multi-panel collage ({image.detectedRegions.length} regions)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 no-print">
          <div className="inline-flex rounded border border-[#D6CEBE] bg-[#EBE6DF] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('annotated')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                viewMode === 'annotated' ? 'bg-[#FFFFFF] text-[#1C1917]' : 'text-[#57534E]'
              }`}
            >
              Annotated ({image.annotations.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('original')}
              className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                viewMode === 'original' ? 'bg-[#FFFFFF] text-[#1C1917]' : 'text-[#57534E]'
              }`}
            >
              Original
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadAnnotated}
            title="Download annotated PNG"
            className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
          >
            <Download className="h-3 w-3" />
            Annotated PNG
          </button>
          <button
            type="button"
            onClick={handleDownloadOriginal}
            title="Download original image"
            className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#57534E] hover:bg-[#F3EFE6] cursor-pointer"
          >
            Original
          </button>
        </div>
      </div>

      {/* Main Image + Interactive SVG Overlay Container */}
      <div className="rounded-md border border-[#E5E0D8] bg-[#1C1917] p-2">
        <div
          ref={containerRef}
          style={{ width: `${displayScale}%` }}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="relative mx-auto select-none overflow-hidden"
        >
          <img
            src={image.url}
            alt={image.analysis.mainSubject || image.filename}
            referrerPolicy="no-referrer"
            draggable={false}
            className="block h-auto w-full"
          />

          {/* SVG Overlay (Never modifies original image) */}
          {viewMode === 'annotated' && (
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full"
              aria-label={`Visual annotations for ${image.filename}`}
            >
              <defs>
                <marker
                  id={`arrow-${image.id}`}
                  markerWidth="10"
                  markerHeight="7"
                  refX="8"
                  refY="3.5"
                  orient="auto"
                >
                  <polygon points="0 0, 10 3.5, 0 7" fill="#D97706" />
                </marker>
              </defs>

              {image.annotations.map((ann) => {
                const isSelected = ann.id === selectedAnnId && !isReadOnly;
                const x = ann.x * 1000;
                const y = ann.y * 1000;
                const x2 = (ann.x2 ?? ann.x + 0.12) * 1000;
                const y2 = (ann.y2 ?? ann.y + 0.12) * 1000;
                const w = (ann.width ?? 0.15) * 1000;
                const h = (ann.height ?? 0.15) * 1000;
                const color = ann.color || '#D97706';
                const sw = (ann.strokeWidth || 2.5) * 1.4;

                return (
                  <g
                    key={ann.id}
                    onPointerDown={(e) => {
                      if (isReadOnly) return;
                      e.stopPropagation();
                      const { nx, ny } = getNormCoords(e.clientX, e.clientY);
                      setSelectedAnnId(ann.id);
                      dragStateRef.current = {
                        annId: ann.id,
                        mode: 'move',
                        startNormX: nx,
                        startNormY: ny,
                        snapshot: ann,
                      };
                    }}
                    className={!isReadOnly ? 'cursor-move' : undefined}
                  >
                    {ann.type === 'circle' && (
                      <ellipse
                        cx={x + w / 2}
                        cy={y + h / 2}
                        rx={Math.max(12, w / 2)}
                        ry={Math.max(12, h / 2)}
                        fill="transparent"
                        stroke={color}
                        strokeWidth={sw}
                      />
                    )}
                    {(ann.type === 'rectangle' || ann.type === 'focus_indicator') && (
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        fill="transparent"
                        stroke={color}
                        strokeWidth={sw}
                        rx={ann.type === 'focus_indicator' ? 12 : 4}
                      />
                    )}
                    {ann.type === 'dashed_outline' && (
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        fill="transparent"
                        stroke={color}
                        strokeWidth={sw}
                        strokeDasharray="16 10"
                        rx={4}
                      />
                    )}
                    {ann.type === 'highlight' && (
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        fill={color}
                        fillOpacity={0.22}
                        stroke={color}
                        strokeWidth={sw}
                        rx={4}
                      />
                    )}
                    {(ann.type === 'arrow' || ann.type === 'callout') && (
                      <line
                        x1={x}
                        y1={y}
                        x2={x2}
                        y2={y2}
                        stroke={color}
                        strokeWidth={sw}
                        markerEnd={`url(#arrow-${image.id})`}
                      />
                    )}
                    {ann.type === 'curved_arrow' && (
                      <path
                        d={`M ${x} ${y} Q ${(x + x2) / 2} ${Math.min(y, y2) - 90} ${x2} ${y2}`}
                        fill="none"
                        stroke={color}
                        strokeWidth={sw}
                        markerEnd={`url(#arrow-${image.id})`}
                      />
                    )}
                    {(ann.type === 'connecting_line' || ann.type === 'underline') && (
                      <line x1={x} y1={y} x2={x2} y2={y2} stroke={color} strokeWidth={sw} />
                    )}
                    {ann.type === 'numbered_marker' && (
                      <g>
                        <circle cx={x} cy={y} r={22} fill={color} />
                        <text
                          x={x}
                          y={y + 6}
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="20"
                          fontWeight="700"
                        >
                          {ann.number ?? 1}
                        </text>
                      </g>
                    )}

                    {/* Label Tag */}
                    {ann.label && (() => {
                      const labelWidth = Math.max(70, Math.round(ann.label.length * 10.5 + 22));
                      const tagX = Math.max(12, Math.min(1000 - labelWidth - 8, x));
                      const tagY = Math.max(28, y - 14);
                      return (
                        <g transform={`translate(${tagX}, ${tagY})`}>
                          <rect
                            x={-6}
                            y={-22}
                            width={labelWidth}
                            height={28}
                            rx={5}
                            fill="#1C1917"
                            fillOpacity={0.92}
                            stroke={isSelected ? '#FFFFFF' : color}
                            strokeWidth={isSelected ? 2 : 1}
                          />
                          <text x={4} y={-3} fill="#FBF9F5" fontSize="16" fontWeight="600">
                            {ann.label}
                          </text>
                        </g>
                      );
                    })()}

                    {/* Resize / Endpoint Handles when Selected */}
                    {isSelected && ann.width !== undefined && ann.height !== undefined && (
                      <rect
                        x={x + w - 10}
                        y={y + h - 10}
                        width={20}
                        height={20}
                        rx={3}
                        fill="#FFFFFF"
                        stroke="#9A3412"
                        strokeWidth={3}
                        className="cursor-nwse-resize"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const { nx, ny } = getNormCoords(e.clientX, e.clientY);
                          dragStateRef.current = {
                            annId: ann.id,
                            mode: 'resize',
                            startNormX: nx,
                            startNormY: ny,
                            snapshot: ann,
                          };
                        }}
                      />
                    )}
                    {isSelected && ann.x2 !== undefined && ann.y2 !== undefined && (
                      <circle
                        cx={x2}
                        cy={y2}
                        r={12}
                        fill="#FFFFFF"
                        stroke="#9A3412"
                        strokeWidth={3}
                        className="cursor-grab"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const { nx, ny } = getNormCoords(e.clientX, e.clientY);
                          dragStateRef.current = {
                            annId: ann.id,
                            mode: 'endpoint',
                            startNormX: nx,
                            startNormY: ny,
                            snapshot: ann,
                          };
                        }}
                      />
                    )}
                  </g>
                );
              })}

              {/* Detected Collage Region Outlines */}
              {showRegionOverlay &&
                image.detectedRegions.map((reg, idx) => (
                  <g key={reg.id}>
                    <rect
                      x={reg.x * 1000}
                      y={reg.y * 1000}
                      width={reg.width * 1000}
                      height={reg.height * 1000}
                      fill="#1E3A8A"
                      fillOpacity={0.12}
                      stroke="#FFFFFF"
                      strokeWidth={3}
                      strokeDasharray="12 8"
                    />
                    <text
                      x={reg.x * 1000 + 12}
                      y={reg.y * 1000 + 30}
                      fill="#FFFFFF"
                      fontSize="20"
                      fontWeight="700"
                    >
                      #{idx + 1} {reg.label}
                    </text>
                  </g>
                ))}

              {/* Manual Crop Box Preview */}
              {isManualCropMode && (
                <rect
                  x={manualCrop.x * 1000}
                  y={manualCrop.y * 1000}
                  width={manualCrop.width * 1000}
                  height={manualCrop.height * 1000}
                  fill="#9A3412"
                  fillOpacity={0.18}
                  stroke="#FFFFFF"
                  strokeWidth={4}
                  strokeDasharray="10 6"
                />
              )}
            </svg>
          )}
        </div>
      </div>

      {/* Editor Annotation & Crop Toolbar */}
      {!isReadOnly && (
        <div className="space-y-3 rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3 text-xs no-print">
          {/* Row 1: Add Annotation + Undo/Redo + Crop/Region + Scale */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Annotation type"
                value={newAnnType}
                onChange={(e) => setNewAnnType(e.target.value as AnnotationType)}
                className="rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2 py-1 text-xs text-[#1C1917]"
              >
                {ANNOTATION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddAnnotation}
                className="inline-flex items-center gap-1 rounded bg-[#1C1917] px-2.5 py-1 text-xs font-medium text-[#FBF9F5] hover:bg-[#292524] cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add Annotation
              </button>
              <button
                type="button"
                aria-label="Undo annotation change"
                disabled={history.past.length === 0}
                onClick={handleUndo}
                className="rounded border border-[#D6CEBE] p-1 text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-35 cursor-pointer"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Redo annotation change"
                disabled={history.future.length === 0}
                onClick={handleRedo}
                className="rounded border border-[#D6CEBE] p-1 text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {image.detectedRegions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowRegionOverlay((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium cursor-pointer ${
                    showRegionOverlay
                      ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A]'
                      : 'border-[#D6CEBE] text-[#1C1917] hover:bg-[#F3EFE6]'
                  }`}
                >
                  <Scissors className="h-3 w-3" />
                  Collage Regions ({image.detectedRegions.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsManualCropMode((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium cursor-pointer ${
                  isManualCropMode
                    ? 'border-[#9A3412] bg-[#9A3412]/10 text-[#9A3412]'
                    : 'border-[#D6CEBE] text-[#1C1917] hover:bg-[#F3EFE6]'
                }`}
              >
                <Crop className="h-3 w-3" />
                Manual Crop
              </button>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-[#57534E]">
                Size
                <input
                  type="range"
                  min={60}
                  max={100}
                  step={10}
                  value={displayScale}
                  onChange={(e) => onUpdateImageScale(image.id, Number(e.target.value))}
                  className="w-16 accent-[#9A3412]"
                />
              </label>
            </div>
          </div>

          {/* Collage Region Extraction Panel */}
          {showRegionOverlay && image.detectedRegions.length > 0 && (
            <div className="rounded border border-[#1E3A8A]/20 bg-[#F7F4EE] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#1C1917]">
                  Detected Sub-Images Inside Collage
                </span>
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={handleExtractAllRegions}
                  className="rounded bg-[#1E3A8A] px-2.5 py-1 text-[11px] font-semibold text-[#FFFFFF] hover:bg-[#172554] disabled:opacity-50 cursor-pointer"
                >
                  {isExtracting ? 'Extracting...' : `Extract All ${image.detectedRegions.length} Regions`}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {image.detectedRegions.map((reg) => (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between gap-2 rounded border border-[#E5E0D8] bg-[#FFFFFF] px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#1C1917]">{reg.label}</p>
                      <p className="truncate text-[11px] text-[#78716C]">{reg.description}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isExtracting}
                      onClick={() => handleExtractRegion(reg, reg.label)}
                      className="shrink-0 rounded border border-[#D6CEBE] px-2 py-1 text-[11px] font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                    >
                      Extract
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Manual Crop Coordinates Panel */}
          {isManualCropMode && (
            <div className="rounded border border-[#9A3412]/30 bg-[#F7F4EE] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#1C1917]">
                  Extract Cropped Sub-Image (Original Remains Preserved)
                </span>
                <input
                  type="text"
                  value={cropLabel}
                  onChange={(e) => setCropLabel(e.target.value)}
                  placeholder="Crop title..."
                  className="rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2 py-1 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="space-y-1 text-[11px] text-[#57534E]">
                  X ({Math.round(manualCrop.x * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={0.9}
                    step={0.02}
                    value={manualCrop.x}
                    onChange={(e) =>
                      setManualCrop((c) => normalizeCropBox({ ...c, x: Number(e.target.value) }))
                    }
                    className="w-full accent-[#9A3412]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#57534E]">
                  Y ({Math.round(manualCrop.y * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={0.9}
                    step={0.02}
                    value={manualCrop.y}
                    onChange={(e) =>
                      setManualCrop((c) => normalizeCropBox({ ...c, y: Number(e.target.value) }))
                    }
                    className="w-full accent-[#9A3412]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#57534E]">
                  Width ({Math.round(manualCrop.width * 100)}%)
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.02}
                    value={manualCrop.width}
                    onChange={(e) =>
                      setManualCrop((c) => normalizeCropBox({ ...c, width: Number(e.target.value) }))
                    }
                    className="w-full accent-[#9A3412]"
                  />
                </label>
                <label className="space-y-1 text-[11px] text-[#57534E]">
                  Height ({Math.round(manualCrop.height * 100)}%)
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.02}
                    value={manualCrop.height}
                    onChange={(e) =>
                      setManualCrop((c) => normalizeCropBox({ ...c, height: Number(e.target.value) }))
                    }
                    className="w-full accent-[#9A3412]"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsManualCropMode(false)}
                  className="rounded border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isExtracting}
                  onClick={() => handleExtractRegion(manualCrop, cropLabel)}
                  className="rounded bg-[#9A3412] px-3 py-1 text-xs font-semibold text-[#FBF9F5] cursor-pointer"
                >
                  {isExtracting ? 'Saving Crop...' : 'Save Extracted Crop'}
                </button>
              </div>
            </div>
          )}

          {/* Selected Annotation Inspector */}
          {selectedAnnotation && (
            <div className="rounded border border-[#E5E0D8] bg-[#FBF9F5] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#1C1917]">
                  Editing Annotation · <span className="font-mono">{selectedAnnotation.type}</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateSelected({
                        status:
                          selectedAnnotation.status === 'approved' ? 'uncertain' : 'approved',
                      })
                    }
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      selectedAnnotation.status === 'approved'
                        ? 'border-[#14532D]/30 bg-[#14532D]/10 text-[#14532D]'
                        : 'border-[#D97706]/40 bg-[#D97706]/10 text-[#9A3412]'
                    }`}
                  >
                    {selectedAnnotation.status === 'approved' ? (
                      <>
                        <Check className="h-3 w-3" /> Approved
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3 w-3" /> Needs Review
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = image.annotations.filter((a) => a.id !== selectedAnnotation.id);
                      commitAnnotations(next);
                      setSelectedAnnId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#9A3412]/30 px-2 py-0.5 text-[11px] text-[#9A3412] hover:bg-[#9A3412]/10 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  aria-label="Annotation label"
                  value={selectedAnnotation.label}
                  onChange={(e) => updateSelected({ label: e.target.value })}
                  placeholder="Short annotation label..."
                  className="rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  aria-label="Annotation description"
                  value={selectedAnnotation.description}
                  onChange={(e) => updateSelected({ description: e.target.value })}
                  placeholder="Purpose / explanation..."
                  className="rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-[#57534E]">Color:</span>
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Color ${swatch}`}
                      onClick={() => updateSelected({ color: swatch })}
                      style={{ backgroundColor: swatch }}
                      className={`h-5 w-5 rounded-full border cursor-pointer ${
                        selectedAnnotation.color === swatch
                          ? 'ring-2 ring-[#9A3412] ring-offset-1 border-[#1C1917]'
                          : 'border-[#D6CEBE]'
                      }`}
                    />
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-[11px] text-[#57534E]">
                  Thickness ({selectedAnnotation.strokeWidth}px)
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={0.5}
                    value={selectedAnnotation.strokeWidth}
                    onChange={(e) => updateSelected({ strokeWidth: Number(e.target.value) })}
                    className="w-20 accent-[#9A3412]"
                  />
                </label>

                {selectedAnnotation.type === 'numbered_marker' && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[#57534E]">
                    Number
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={selectedAnnotation.number ?? 1}
                      onChange={(e) => updateSelected({ number: Number(e.target.value) || 1 })}
                      className="w-12 rounded border border-[#D6CEBE] px-1.5 py-0.5 text-xs"
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {/* Annotations List Quick Select & Image Management */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {image.annotations.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setSelectedAnnId(a.id);
                    setViewMode('annotated');
                  }}
                  className={`rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                    selectedAnnId === a.id
                      ? 'border-[#9A3412] bg-[#9A3412]/10 font-semibold text-[#9A3412]'
                      : a.status === 'uncertain'
                        ? 'border-[#D97706]/50 bg-[#D97706]/10 text-[#9A3412]'
                        : 'border-[#E5E0D8] bg-[#FBF9F5] text-[#44403C] hover:border-[#D6CEBE]'
                  }`}
                >
                  {a.label || a.type}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full">
              {currentStepId && steps.length > 1 && (
                <select
                  aria-label="Move image to another step"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) {
                      onMoveImageToStep(image.id, currentStepId, e.target.value);
                    }
                  }}
                  className="max-w-full min-w-0 rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2 py-0.5 text-[11px] text-[#57534E]"
                >
                  <option value="">Move to step...</option>
                  {steps
                    .filter((s) => s.id !== currentStepId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        Step {s.orderIndex + 1}: {s.topicTitle}
                      </option>
                    ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => replaceInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F3EFE6] cursor-pointer"
                title="Replace image"
              >
                <RefreshCw className="h-3 w-3" />
                Replace
              </button>
              <input
                ref={replaceInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    onReplaceImageFile(image.id, e.target.files[0]);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => onDuplicateImage(image.id, currentStepId)}
                className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F3EFE6] cursor-pointer"
                title="Duplicate image"
              >
                <CopyPlus className="h-3 w-3" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => onDeleteImageFromStep(image.id, currentStepId)}
                className="inline-flex items-center gap-1 rounded border border-[#9A3412]/30 px-2 py-0.5 text-[11px] text-[#9A3412] hover:bg-[#9A3412]/10 cursor-pointer"
                title="Delete image"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Annotation Legend */}
      {isReadOnly && image.annotations.length > 0 && (
        <ul className="space-y-1 text-xs text-[#57534E]">
          {image.annotations.map((ann, idx) => (
            <li key={ann.id} className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] text-[#9A3412]">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span>
                <strong className="text-[#1C1917]">{ann.label}</strong> — {ann.description}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
