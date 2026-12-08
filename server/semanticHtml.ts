import type { AnnotationItem, BreakdownProject, ReferenceImage } from '../src/types/breakdown';
import {
  BLUEPRINT_BOARD_URL,
  CURATED_EXTENDED_EXAMPLES,
} from '../src/data/extendedInspiration';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderAnnotationSvg(annotations: AnnotationItem[]): string {
  if (!annotations || annotations.length === 0) return '';
  const elements = annotations
    .map((ann) => {
      const x = (ann.x * 1000).toFixed(1);
      const y = (ann.y * 562).toFixed(1);
      const x2 = ((ann.x2 ?? ann.x + 0.1) * 1000).toFixed(1);
      const y2 = ((ann.y2 ?? ann.y + 0.1) * 562).toFixed(1);
      const w = ((ann.width ?? 0.12) * 1000).toFixed(1);
      const h = ((ann.height ?? 0.12) * 562).toFixed(1);
      const color = escapeHtml(ann.color || '#D97706');
      const sw = ann.strokeWidth || 2.5;
      const label = escapeHtml(ann.label || '');

      let shape = '';
      if (ann.type === 'circle') {
        const cx = ((ann.x + (ann.width ?? 0.1) / 2) * 1000).toFixed(1);
        const cy = ((ann.y + (ann.height ?? 0.1) / 2) * 562).toFixed(1);
        const rx = (((ann.width ?? 0.1) / 2) * 1000).toFixed(1);
        const ry = (((ann.height ?? 0.1) / 2) * 562).toFixed(1);
        shape = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${sw}" />`;
      } else if (ann.type === 'rectangle' || ann.type === 'focus_indicator') {
        shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${color}" stroke-width="${sw}" rx="4" />`;
      } else if (ann.type === 'dashed_outline') {
        shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-dasharray="8 6" rx="4" />`;
      } else if (ann.type === 'highlight') {
        shape = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="${sw}" rx="4" />`;
      } else if (ann.type === 'arrow' || ann.type === 'callout') {
        shape = `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${sw}" marker-end="url(#arrowhead)" />`;
      } else if (ann.type === 'curved_arrow') {
        const cx = (((ann.x + (ann.x2 ?? ann.x + 0.1)) / 2) * 1000).toFixed(1);
        const cy = (Math.min(ann.y, ann.y2 ?? ann.y) * 562 - 45).toFixed(1);
        shape = `<path d="M ${x} ${y} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${sw}" marker-end="url(#arrowhead)" />`;
      } else if (ann.type === 'connecting_line' || ann.type === 'underline') {
        shape = `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${sw}" />`;
      } else if (ann.type === 'numbered_marker') {
        shape = `<circle cx="${x}" cy="${y}" r="14" fill="${color}" /><text x="${x}" y="${Number(y) + 4}" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="700">${ann.number ?? 1}</text>`;
      }

      const tag = label
        ? `<g transform="translate(${x}, ${Math.max(22, Number(y) - 8)})"><rect x="-4" y="-14" width="${Math.max(48, label.length * 7 + 16)}" height="20" rx="3" fill="#1C1917" fill-opacity="0.88" /><text x="4" y="0" fill="#FBF9F5" font-size="11" font-family="sans-serif">${label}</text></g>`
        : '';

      return `${shape}${tag}`;
    })
    .join('');

  return `<svg viewBox="0 0 1000 562" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;" aria-hidden="true">
    <defs>
      <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto">
        <polygon points="0 0, 10 3.5, 0 7" fill="#D97706" />
      </marker>
    </defs>
    ${elements}
  </svg>`;
}

