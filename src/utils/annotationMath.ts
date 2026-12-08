import type { AnnotationItem, CropBox, DesignCategory } from '../types/breakdown';

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function normalizeCropBox(box: CropBox): CropBox {
  const x = clamp01(box.x);
  const y = clamp01(box.y);
  const width = clamp01(Math.max(0.05, Math.min(1 - x, box.width)));
  const height = clamp01(Math.max(0.05, Math.min(1 - y, box.height)));
  return { x, y, width, height };
}

export function sanitizeAnnotation(item: AnnotationItem): AnnotationItem {
  return {
    ...item,
    x: clamp01(item.x),
    y: clamp01(item.y),
    x2: item.x2 !== undefined ? clamp01(item.x2) : undefined,
    y2: item.y2 !== undefined ? clamp01(item.y2) : undefined,
    width: item.width !== undefined ? clamp01(Math.max(0.02, item.width)) : undefined,
    height: item.height !== undefined ? clamp01(Math.max(0.02, item.height)) : undefined,
    strokeWidth: Math.max(1, Math.min(8, Number.isFinite(item.strokeWidth) ? item.strokeWidth : 2.5)),
  };
}

export function moveAnnotation(item: AnnotationItem, dx: number, dy: number): AnnotationItem {
  const nextX = clamp01(item.x + dx);
  const nextY = clamp01(item.y + dy);
  const actualDx = nextX - item.x;
  const actualDy = nextY - item.y;

  const updated: AnnotationItem = {
    ...item,
    x: nextX,
    y: nextY,
  };

  if (item.x2 !== undefined) {
    updated.x2 = clamp01(item.x2 + actualDx);
  }
  if (item.y2 !== undefined) {
    updated.y2 = clamp01(item.y2 + actualDy);
  }
  if (item.width !== undefined && nextX + item.width > 1) {
    updated.x = clamp01(1 - item.width);
  }
  if (item.height !== undefined && nextY + item.height > 1) {
    updated.y = clamp01(1 - item.height);
  }
  return updated;
}

export function resizeAnnotation(
  item: AnnotationItem,
  newWidth: number,
  newHeight: number
): AnnotationItem {
  const maxW = Math.max(0.03, 1 - item.x);
  const maxH = Math.max(0.03, 1 - item.y);
  return {
    ...item,
    width: clamp01(Math.max(0.03, Math.min(maxW, newWidth))),
    height: clamp01(Math.max(0.03, Math.min(maxH, newHeight))),
  };
}

export interface HistoryStack<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistory<T>(initial: T): HistoryStack<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(stack: HistoryStack<T>, next: T, maxSize = 40): HistoryStack<T> {
  const past = [...stack.past, stack.present].slice(-maxSize);
  return { past, present: next, future: [] };
}

export function undoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.past.length === 0) return stack;
  const previous = stack.past[stack.past.length - 1];
  const past = stack.past.slice(0, -1);
  return { past, present: previous, future: [stack.present, ...stack.future] };
}

export function redoHistory<T>(stack: HistoryStack<T>): HistoryStack<T> {
  if (stack.future.length === 0) return stack;
  const next = stack.future[0];
  const future = stack.future.slice(1);
  return { past: [...stack.past, stack.present], present: next, future };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled';
}

export const DEFAULT_DESIGN_CATEGORIES: DesignCategory[] = [
  { id: 'cat-color-theory', name: 'Color Theory & Palette Selection', description: 'Extracting accent sources from raw footage, generating vibrant/dark variants, and tinting neutrals.', orderIndex: 0 },
  { id: 'cat-typography', name: 'Typography & Font Hierarchy', description: 'Pairing regular sans-serif body weights (300–400) with expressive contrast faces (600–700).', orderIndex: 1 },
  { id: 'cat-hook-design', name: 'Hook Design', description: 'Opening frame framing, subject-top/hook-bottom composition, and focal keyword highlighting.', orderIndex: 2 },
  { id: 'cat-aroll', name: 'A-roll Composition', description: 'Vertical 9:16 subject centering, nose-tracking cuts, and transitional A-roll pacing.', orderIndex: 3 },
  { id: 'cat-subtitles', name: 'Subtitle Design', description: '6–8 word phrasing, anchor word emphasis, and multi-line typographic balance.', orderIndex: 4 },
  { id: 'cat-lower-thirds', name: 'Lower Thirds', description: 'Minimal speaker introductions pairing high-contrast name badges with muted role subtitles.', orderIndex: 5 },
  { id: 'cat-broll-footage', name: 'B-roll Footage Design', description: 'Rough textures, darkened/blurred vignettes, tracked selector boxes, and leading-line camera pans.', orderIndex: 6 },
  { id: 'cat-broll-images', name: 'B-roll Image Composition', description: 'Side-by-side image layouts and subject-centered graphic overlays with text behind the subject.', orderIndex: 7 },
  { id: 'cat-arrows-callouts', name: 'Arrows, Labels & Callouts', description: 'Directional pointers, hand-drawn or geometric callouts, and tracked element indicators.', orderIndex: 8 },
  { id: 'cat-two-object', name: 'Two-object Layouts', description: 'Left/right object-to-text balance and upper-text / lower-third focal alignments.', orderIndex: 9 },
  { id: 'cat-graphs-numbers', name: 'Graphs & Numerical Visualizations', description: 'Centered line charts, lower-half gradient bar graphs, and illustrated buildup sequences.', orderIndex: 10 },
  { id: 'cat-fullscreen-anim', name: 'Full-screen Animations', description: 'Real-element collages with clean strokes, depth edge accents, and conceptual motion scenes.', orderIndex: 11 },
  { id: 'cat-3d-object', name: '3D Object Presentation', description: 'Singular centered elements with cast shadows and realistic 3D spatial environments.', orderIndex: 12 },
  { id: 'cat-motion-transition', name: 'Motion & Transition Principles', description: 'Camera pans, leading lines, shutter reveals, and sound-synced rhythmic pacing.', orderIndex: 13 },
  { id: 'cat-visual-hierarchy', name: 'Visual Hierarchy & Composition', description: 'Depth elements on frame edges, contrast control, and cognitive focus management.', orderIndex: 14 },
];
