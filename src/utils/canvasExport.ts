import type { AnnotationItem, CropBox, ReferenceImage } from '../types/breakdown';

export function loadImageElement(src: string, timeoutMs = 5000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Timed out loading image: ${src}`));
    }, timeoutMs);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Failed to load image: ${src}`));
    };
    img.src = src;
  });
}

export async function cropImageToDataUrl(src: string, crop: CropBox): Promise<string> {
  const img = await loadImageElement(src);
  const sx = Math.max(0, Math.round(crop.x * img.naturalWidth));
  const sy = Math.max(0, Math.round(crop.y * img.naturalHeight));
  const sw = Math.max(16, Math.round(crop.width * img.naturalWidth));
  const sh = Math.max(16, Math.round(crop.height * img.naturalHeight));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context.');
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas.toDataURL('image/png');
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size: number,
  color: string
) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - size * Math.cos(angle - Math.PI / 7),
    toY - size * Math.sin(angle - Math.PI / 7)
  );
  ctx.lineTo(
    toX - size * Math.cos(angle + Math.PI / 7),
    toY - size * Math.sin(angle + Math.PI / 7)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export async function renderAnnotatedImageBlob(
  image: ReferenceImage
): Promise<Blob> {
  const img = await loadImageElement(image.url);
  const w = img.naturalWidth || 1280;
  const h = img.naturalHeight || 720;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize canvas.');

  ctx.drawImage(img, 0, 0, w, h);

  const scaleFactor = Math.max(1, w / 900);

  for (const ann of image.annotations) {
    renderSingleAnnotationOnCanvas(ctx, ann, w, h, scaleFactor);
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export annotated PNG blob.'));
    }, 'image/png');
  });
}

function renderSingleAnnotationOnCanvas(
  ctx: CanvasRenderingContext2D,
  ann: AnnotationItem,
  w: number,
  h: number,
  scaleFactor: number
) {
  const x = ann.x * w;
  const y = ann.y * h;
  const x2 = (ann.x2 ?? ann.x + 0.12) * w;
  const y2 = (ann.y2 ?? ann.y + 0.12) * h;
  const bw = (ann.width ?? 0.12) * w;
  const bh = (ann.height ?? 0.12) * h;
  const color = ann.color || '#D97706';
  const strokeW = (ann.strokeWidth || 2.5) * scaleFactor;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = strokeW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (ann.type === 'circle') {
    ctx.beginPath();
    ctx.ellipse(x + bw / 2, y + bh / 2, Math.max(8, bw / 2), Math.max(8, bh / 2), 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (ann.type === 'rectangle' || ann.type === 'focus_indicator') {
    ctx.strokeRect(x, y, bw, bh);
  } else if (ann.type === 'dashed_outline') {
    ctx.setLineDash([8 * scaleFactor, 6 * scaleFactor]);
    ctx.strokeRect(x, y, bw, bh);
    ctx.setLineDash([]);
  } else if (ann.type === 'highlight') {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillRect(x, y, bw, bh);
    ctx.restore();
    ctx.strokeRect(x, y, bw, bh);
  } else if (ann.type === 'arrow' || ann.type === 'callout') {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    drawArrowHead(ctx, x, y, x2, y2, 12 * scaleFactor, color);
  } else if (ann.type === 'curved_arrow') {
    const cx = (x + x2) / 2;
    const cy = Math.min(y, y2) - 55 * scaleFactor;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
    drawArrowHead(ctx, cx, cy, x2, y2, 12 * scaleFactor, color);
  } else if (ann.type === 'connecting_line' || ann.type === 'underline') {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (ann.type === 'numbered_marker') {
    const r = 14 * scaleFactor;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(13 * scaleFactor)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(ann.number ?? 1), x, y);
  }

  if (ann.label) {
    const fontSize = Math.round(12 * scaleFactor);
    ctx.font = `600 ${fontSize}px sans-serif`;
    const metrics = ctx.measureText(ann.label);
    const padX = 8 * scaleFactor;
    const boxW = metrics.width + padX * 2;
    const boxH = fontSize + 10 * scaleFactor;
    const lx = Math.max(4, Math.min(w - boxW - 4, x));
    const ly = Math.max(4, y - boxH - 6 * scaleFactor);

    ctx.fillStyle = 'rgba(28, 25, 23, 0.9)';
    ctx.fillRect(lx, ly, boxW, boxH);
    ctx.fillStyle = '#FBF9F5';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(ann.label, lx + padX, ly + boxH / 2);
  }

  ctx.restore();
}

export function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 60000);
}

export function triggerUrlDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
  }, 15000);
}

export async function stageServerDownloadTicket(
  blob: Blob,
  filename: string
): Promise<string | null> {
  try {
    const res = await fetch(
      `/api/download-ticket?filename=${encodeURIComponent(filename)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': blob.type || 'application/octet-stream' },
        body: blob,
      }
    );
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.url as string) || null;
  } catch {
    return null;
  }
}
