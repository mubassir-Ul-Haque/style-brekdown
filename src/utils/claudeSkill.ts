import type {
  BreakdownProject,
  DesignCategory,
  DesignRule,
  GeneratedClaudeSkillPackage,
  ReferenceImage,
  SkillFileEntry,
  SkillValidationCheck,
} from '../types/breakdown';
import { slugify } from './annotationMath';

const REFERENCE_GROUPS: Array<{
  filename: string;
  title: string;
  subtitle: string;
  categoryIds: string[];
}> = [
  {
    filename: 'references/color-and-typography.md',
    title: 'Color Theory & Typography System',
    subtitle: 'Accent extraction from raw footage, tinted neutrals, and paired weight hierarchy.',
    categoryIds: ['cat-color-theory', 'cat-typography'],
  },
  {
    filename: 'references/hook-and-subtitles.md',
    title: 'Hook Design, A-Roll, Subtitles & Lower Thirds',
    subtitle: 'Upper/lower frame allocation, 6–8 word phrasing, and speaker introduction callouts.',
    categoryIds: ['cat-hook-design', 'cat-aroll', 'cat-subtitles', 'cat-lower-thirds'],
  },
  {
    filename: 'references/b-roll-techniques.md',
    title: 'B-Roll Footage & Image Composition',
    subtitle: 'Textures, edge vignettes, tracked selector boxes, leading lines, and subject-layered graphics.',
    categoryIds: ['cat-broll-footage', 'cat-broll-images', 'cat-arrows-callouts'],
  },
  {
    filename: 'references/full-screen-animations.md',
    title: 'Full-Screen Animations & Data Scenes',
    subtitle: 'Two-object alignments, graphs and numbers, real elements, and centered 3D object scenes.',
    categoryIds: ['cat-two-object', 'cat-graphs-numbers', 'cat-fullscreen-anim', 'cat-3d-object'],
  },
  {
    filename: 'references/visual-design-principles.md',
    title: 'Motion, Transitions & Visual Hierarchy',
    subtitle: 'Camera pans, depth cues, pacing logic, and cognitive attention control.',
    categoryIds: ['cat-motion-transition', 'cat-visual-hierarchy'],
  },
];

function getAssetFilenames(
  images: ReferenceImage[]
): Array<{ imageId: string; originalPath: string; annotatedPath: string; sourceUrl: string }> {
  const usedNames = new Set<string>();
  return images.map((img, idx) => {
    const rawBase = img.filename.replace(/\.[^.]+$/, '');
    let base = slugify(rawBase) || `reference-${idx + 1}`;
    if (usedNames.has(base)) {
      base = `${base}-${idx + 1}`;
    }
    usedNames.add(base);
    const extMatch = img.filename.match(/\.([a-zA-Z0-9]+)$/);
    const origExt = extMatch ? extMatch[1].toLowerCase() : 'png';
    return {
      imageId: img.id,
      originalPath: `assets/original-references/${base}.${origExt}`,
      annotatedPath: `assets/annotated-examples/${base}-annotated.png`,
      sourceUrl: img.url,
    };
  });
}

function formatRuleType(ruleType: DesignRule['ruleType']): string {
  switch (ruleType) {
    case 'general_principle':
      return 'General Design Principle';
    case 'specific_technique':
      return 'Specific Editing Technique';
    case 'stylistic_variation':
      return 'Optional Stylistic Variation';
    case 'context_dependent':
      return 'Context-Dependent Recommendation';
  }
}

