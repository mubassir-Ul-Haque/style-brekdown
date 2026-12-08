import type { BreakdownProject, ReferenceImage } from '../types/breakdown';
import { loadImageElement } from './canvasExport';

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return y;

  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const width = ctx.measureText(testLine).width;
    if (width > maxWidth && line) {
      lineCount += 1;
      if (lineCount >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(10, line.length - 3))}...`, x, currentY);
        return currentY + lineHeight;
      }
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }

  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Compiles the entire active breakdown project (steps, mandatory/optional rules,
 * palette/typography specs, and up to 6 key annotated thumbnails) into ONE
 * high-resolution 2400x1500 dark-editorial visual architecture board PNG so any
 * AI model can extract the system from a single image.
 */
export interface BoardRenderFilter {
  badgeLabel?: string;
  boardTitle?: string;
  boardSubtitle?: string;
  imageIds?: string[];
  ruleCategoryIds?: string[];
}

export async function renderProjectMasterBoardBlob(
  project: BreakdownProject,
  filter?: BoardRenderFilter
): Promise<Blob> {
  const W = 2400;
  const H = 1520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to initialize canvas for master board.');

  // Background & subtle vertical grid
  ctx.fillStyle = '#15110E';
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(246, 235, 226, 0.04)';
  ctx.lineWidth = 1;
  for (let gx = 80; gx < W; gx += 120) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }

  // Header strip
  ctx.fillStyle = '#FACE7C';
  ctx.font = '700 20px sans-serif';
  ctx.fillText(filter?.badgeLabel || 'SINGLE-IMAGE AI VISUAL ARCHITECTURE BOARD', 72, 68);

  ctx.fillStyle = '#F6EBE2';
  ctx.font = '700 42px sans-serif';
  ctx.fillText((filter?.boardTitle || project.title || 'Visual Breakdown System').slice(0, 62), 72, 122);

  ctx.fillStyle = '#D6CEBE';
  ctx.font = '400 22px sans-serif';
  drawWrappedText(
    ctx,
    filter?.boardSubtitle || project.scriptOverview.mainPurpose || project.description,
    72,
    162,
    1540,
    30,
    2
  );

  // Header stats badge area
  const statsBoxX = 1656;
  const statsBoxY = 54;
  drawRoundedRect(ctx, statsBoxX, statsBoxY, 672, 128, 12);
  ctx.fillStyle = '#1E1915';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 206, 124, 0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const filteredRules = filter?.ruleCategoryIds?.length
    ? project.designRules.filter((r) => filter.ruleCategoryIds!.includes(r.categoryId))
    : project.designRules;

  const filteredImages = filter?.imageIds?.length
    ? project.images.filter((i) => filter.imageIds!.includes(i.id))
    : project.images;

  const displayImages = filteredImages.length > 0 ? filteredImages : project.images;
  const displayRules = filteredRules.length > 0 ? filteredRules : project.designRules;

  const stats = [
    { label: 'STEPS', value: String(project.steps.length), offset: 28 },
    { label: 'FRAMES', value: String(displayImages.length), offset: 148 },
    { label: 'RULES', value: String(displayRules.length), offset: 274 },
    {
      label: 'SKILL SLUG',
      value: project.skillConfig.skillSlug.slice(0, 22),
      offset: 396,
    },
  ];
  stats.forEach((s, idx) => {
    const sx = statsBoxX + s.offset;
    ctx.fillStyle = '#A8A29E';
    ctx.font = '600 14px sans-serif';
    ctx.fillText(s.label, sx, statsBoxY + 42);
    ctx.fillStyle = '#FACE7C';
    ctx.font = idx === 3 ? '700 17px monospace' : '700 34px sans-serif';
    ctx.fillText(s.value, sx, statsBoxY + 88);
  });

  // Left Column: Design Rule Columns + Step Sequence
  const col1X = 72;
  const topY = 236;

  // Card A: Mandatory vs Optional Design Rules
  drawRoundedRect(ctx, col1X, topY, 1080, 610, 14);
  ctx.fillStyle = '#1C1714';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 235, 226, 0.12)';
  ctx.stroke();

  ctx.fillStyle = '#FACE7C';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('01 · DESIGN RULES & IMPLEMENTATION CONSTRAINTS', col1X + 28, topY + 42);

  const categoryById = new Map(project.designCategories.map((c) => [c.id, c.name]));
  const rulesToDraw = displayRules.slice(0, 6);
  if (rulesToDraw.length === 0) {
    ctx.fillStyle = '#A8A29E';
    ctx.font = '400 20px sans-serif';
    ctx.fillText('Add or extract design rules to populate this section.', col1X + 28, topY + 95);
  } else {
    rulesToDraw.forEach((rule, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const rx = col1X + 28 + col * 518;
      const ry = topY + 70 + row * 172;
      const categoryLabel = categoryById.get(rule.categoryId) || 'Design Rule';

      drawRoundedRect(ctx, rx, ry, 496, 152, 10);
      ctx.fillStyle = '#251E1A';
      ctx.fill();
      ctx.strokeStyle = rule.isMandatory
        ? 'rgba(250, 206, 124, 0.45)'
        : 'rgba(246, 235, 226, 0.14)';
      ctx.stroke();

      ctx.fillStyle = rule.isMandatory ? '#FACE7C' : '#A8A29E';
      ctx.font = '700 13px sans-serif';
      ctx.fillText(
        `${rule.isMandatory ? 'MANDATORY' : 'OPTIONAL'} · ${categoryLabel.toUpperCase()}`,
        rx + 18,
        ry + 28
      );

      ctx.fillStyle = '#F6EBE2';
      ctx.font = '700 19px sans-serif';
      ctx.fillText(rule.title.slice(0, 42), rx + 18, ry + 56);

      ctx.fillStyle = '#D6CEBE';
      ctx.font = '400 16px sans-serif';
      drawWrappedText(
        ctx,
        rule.specificRule || rule.whatToCreate || rule.corePrinciple,
        rx + 18,
        ry + 84,
        460,
        22,
        3
      );
    });
  }

  // Card B: Script Sequence & Step Breakdown Summary
  const cardBY = topY + 634;
  drawRoundedRect(ctx, col1X, cardBY, 1080, 584, 14);
  ctx.fillStyle = '#1C1714';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 235, 226, 0.12)';
  ctx.stroke();

  ctx.fillStyle = '#FACE7C';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('02 · STEP-BY-STEP VISUAL BREAKDOWN SEQUENCE', col1X + 28, cardBY + 42);

  const stepsToDraw = project.steps.slice(0, 7);
  if (stepsToDraw.length === 0) {
    ctx.fillStyle = '#A8A29E';
    ctx.font = '400 20px sans-serif';
    ctx.fillText('Run script analysis or add steps to populate the sequence.', col1X + 28, cardBY + 95);
  } else {
    stepsToDraw.forEach((step, idx) => {
      const sy = cardBY + 72 + idx * 71;
      drawRoundedRect(ctx, col1X + 28, sy, 1024, 60, 8);
      ctx.fillStyle = '#251E1A';
      ctx.fill();

      ctx.fillStyle = '#FACE7C';
      ctx.font = '700 18px monospace';
      ctx.fillText(String(idx + 1).padStart(2, '0'), col1X + 46, sy + 36);

      ctx.fillStyle = '#F6EBE2';
      ctx.font = '700 18px sans-serif';
      ctx.fillText(step.topicTitle.slice(0, 52), col1X + 86, sy + 27);

      ctx.fillStyle = '#A8A29E';
      ctx.font = '400 15px sans-serif';
      ctx.fillText(
        (step.editingInstructions || step.mainExplanation).slice(0, 95),
        col1X + 86,
        sy + 48
      );
    });
  }

  // Right Column: Visual Reference Grid (up to 6 key frames with annotation badges)
  const col2X = 1184;
  drawRoundedRect(ctx, col2X, topY, 1144, 1218, 14);
  ctx.fillStyle = '#1C1714';
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 235, 226, 0.12)';
  ctx.stroke();

  ctx.fillStyle = '#FACE7C';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('03 · KEY ANNOTATED VISUAL EXAMPLES & SPATIAL REFERENCES', col2X + 28, topY + 42);

  const prioritizedImages: ReferenceImage[] = [
    ...displayImages.filter((i) => i.annotations.length > 0),
    ...displayImages.filter((i) => i.annotations.length === 0),
  ].slice(0, 6);

  if (prioritizedImages.length === 0) {
    ctx.fillStyle = '#A8A29E';
    ctx.font = '400 22px sans-serif';
    ctx.fillText('Upload reference screenshots to display visual examples here.', col2X + 28, topY + 110);
  } else {
    const loadedImgs = await Promise.all(
      prioritizedImages.map(async (ref) => {
        try {
          const el = await loadImageElement(ref.url, 4000);
          return { ref, el };
        } catch {
          return { ref, el: null };
        }
      })
    );

    loadedImgs.forEach(({ ref, el }, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cardX = col2X + 28 + col * 548;
      const cardY = topY + 72 + row * 376;
      const cardW = 528;
      const cardH = 356;

      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 10);
      ctx.fillStyle = '#251E1A';
      ctx.fill();
      ctx.strokeStyle = 'rgba(246, 235, 226, 0.15)';
      ctx.stroke();

      const imgAreaX = cardX + 12;
      const imgAreaY = cardY + 12;
      const imgAreaW = cardW - 24;
      const imgAreaH = 264;

      ctx.save();
      drawRoundedRect(ctx, imgAreaX, imgAreaY, imgAreaW, imgAreaH, 8);
      ctx.clip();
      ctx.fillStyle = '#0F0C0A';
      ctx.fillRect(imgAreaX, imgAreaY, imgAreaW, imgAreaH);

      if (el) {
        const scale = Math.min(imgAreaW / el.naturalWidth, imgAreaH / el.naturalHeight);
        const dw = el.naturalWidth * scale;
        const dh = el.naturalHeight * scale;
        const dx = imgAreaX + (imgAreaW - dw) / 2;
        const dy = imgAreaY + (imgAreaH - dh) / 2;
        ctx.drawImage(el, dx, dy, dw, dh);

        for (const ann of ref.annotations.slice(0, 4)) {
          const ax = dx + ann.x * dw;
          const ay = dy + ann.y * dh;
          const aw = (ann.width ?? 0.14) * dw;
          const ah = (ann.height ?? 0.14) * dh;
          ctx.strokeStyle = ann.color || '#FACE7C';
          ctx.lineWidth = 2.5;
          if (ann.type === 'circle') {
            ctx.beginPath();
            ctx.ellipse(ax + aw / 2, ay + ah / 2, Math.max(6, aw / 2), Math.max(6, ah / 2), 0, 0, Math.PI * 2);
            ctx.stroke();
          } else if (ann.type === 'arrow' || ann.type === 'curved_arrow' || ann.type === 'callout') {
            const ax2 = dx + (ann.x2 ?? ann.x + 0.14) * dw;
            const ay2 = dy + (ann.y2 ?? ann.y + 0.14) * dh;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(ax2, ay2);
            ctx.stroke();
          } else {
            ctx.strokeRect(ax, ay, aw, ah);
          }
        }
      }
      ctx.restore();

      ctx.fillStyle = '#F6EBE2';
      ctx.font = '700 17px sans-serif';
      ctx.fillText((ref.analysis.mainSubject || ref.filename).slice(0, 42), cardX + 16, cardY + 304);

      ctx.fillStyle = '#A8A29E';
      ctx.font = '400 14px sans-serif';
      const annLabels = ref.annotations.map((a) => a.label).filter(Boolean).join(' · ');
      ctx.fillText(
        (annLabels || ref.analysis.viewerAttention || ref.analysis.purpose).slice(0, 60),
        cardX + 16,
        cardY + 332
      );
    });
  }

  // Footer
  ctx.fillStyle = '#78716C';
  ctx.font = '500 16px sans-serif';
  ctx.fillText(
    `Visual Breakdown Studio · ${project.skillConfig.skillSlug} · Generated for single-image AI extraction`,
    72,
    1486
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate Master Visual Board PNG.'));
    }, 'image/png');
  });
}
