import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp01,
  createHistory,
  moveAnnotation,
  normalizeCropBox,
  pushHistory,
  redoHistory,
  resizeAnnotation,
  slugify,
  undoHistory,
} from './annotationMath';
import type { AnnotationItem } from '../types/breakdown';

test('clamp01 restricts numbers between 0 and 1', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.8), 1);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(Number.NaN), 0);
});

test('normalizeCropBox keeps crop within image bounds', () => {
  const box = normalizeCropBox({ x: 0.85, y: 0.9, width: 0.4, height: 0.3 });
  assert.equal(box.x, 0.85);
  assert.equal(box.y, 0.9);
  assert.ok(box.x + box.width <= 1.000001);
  assert.ok(box.y + box.height <= 1.000001);
});

test('moveAnnotation translates endpoints together and clamps within 0..1', () => {
  const arrow: AnnotationItem = {
    id: 'a1',
    type: 'arrow',
    label: 'Speaker',
    description: 'Points to speaker',
    x: 0.2,
    y: 0.2,
    x2: 0.4,
    y2: 0.3,
    color: '#9A3412',
    strokeWidth: 2,
    status: 'approved',
  };

  const moved = moveAnnotation(arrow, 0.1, -0.05);
  assert.ok(Math.abs(moved.x - 0.3) < 1e-6);
  assert.ok(Math.abs(moved.y - 0.15) < 1e-6);
  assert.ok(Math.abs((moved.x2 ?? 0) - 0.5) < 1e-6);
  assert.ok(Math.abs((moved.y2 ?? 0) - 0.25) < 1e-6);
});

test('resizeAnnotation enforces minimum and maximum bounds', () => {
  const rect: AnnotationItem = {
    id: 'r1',
    type: 'rectangle',
    label: 'Hook Zone',
    description: 'Lower half hook area',
    x: 0.7,
    y: 0.7,
    width: 0.2,
    height: 0.2,
    color: '#1E3A8A',
    strokeWidth: 2,
    status: 'manual',
  };

  const resized = resizeAnnotation(rect, 0.5, 0.01);
  assert.ok(Math.abs((resized.width ?? 0) - 0.3) < 1e-6);
  assert.ok(Math.abs((resized.height ?? 0) - 0.03) < 1e-6);
});

test('history stack supports push, undo, and redo cleanly', () => {
  let h = createHistory(['a']);
  h = pushHistory(h, ['a', 'b']);
  h = pushHistory(h, ['a', 'b', 'c']);
  assert.deepEqual(h.present, ['a', 'b', 'c']);

  h = undoHistory(h);
  assert.deepEqual(h.present, ['a', 'b']);
  h = undoHistory(h);
  assert.deepEqual(h.present, ['a']);
  h = redoHistory(h);
  assert.deepEqual(h.present, ['a', 'b']);
});

test('slugify creates clean lowercase hyphenated strings', () => {
  assert.equal(slugify('Screenshot (22) - Hook.png'), 'screenshot-22-hook-png');
});