function renderRuleMarkdown(
  rule: DesignRule,
  assetById: Map<string, { originalPath: string; annotatedPath: string }>,
  imagesById: Map<string, ReferenceImage>
): string {
  const lines: string[] = [];
  lines.push(`### ${rule.title}`);
  lines.push('');
  lines.push(
    `- **Classification**: ${formatRuleType(rule.ruleType)} | **Requirement**: ${
      rule.isMandatory ? 'MANDATORY RULE' : 'OPTIONAL STYLISTIC CHOICE'
    }`
  );
  lines.push(`- **Core Principle**: ${rule.corePrinciple}`);
  lines.push(`- **Specific Rule**: ${rule.specificRule}`);
  lines.push(`- **Purpose**: ${rule.purpose}`);
  lines.push(`- **When to Apply**: ${rule.whenToApply}`);
  lines.push(`- **What to Create**: ${rule.whatToCreate}`);
  lines.push(`- **Where to Position**: ${rule.whereToPosition}`);
  lines.push(`- **How It Should Look**: ${rule.howItShouldLook}`);
  lines.push(`- **How to Implement**: ${rule.howToImplement}`);
  lines.push(`- **Why It Works**: ${rule.whyItWorks}`);

  if (rule.commonMistakesToAvoid.length > 0) {
    lines.push('- **Common Mistakes to Avoid**:');
    for (const mistake of rule.commonMistakesToAvoid) {
      lines.push(`  - ${mistake}`);
    }
  }

  lines.push(`- **Practical Editing Instructions**: ${rule.practicalEditingInstructions}`);

  if (rule.referenceImageId && assetById.has(rule.referenceImageId)) {
    const asset = assetById.get(rule.referenceImageId)!;
    const img = imagesById.get(rule.referenceImageId);
    lines.push('');
    lines.push(`**Visual Reference (${img?.filename ?? rule.referenceImageId})**:`);
    lines.push(`- Original asset: [../${asset.originalPath}](../${asset.originalPath})`);
    lines.push(`- Annotated example: [../${asset.annotatedPath}](../${asset.annotatedPath})`);
    if (rule.annotationSummary) {
      lines.push(`- What the annotations identify: ${rule.annotationSummary}`);
    }
    if (rule.practicalExample) {
      lines.push(`- Practical implementation example: ${rule.practicalExample}`);
    }
  }

  lines.push('');
  return lines.join('\n');
}

function buildReferenceDocument(
  group: (typeof REFERENCE_GROUPS)[number],
  categories: DesignCategory[],
  rules: DesignRule[],
  assetById: Map<string, { originalPath: string; annotatedPath: string }>,
  imagesById: Map<string, ReferenceImage>
): string {
  const matchedCategoryIds = new Set(group.categoryIds);
  const groupCategories = categories.filter((c) => matchedCategoryIds.has(c.id));
  const groupRules = rules.filter((r) => matchedCategoryIds.has(r.categoryId));

  // If user added custom categories not in the 5 default buckets, include them in visual-design-principles.md
  if (group.filename === 'references/visual-design-principles.md') {
    const allGroupedIds = new Set(REFERENCE_GROUPS.flatMap((g) => g.categoryIds));
    const customCategories = categories.filter((c) => !allGroupedIds.has(c.id));
    for (const customCat of customCategories) {
      groupCategories.push(customCat);
    }
    const customRules = rules.filter((r) => !allGroupedIds.has(r.categoryId));
    for (const cr of customRules) {
      groupRules.push(cr);
    }
  }

  const lines: string[] = [
    `# ${group.title}`,
    '',
    group.subtitle,
    '',
    '---',
    '',
  ];

  for (const cat of groupCategories) {
    lines.push(`## ${cat.name}`);
    lines.push('');
    if (cat.description) {
      lines.push(cat.description);
      lines.push('');
    }
    const catRules = groupRules.filter((r) => r.categoryId === cat.id);
    if (catRules.length === 0) {
      lines.push('_No custom rules documented in this category yet. Add rules in the Design Rule Library._');
      lines.push('');
    } else {
      for (const rule of catRules) {
        lines.push(renderRuleMarkdown(rule, assetById, imagesById));
      }
    }
  }

  return lines.join('\n');
}