export function renderPublishedSemanticHtml(project: BreakdownProject): string {
  const imageMap = new Map<string, ReferenceImage>(project.images.map((i) => [i.id, i]));
  const sortedSteps = [...project.steps].sort((a, b) => a.orderIndex - b.orderIndex);
  const categoryMap = new Map(project.designCategories.map((c) => [c.id, c.name]));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.title,
    description: project.description,
    dateModified: project.updatedAt,
    mainEntity: sortedSteps.map((s) => ({
      '@type': 'HowToStep',
      position: s.orderIndex + 1,
      name: s.topicTitle,
      text: `${s.mainExplanation} ${s.editingInstructions}`,
    })),
  };

  const boardRulesHtml = project.designRules
    .slice(0, 6)
    .map(
      (r) => `<div style="background:#251E1A;border:1px solid ${r.isMandatory ? 'rgba(250,206,124,0.45)' : 'rgba(246,235,226,0.14)'};border-radius:10px;padding:1rem;">
        <p style="margin:0 0 0.35rem 0;font-size:0.7rem;font-weight:700;letter-spacing:0.06em;color:${r.isMandatory ? '#FACE7C' : '#A8A29E'};text-transform:uppercase;">${r.isMandatory ? 'Mandatory' : 'Optional'} · ${escapeHtml(categoryMap.get(r.categoryId) || 'Design Rule')}</p>
        <p style="margin:0 0 0.35rem 0;font-weight:700;color:#F6EBE2;font-size:0.95rem;">${escapeHtml(r.title)}</p>
        <p style="margin:0;color:#D6CEBE;font-size:0.82rem;line-height:1.45;">${escapeHtml(r.specificRule || r.whatToCreate || r.corePrinciple)}</p>
      </div>`
    )
    .join('');

  const boardThumbsHtml = project.images
    .slice(0, 6)
    .map(
      (img) => `<div style="background:#251E1A;border:1px solid rgba(246,235,226,0.15);border-radius:10px;overflow:hidden;">
        <div style="position:relative;aspect-ratio:16/9;background:#0F0C0A;">
          <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.analysis.mainSubject || img.filename)}" style="width:100%;height:100%;object-fit:contain;display:block;" />
          ${renderAnnotationSvg(img.annotations)}
        </div>
        <div style="padding:0.6rem 0.75rem;">
          <p style="margin:0;font-size:0.82rem;font-weight:700;color:#F6EBE2;">${escapeHtml(img.analysis.mainSubject || img.filename)}</p>
        </div>
      </div>`
    )
    .join('');

  const stepsHtml = sortedSteps
    .map((step) => {
      const figuresHtml = step.imageIds
        .map((imgId) => {
          const img = imageMap.get(imgId);
          if (!img) return '';
          const annList = img.annotations
            .map(
              (a) =>
                `<li><strong>${escapeHtml(a.label)}</strong> (${escapeHtml(a.type)} at x=${a.x.toFixed(2)}, y=${a.y.toFixed(2)}): ${escapeHtml(a.description)}</li>`
            )
            .join('');
          return `<figure style="margin:0 0 1.5rem 0;border:1px solid #E5E0D8;border-radius:12px;background:#FFFFFF;padding:0.75rem;">
            <div style="position:relative;width:100%;aspect-ratio:16/9;background:#1C1917;border-radius:8px;overflow:hidden;">
              <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.analysis.mainSubject || img.filename)}" style="width:100%;height:100%;object-fit:contain;display:block;" />
              ${renderAnnotationSvg(img.annotations)}
            </div>
            <figcaption style="margin-top:0.75rem;font-size:0.875rem;color:#57534E;">
              <strong>${escapeHtml(img.filename)}</strong> — ${escapeHtml(img.analysis.mainSubject)}
              ${annList ? `<ul style="margin:0.5rem 0 0 1.25rem;padding:0;">${annList}</ul>` : ''}
            </figcaption>
          </figure>`;
        })
        .join('');

      const detailsList = step.importantDetails
        .map((d) => `<li>${escapeHtml(d)}</li>`)
        .join('');

      return `<section id="step-${step.orderIndex + 1}" style="padding:2.5rem 0;border-top:1px solid #E5E0D8;">
        <p style="font-size:0.75rem;letter-spacing:0.08em;text-transform:uppercase;color:#78716C;margin:0 0 0.5rem 0;">Step ${step.orderIndex + 1} · ${escapeHtml(step.subtopic || 'Visual Breakdown')}</p>
        <h2 style="font-size:1.65rem;margin:0 0 1.5rem 0;color:#1C1917;">${escapeHtml(step.topicTitle)}</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:2rem;align-items:start;">
          <div>${figuresHtml || '<p style="color:#78716C;">No reference image assigned.</p>'}</div>
          <div>
            <dl style="margin:0;">
              <dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;color:#78716C;margin-top:0;">Main Explanation</dt>
              <dd style="margin:0.25rem 0 1.25rem 0;line-height:1.65;">${escapeHtml(step.mainExplanation)}</dd>
              <dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;color:#78716C;">Image Explanation</dt>
              <dd style="margin:0.25rem 0 1.25rem 0;line-height:1.65;">${escapeHtml(step.imageExplanation)}</dd>
              <dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;color:#78716C;">Visual Breakdown</dt>
              <dd style="margin:0.25rem 0 1.25rem 0;line-height:1.65;">${escapeHtml(step.visualBreakdown)}</dd>
              <dt style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;color:#78716C;">Editing Instructions</dt>
              <dd style="margin:0.25rem 0 1.25rem 0;line-height:1.65;">${escapeHtml(step.editingInstructions)}</dd>
            </dl>
            ${step.relevantScriptExcerpt ? `<blockquote style="margin:1rem 0;padding:0.75rem 1rem;background:#F3EFE6;border:1px solid #E5E0D8;border-radius:8px;font-style:italic;color:#44403C;">"${escapeHtml(step.relevantScriptExcerpt)}"</blockquote>` : ''}
            ${detailsList ? `<h3 style="font-size:0.875rem;margin:1rem 0 0.5rem 0;">Important Details</h3><ul style="margin:0;padding-left:1.25rem;line-height:1.6;">${detailsList}</ul>` : ''}
          </div>
        </div>
      </section>`;
    })
    .join('');

  const rulesHtml = project.designRules
    .map(
      (rule) => `<article style="padding:1.25rem;border:1px solid #E5E0D8;border-radius:12px;background:#FFFFFF;margin-bottom:1rem;">
        <p style="font-size:0.75rem;color:#78716C;margin:0 0 0.25rem 0;">${escapeHtml(categoryMap.get(rule.categoryId) || 'Design Principle')} · ${rule.isMandatory ? 'Mandatory Rule' : 'Optional Stylistic Choice'}</p>
        <h3 style="font-size:1.15rem;margin:0 0 0.75rem 0;">${escapeHtml(rule.title)}</h3>
        <p style="margin:0 0 0.5rem 0;"><strong>Core Principle:</strong> ${escapeHtml(rule.corePrinciple)}</p>
        <p style="margin:0 0 0.5rem 0;"><strong>Rule:</strong> ${escapeHtml(rule.specificRule)}</p>
        <p style="margin:0 0 0.5rem 0;"><strong>What to Create:</strong> ${escapeHtml(rule.whatToCreate)} · <strong>Where to Position:</strong> ${escapeHtml(rule.whereToPosition)}</p>
        <p style="margin:0;"><strong>Implementation:</strong> ${escapeHtml(rule.howToImplement)}</p>
      </article>`
    )
    .join('');

  const extendedExamplesHtml = CURATED_EXTENDED_EXAMPLES.map(
    (ex) => `<article style="border:1px solid #E5E0D8;border-radius:12px;background:#FFFFFF;overflow:hidden;">
      <img src="${escapeHtml(ex.imageUrl)}" alt="${escapeHtml(ex.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:#15110E;" />
      <div style="padding:1rem 1.25rem;">
        <p style="margin:0 0 0.25rem 0;font-size:0.72rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#9A3412;">${escapeHtml(ex.categoryLabel)} · ${escapeHtml(ex.sourcePlatform)}</p>
        <h3 style="margin:0 0 0.5rem 0;font-size:1.05rem;color:#1C1917;">${escapeHtml(ex.title)}</h3>
        <p style="margin:0 0 0.5rem 0;font-size:0.875rem;color:#44403C;">${escapeHtml(ex.visualBreakdown)}</p>
        <p style="margin:0;font-size:0.82rem;color:#57534E;"><strong>Takeaway:</strong> ${escapeHtml(ex.editingTakeaway)}</p>
      </div>
    </article>`
  ).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(project.title)} — Visual Breakdown Studio</title>
  <meta name="description" content="${escapeHtml(project.description)}" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body style="margin:0;background:#F5F4F0;color:#1C1917;font-family:system-ui,-apple-system,sans-serif;line-height:1.6;">
  <header style="border-bottom:1px solid #E5E0D8;background:#FFFFFF;padding:1rem 2rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:1rem;">
    <strong style="font-size:1.05rem;">Visual Breakdown Studio</strong>
    <nav aria-label="Document navigation" style="display:flex;gap:1.25rem;font-size:0.875rem;flex-wrap:wrap;">
      <a href="#visual-board" style="color:#44403C;text-decoration:none;">Visual Board & Blueprint</a>
      <a href="#overview" style="color:#44403C;text-decoration:none;">Script Overview</a>
      <a href="#breakdown" style="color:#44403C;text-decoration:none;">Step-by-Step Breakdown</a>
      <a href="#rule-library" style="color:#44403C;text-decoration:none;">Design Rules</a>
      <a href="#extended-inspiration" style="color:#44403C;text-decoration:none;">Extended Examples</a>
      <a href="/?project=${encodeURIComponent(project.id)}" style="color:#9A3412;font-weight:600;text-decoration:none;">Open in Studio</a>
    </nav>
  </header>
  <main style="max-width:1180px;margin:0 auto;padding:2.5rem 1.5rem 5rem;">
    <article>
      <p style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:#78716C;margin:0 0 0.75rem 0;">Published Visual Architecture & Research System · ${sortedSteps.length} Steps · ${project.images.length} References · ${project.designRules.length} Design Rules</p>
      <h1 style="font-size:2.25rem;line-height:1.15;margin:0 0 1rem 0;">${escapeHtml(project.title)}</h1>
      <p style="font-size:1.05rem;color:#44403C;max-width:70ch;margin:0 0 2.5rem 0;">${escapeHtml(project.description)}</p>

      <section id="visual-board" style="padding:2rem 0;border-top:1px solid #E5E0D8;">
        <h2 style="font-size:1.5rem;margin:0 0 0.5rem 0;">Visual Master Board & 4-Pillar Style Blueprint</h2>
        <p style="color:#57534E;margin:0 0 1.25rem 0;">Published visual system boards for rapid AI and editor extraction.</p>
        <div style="background:#15110E;border-radius:14px;padding:1.5rem;color:#F6EBE2;margin-bottom:1.5rem;">
          <p style="margin:0 0 0.25rem 0;font-size:0.72rem;font-weight:700;letter-spacing:0.08em;color:#FACE7C;text-transform:uppercase;">Single-Image Visual Architecture Board</p>
          <h3 style="margin:0 0 1rem 0;font-size:1.3rem;">${escapeHtml(project.title)}</h3>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:0.85rem;margin-bottom:1.25rem;">
            ${boardRulesHtml}
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:0.85rem;">
            ${boardThumbsHtml}
          </div>
        </div>
        <div style="background:#15110E;border-radius:14px;overflow:hidden;border:1px solid #E5E0D8;">
          <div style="padding:0.85rem 1.25rem;border-bottom:1px solid rgba(255,255,255,0.1);color:#F6EBE2;font-size:0.85rem;font-weight:600;">4-Pillar Style Blueprint</div>
          <img src="${BLUEPRINT_BOARD_URL}" alt="Four-pillar viral talking-head style blueprint" style="width:100%;height:auto;display:block;" />
        </div>
      </section>

      <section id="overview" style="padding:2rem 0;border-top:1px solid #E5E0D8;">
        <h2 style="font-size:1.5rem;margin:0 0 1rem 0;">Script Overview</h2>
        <p style="max-width:72ch;"><strong>Main Purpose:</strong> ${escapeHtml(project.scriptOverview.mainPurpose)}</p>
        <p style="max-width:72ch;"><strong>Concept Relationships:</strong> ${escapeHtml(project.scriptOverview.conceptRelationships)}</p>
        <h3>Topic Sequence</h3>
        <ol style="padding-left:1.25rem;">
          ${project.scriptOverview.topicSequence.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
        </ol>
      </section>

      <section id="breakdown">
        ${stepsHtml}
      </section>

      <section id="rule-library" style="padding:2.5rem 0;border-top:1px solid #E5E0D8;">
        <h2 style="font-size:1.65rem;margin:0 0 1.25rem 0;">Reusable Design Rule Library</h2>
        ${rulesHtml}
      </section>

      <section id="extended-inspiration" style="padding:2.5rem 0;border-top:1px solid #E5E0D8;">
        <h2 style="font-size:1.65rem;margin:0 0 0.5rem 0;">Extended Curated Style Examples (Separate Reference Gallery)</h2>
        <p style="color:#57534E;margin:0 0 1.25rem 0;">Supplementary cross-source examples grouped by the core editing categories without altering the original training data.</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:1.25rem;">
          ${extendedExamplesHtml}
        </div>
      </section>
    </article>
  </main>
</body>
</html>`;
}
