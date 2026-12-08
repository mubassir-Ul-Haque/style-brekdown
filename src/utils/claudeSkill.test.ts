import test from 'node:test';
import assert from 'node:assert/strict';
import { exportProjectAsMarkdown, generateClaudeSkillPackage } from './claudeSkill';
import { DEFAULT_DESIGN_CATEGORIES } from '../utils/annotationMath';
import type { BreakdownProject } from '../types/breakdown';

function createMinimalProject(): BreakdownProject {
  return {
    id: 'proj-test',
    shareId: 'test-share',
    title: 'Sample Editorial Style',
    description: 'Test breakdown project.',
    isPublished: false,
    analysisStatus: 'complete',
    createdAt: '2026-12-08T00:00:00Z',
    updatedAt: '2026-12-08T00:00:00Z',
    scriptText: 'Sample script text.',
    scriptOverview: {
      mainPurpose: 'Teach visual editing.',
      mainTopics: [
        {
          id: 't1',
          title: 'Color Palette',
          summary: 'Extract accent color from footage.',
          keyConcepts: ['Accent extraction'],
          terminology: ['Tinted neutrals'],
          relationships: 'Color informs typography highlights.',
        },
      ],
      topicSequence: ['Color Palette'],
      keyTerminology: [{ term: 'Tinted Neutrals', definition: 'Black and white shifted toward accent hue.' }],
      conceptRelationships: 'Color anchors all scenes.',
    },
    images: [
      {
        id: 'img-1',
        filename: 'color-sample.png',
        mimeType: 'image/png',
        url: '/assets/aistudio/Screenshot__1__86b9fc20.png',
        orderIndex: 0,
        isCrop: false,
        detectedRegions: [],
        analysis: {
          visibleContent: 'Speaker with four color magnifying glasses.',
          mainSubject: 'Color sampling from raw footage',
          purpose: 'Demonstrate palette extraction',
          demonstrates: 'Sampling shirt, lamp, window, and background',
          importantDetails: ['#FACE7C lamp gold'],
          viewerAttention: 'Magnifier swatches',
          elementRelationships: 'Swatch hex codes connect to regions.',
          uncertainOrUnclear: '',
          isCollage: false,
        },
        annotations: [
          {
            id: 'ann-1',
            type: 'circle',
            label: 'Lamp Accent',
            description: 'Primary warm accent sampled from practical lamp',
            x: 0.35,
            y: 0.18,
            width: 0.1,
            height: 0.16,
            color: '#D97706',
            strokeWidth: 2.5,
            status: 'approved',
          },
        ],
      },
    ],
    steps: [
      {
        id: 'step-1',
        orderIndex: 0,
        topicTitle: 'Color Source Extraction',
        subtopic: 'Sampling from scene',
        mainExplanation: 'Pick accent sources directly from the raw shot.',
        imageExplanation: 'Shows four color loupes over raw footage.',
        visualBreakdown: 'Circular loupes paired with dark hex labels.',
        importantDetails: ['Sample 4 colors, pick 1 primary accent.'],
        visualRequirements: 'Show footage with sampled color callouts.',
        editingInstructions: 'Sample warm practical light (#FACE7C) as base accent.',
        relevantScriptExcerpt: 'Look at the scene and ask yourself, what colors can I see?',
        notes: '',
        imageIds: ['img-1'],
        extraExplanations: [],
        matchConfidence: 'high',
      },
    ],
    unassignedImages: [],
    designCategories: DEFAULT_DESIGN_CATEGORIES,
    designRules: [
      {
        id: 'rule-1',
        categoryId: 'cat-color-theory',
        title: 'Extract Accent Colors from Raw Footage',
        ruleType: 'general_principle',
        isMandatory: true,
        corePrinciple: 'Ground graphics in the physical color palette of the footage.',
        specificRule: 'Sample 3–4 visible scene colors and derive 1 vibrant + 1 dark variant.',
        purpose: 'Ensure motion graphics feel integrated rather than pasted on.',
        whenToApply: 'Before designing any captions or full-screen cards.',
        whatToCreate: 'A 4-swatch theme palette (Vibrant, Dark, Warm White, Warm Black).',
        whereToPosition: 'Applied across highlight words, backgrounds, and graphic cards.',
        howItShouldLook: 'Cohesive warm-tinted neutrals paired with one dominant accent.',
        howToImplement: 'Eyedropper practical lights or wardrobe, then tint white/black 5%.',
        whyItWorks: 'Creates immediate visual harmony between A-roll and motion graphics.',
        commonMistakesToAvoid: ['Using pure #000000 or #FFFFFF without tinting'],
        practicalEditingInstructions: 'Sample lamp at #FACE7C, shift to #F2E186 gold and #8E4A2B orange.',
        referenceImageId: 'img-1',
        annotationSummary: 'Circle highlights the practical lamp accent source.',
        practicalExample: 'Podcast lamp sampled for subtitle keyword highlight.',
      },
    ],
    skillConfig: {
      skillSlug: 'premium-video-editing-skill',
      skillTitle: 'Premium Talking-Head Editing Skill',
      skillDescription: 'Reusable video design knowledge base.',
      activationTriggers: ['Editing talking-head shorts or reels'],
      corePhilosophy: 'Clarity and cohesive color/type systems drive retention.',
      globalRules: [
        'Mandatory: Sample accent colors directly from raw footage.',
        'Optional: Use serif or script contrast faces for special emphasis words.',
      ],
      editingWorkflow: [
        'Extract color palette and font pair.',
        'Build hook with subject in upper half and hook text below.',
        'Add B-roll textures and full-screen scenes aligned to script beats.',
      ],
    },
  };
}

test('generateClaudeSkillPackage creates all expected files and passes validation', () => {
  const project = createMinimalProject();
  const pkg = generateClaudeSkillPackage(project);

  const filePaths = pkg.files.map((f) => f.path);
  assert.ok(filePaths.includes('SKILL.md'));
  assert.ok(filePaths.includes('references/color-and-typography.md'));
  assert.ok(filePaths.includes('references/hook-and-subtitles.md'));
  assert.ok(filePaths.includes('references/b-roll-techniques.md'));
  assert.ok(filePaths.includes('references/full-screen-animations.md'));
  assert.ok(filePaths.includes('references/visual-design-principles.md'));
  assert.ok(filePaths.includes('examples/practical-editing-examples.md'));

  for (const check of pkg.validationChecks) {
    assert.equal(check.passed, true, `Validation failed for ${check.id}: ${check.details}`);
  }
});

test('exportProjectAsMarkdown includes title, steps, and rules', () => {
  const project = createMinimalProject();
  const md = exportProjectAsMarkdown(project);
  assert.ok(md.includes('# Sample Editorial Style'));
  assert.ok(md.includes('Step 1: Color Source Extraction'));
  assert.ok(md.includes('Extract Accent Colors from Raw Footage'));
});