function buildExamplesDocument(
  project: BreakdownProject,
  assetById: Map<string, { originalPath: string; annotatedPath: string }>,
  imagesById: Map<string, ReferenceImage>
): string {
  const lines: string[] = [
    '# Practical Editing Examples',
    '',
    `Step-by-step annotated visual examples extracted from **${project.title}**.`,
    '',
    '---',
    '',
  ];

  const sortedSteps = [...project.steps].sort((a, b) => a.orderIndex - b.orderIndex);
  for (const step of sortedSteps) {
    lines.push(`## Step ${step.orderIndex + 1}: ${step.topicTitle}`);
    if (step.subtopic) {
      lines.push(`_${step.subtopic}_`);
    }
    lines.push('');
    lines.push(`- **Speaker Intent**: ${step.mainExplanation}`);
    lines.push(`- **Visual Demonstration**: ${step.imageExplanation}`);
    lines.push(`- **Visual Breakdown**: ${step.visualBreakdown}`);
    lines.push(`- **Editing Instructions**: ${step.editingInstructions}`);
    if (step.relevantScriptExcerpt) {
      lines.push(`- **Script Excerpt**: "${step.relevantScriptExcerpt}"`);
    }
    lines.push('');

    for (const imgId of step.imageIds) {
      const img = imagesById.get(imgId);
      const asset = assetById.get(imgId);
      if (!img || !asset) continue;
      lines.push(`### Reference Visual: ${img.filename}`);
      lines.push(`- Original image: [../${asset.originalPath}](../${asset.originalPath})`);
      lines.push(`- Annotated image: [../${asset.annotatedPath}](../${asset.annotatedPath})`);
      lines.push(`- Main subject: ${img.analysis.mainSubject}`);
      if (img.annotations.length > 0) {
        lines.push('- **Annotations**:');
        for (const ann of img.annotations) {
          lines.push(
            `  - \`${ann.type}\` at (${ann.x.toFixed(2)}, ${ann.y.toFixed(2)}): **${ann.label}** — ${ann.description}`
          );
        }
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

function buildSkillMd(project: BreakdownProject): string {
  const { skillConfig } = project;
  const triggers =
    skillConfig.activationTriggers.length > 0
      ? skillConfig.activationTriggers
      : ['Editing talking-head videos', 'Designing short-form visual hooks and B-roll scenes'];

  const lines: string[] = [
    '---',
    `name: "${skillConfig.skillSlug || 'premium-video-editing-skill'}"`,
    `description: >`,
    `  ${skillConfig.skillDescription.replace(/\n+/g, ' ').trim()}`,
    '---',
    '',
    `# ${skillConfig.skillTitle || project.title}`,
    '',
    '## When to Activate This Skill',
    '',
    'Activate this skill whenever the user asks to:',
    ...triggers.map((t) => `- ${t}`),
    '',
    '## Core Design Philosophy',
    '',
    skillConfig.corePhilosophy,
    '',
    '## Important Global Rules (Mandatory vs. Optional)',
    '',
    ...skillConfig.globalRules.map((rule, i) => `${i + 1}. ${rule}`),
    '',
    '## Step-by-Step Editing Workflow',
    '',
    ...skillConfig.editingWorkflow.map((step, i) => `${i + 1}. ${step}`),
    '',
    '## Supporting Reference Documents',
    '',
    'Read the appropriate reference file before designing or generating scenes:',
    '',
    '- [Color Theory & Typography System](references/color-and-typography.md) — Accent extraction, tinted black/white neutrals, font pairing, and weight contrast.',
    '- [Hook Design, A-Roll, Subtitles & Lower Thirds](references/hook-and-subtitles.md) — Opening composition, 6–8 word subtitle pacing, and speaker introductions.',
    '- [B-Roll Footage & Image Composition](references/b-roll-techniques.md) — Rough textures, edge blur vignettes, tracked selector boxes, leading lines, and subject-layered text.',
    '- [Full-Screen Animations & Data Scenes](references/full-screen-animations.md) — Two-object alignments, graphs and numbers, real-element collages, and 3D centered showcases.',
    '- [Motion, Transitions & Visual Hierarchy](references/visual-design-principles.md) — Camera pans, depth cues, shadow grounding, and attention control.',
    '',
    '## Practical Visual Examples & Assets',
    '',
    '- [Practical Editing Examples](examples/practical-editing-examples.md) — Step-by-step annotated breakdowns mapped directly to transcript sections.',
    '- `assets/original-references/` — Unmodified source frames and extracted crop regions.',
    '- `assets/annotated-examples/` — Visual frames overlaid with directional arrows, selector boxes, and callout labels.',
    '',
    '### Instructions for Using Visual Examples',
    '1. Identify the script segment type (Hook, Transitional A-Roll, B-Roll Explanation, Data/Number, or Concept Showcase).',
    '2. Open the matching reference document above and inspect the linked annotated PNG in `assets/annotated-examples/` to verify spatial coordinates, typography contrast, and edge depth elements.',
    '3. Apply all **MANDATORY** rules verbatim, and select **OPTIONAL** stylistic variations only when the script mood and subject framing support them.',
    '',
  ];

  return lines.join('\n');
}

function extractMarkdownLinks(markdown: string): string[] {
  const matches: string[] = [];
  const regex = /\[[^\]]+\]\(([^)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    const target = match[1].trim();
    if (!target.startsWith('http://') && !target.startsWith('https://') && !target.startsWith('#')) {
      matches.push(target);
    }
  }
  return matches;
}

function resolveRelativePath(fromFile: string, relativeTarget: string): string {
  const fromDirParts = fromFile.split('/').slice(0, -1);
  const targetParts = relativeTarget.split('/');
  const resolved = [...fromDirParts];
  for (const part of targetParts) {
    if (part === '.' || part === '') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/');
}

export function generateClaudeSkillPackage(project: BreakdownProject): GeneratedClaudeSkillPackage {
  const rootFolder = slugify(project.skillConfig.skillSlug || 'premium-video-editing-skill');
  const assetMappings = getAssetFilenames(project.images);
  const assetById = new Map(
    assetMappings.map((a) => [a.imageId, { originalPath: a.originalPath, annotatedPath: a.annotatedPath }])
  );
  const imagesById = new Map(project.images.map((img) => [img.id, img]));

  const files: SkillFileEntry[] = [];

  const skillMdContent = buildSkillMd(project);
  files.push({ path: 'SKILL.md', content: skillMdContent, kind: 'markdown' });

  for (const group of REFERENCE_GROUPS) {
    const md = buildReferenceDocument(
      group,
      project.designCategories,
      project.designRules,
      assetById,
      imagesById
    );
    files.push({ path: group.filename, content: md, kind: 'markdown' });
  }

  const examplesMd = buildExamplesDocument(project, assetById, imagesById);
  files.push({
    path: 'examples/practical-editing-examples.md',
    content: examplesMd,
    kind: 'markdown',
  });

  // Validation checks
  const allFilePaths = new Set<string>([
    ...files.map((f) => f.path),
    ...assetMappings.map((a) => a.originalPath),
    ...assetMappings.map((a) => a.annotatedPath),
  ]);

  const brokenLinks: string[] = [];
  for (const file of files) {
    const links = extractMarkdownLinks(file.content);
    for (const link of links) {
      const resolved = resolveRelativePath(file.path, link);
      if (!allFilePaths.has(resolved)) {
        brokenLinks.push(`${file.path} -> ${link} (resolved: ${resolved})`);
      }
    }
  }

  const rulesWithMissingAssets = project.designRules.filter(
    (r) => r.referenceImageId && !assetById.has(r.referenceImageId)
  );
  const hasFrontmatter =
    skillMdContent.startsWith('---\n') &&
    skillMdContent.includes('name:') &&
    skillMdContent.includes('description:');

  const hasMandatoryDistinction =
    project.designRules.length > 0 &&
    project.designRules.every((r) => typeof r.isMandatory === 'boolean');

  const actionableRuleCount = project.designRules.filter(
    (r) =>
      r.whatToCreate.trim().length > 10 &&
      r.whereToPosition.trim().length > 5 &&
      r.howItShouldLook.trim().length > 10
  ).length;

  const validationChecks: SkillValidationCheck[] = [
    {
      id: 'val-frontmatter',
      label: 'Claude Skill YAML Frontmatter',
      passed: hasFrontmatter,
      details: hasFrontmatter
        ? 'SKILL.md contains valid name and description YAML frontmatter.'
        : 'SKILL.md is missing required YAML frontmatter.',
    },
    {
      id: 'val-links',
      label: 'Reference Links Integrity',
      passed: brokenLinks.length === 0,
      details:
        brokenLinks.length === 0
          ? `All ${files.length} Markdown documents and relative links resolve cleanly.`
          : `Broken links detected: ${brokenLinks.join('; ')}`,
    },
    {
      id: 'val-assets',
      label: 'Visual Assets Availability',
      passed: rulesWithMissingAssets.length === 0 && assetMappings.length > 0,
      details:
        rulesWithMissingAssets.length === 0 && assetMappings.length > 0
          ? `${assetMappings.length} original & ${assetMappings.length} annotated assets verified.`
          : assetMappings.length === 0
            ? 'No reference images attached yet.'
            : `${rulesWithMissingAssets.length} rule(s) reference missing image IDs.`,
    },
    {
      id: 'val-actionable',
      label: 'Actionable Rule Completeness',
      passed: project.designRules.length > 0 && actionableRuleCount === project.designRules.length,
      details:
        project.designRules.length === 0
          ? 'No design rules extracted yet.'
          : `${actionableRuleCount}/${project.designRules.length} rules specify exact creation, positioning, and visual criteria.`,
    },
    {
      id: 'val-standalone',
      label: 'Mandatory vs. Optional & Standalone Clarity',
      passed:
        project.skillConfig.globalRules.length >= 2 &&
        project.skillConfig.editingWorkflow.length >= 3 &&
        hasMandatoryDistinction,
      details:
        'Global rules, workflow steps, and mandatory/optional boundaries are explicitly documented for standalone Claude execution.',
    },
  ];

  return {
    rootFolder,
    files,
    validationChecks,
    assetMappings,
  };
}

export function exportProjectAsMarkdown(project: BreakdownProject): string {
  const lines: string[] = [
    `# ${project.title}`,
    '',
    project.description,
    '',
    `Status: ${project.isPublished ? 'Published' : 'Draft'} · Steps: ${project.steps.length} · Images: ${project.images.length} · Rules: ${project.designRules.length}`,
    '',
    '---',
    '',
    '## 1. Script Overview',
    '',
    `**Main Purpose**: ${project.scriptOverview.mainPurpose}`,
    '',
  ];

  if (project.scriptOverview.mainTopics.length > 0) {
    lines.push('### Main Topics & Sequence');
    for (const topic of project.scriptOverview.mainTopics) {
      lines.push(`- **${topic.title}**: ${topic.summary}`);
      if (topic.keyConcepts.length > 0) {
        lines.push(`  - Key concepts: ${topic.keyConcepts.join(', ')}`);
      }
    }
    lines.push('');
  }

  if (project.scriptOverview.keyTerminology.length > 0) {
    lines.push('### Key Terminology');
    for (const item of project.scriptOverview.keyTerminology) {
      lines.push(`- **${item.term}**: ${item.definition}`);
    }
    lines.push('');
  }

  lines.push('---', '', '## 2. Step-by-Step Breakdown', '');

  const imageMap = new Map(project.images.map((i) => [i.id, i]));
  const sortedSteps = [...project.steps].sort((a, b) => a.orderIndex - b.orderIndex);

  for (const step of sortedSteps) {
    lines.push(`### Step ${step.orderIndex + 1}: ${step.topicTitle}`);
    if (step.subtopic) lines.push(`*${step.subtopic}*`);
    lines.push('');
    lines.push(`**Main Explanation**: ${step.mainExplanation}`);
    lines.push('');
    lines.push(`**Image Explanation**: ${step.imageExplanation}`);
    lines.push('');
    lines.push(`**Visual Breakdown**: ${step.visualBreakdown}`);
    lines.push('');
    lines.push(`**Editing Instructions**: ${step.editingInstructions}`);
    lines.push('');
    if (step.relevantScriptExcerpt) {
      lines.push(`> "${step.relevantScriptExcerpt}"`);
      lines.push('');
    }
    if (step.importantDetails.length > 0) {
      lines.push('**Important Details**:');
      for (const detail of step.importantDetails) {
        lines.push(`- ${detail}`);
      }
      lines.push('');
    }
    for (const imgId of step.imageIds) {
      const img = imageMap.get(imgId);
      if (!img) continue;
      lines.push(`#### Reference Image: ${img.filename}`);
      lines.push(`- URL: ${img.url}`);
      lines.push(`- Subject: ${img.analysis.mainSubject}`);
      if (img.annotations.length > 0) {
        lines.push('- Annotations:');
        for (const a of img.annotations) {
          lines.push(
            `  - [${a.type}] "${a.label}" at (${a.x.toFixed(2)}, ${a.y.toFixed(2)}) — ${a.description}`
          );
        }
      }
      lines.push('');
    }
  }

  lines.push('---', '', '## 3. Design Rule Library', '');
  for (const cat of project.designCategories) {
    const rules = project.designRules.filter((r) => r.categoryId === cat.id);
    if (rules.length === 0) continue;
    lines.push(`### ${cat.name}`);
    for (const r of rules) {
      lines.push(`- **${r.title}** (${r.isMandatory ? 'Mandatory' : 'Optional'} · ${formatRuleType(r.ruleType)})`);
      lines.push(`  - Principle: ${r.corePrinciple}`);
      lines.push(`  - Rule: ${r.specificRule}`);
      lines.push(`  - Implementation: ${r.howToImplement}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}
