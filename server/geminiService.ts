import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  AnnotationItem,
  BreakdownStep,
  DesignCategory,
  DesignRule,
  ReferenceImage,
  ScriptOverview,
  SkillConfig,
} from '../src/types/breakdown';
import { sanitizeAnnotation } from '../src/utils/annotationMath';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function loadImageAsBase64(imageUrl: string, fallbackMime: string): { mimeType: string; data: string } {
  if (imageUrl.startsWith('data:')) {
    const match = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1], data: match[2] };
    }
  }

  let diskPath = '';
  if (imageUrl.startsWith('/uploads/')) {
    diskPath = path.resolve(process.cwd(), 'data', imageUrl.slice(1));
  } else if (imageUrl.startsWith('/assets/')) {
    diskPath = path.resolve(process.cwd(), 'public', imageUrl.slice(1));
  } else if (imageUrl.startsWith('/')) {
    diskPath = path.resolve(process.cwd(), 'public', imageUrl.slice(1));
  }

  if (!diskPath || !fs.existsSync(diskPath)) {
    throw new Error(`Reference image file not found on disk: ${imageUrl}`);
  }

  const buffer = fs.readFileSync(diskPath);
  const ext = path.extname(diskPath).toLowerCase();
  const mimeType =
    ext === '.jpg' || ext === '.jpeg'
      ? 'image/jpeg'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.png'
          ? 'image/png'
          : fallbackMime || 'image/png';

  return { mimeType, data: buffer.toString('base64') };
}

export interface AnalyzedScriptResult {
  scriptOverview: ScriptOverview;
  sections: Array<{
    topicTitle: string;
    subtopic: string;
    mainExplanation: string;
    importantDetails: string[];
    visualRequirements: string;
    relevantScriptExcerpt: string;
  }>;
}

export async function analyzeScriptWithGemini(scriptText: string): Promise<AnalyzedScriptResult> {
  const ai = getAiClient();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analyze the following video script or tutorial transcript thoroughly.
Preserve the original meaning, terminology, and sequence without omitting important details.

Break the script into:
1. An overall Script Overview (mainPurpose, mainTopics, topicSequence, keyTerminology, conceptRelationships).
2. Ordered sequential breakdown sections covering every distinct topic/step in the script.

For every section, provide:
- topicTitle: Clear editorial title
- subtopic: Short subtitle describing focus
- mainExplanation: What the speaker is actually explaining
- importantDetails: Specific supporting points and details
- visualRequirements: What should be shown visually to explain this section
- relevantScriptExcerpt: The exact verbatim excerpt from the supplied script

SCRIPT:
${scriptText}`,
    config: {
      systemInstruction:
        'You are a senior visual research editor and video design analyst. Return accurate structured JSON preserving the exact meaning and order of the supplied script.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          scriptOverview: {
            type: Type.OBJECT,
            properties: {
              mainPurpose: { type: Type.STRING },
              topicSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
              conceptRelationships: { type: Type.STRING },
              keyTerminology: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                },
              },
              mainTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    keyConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    terminology: { type: Type.ARRAY, items: { type: Type.STRING } },
                    relationships: { type: Type.STRING },
                  },
                },
              },
            },
          },
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                topicTitle: { type: Type.STRING },
                subtopic: { type: Type.STRING },
                mainExplanation: { type: Type.STRING },
                importantDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
                visualRequirements: { type: Type.STRING },
                relevantScriptExcerpt: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as AnalyzedScriptResult;
  return {
    scriptOverview: {
      mainPurpose: parsed.scriptOverview?.mainPurpose ?? '',
      mainTopics: parsed.scriptOverview?.mainTopics ?? [],
      topicSequence: parsed.scriptOverview?.topicSequence ?? [],
      keyTerminology: parsed.scriptOverview?.keyTerminology ?? [],
      conceptRelationships: parsed.scriptOverview?.conceptRelationships ?? '',
    },
    sections: parsed.sections ?? [],
  };
}

export interface AnalyzedImageOutcome {
  imageId: string;
  isCollage: boolean;
  detectedRegions: ReferenceImage['detectedRegions'];
  analysis: ReferenceImage['analysis'];
  annotations: AnnotationItem[];
  matchedStepIndex: number | null; // null => unassigned
  matchConfidence: 'high' | 'medium' | 'uncertain';
  matchReason: string;
  imageExplanation: string;
  visualBreakdown: string;
  editingInstructions: string;
}

export async function analyzeSingleImageWithGemini(
  image: ReferenceImage,
  steps: Array<{
    index: number;
    topicTitle: string;
    mainExplanation: string;
    relevantScriptExcerpt: string;
  }>
): Promise<AnalyzedImageOutcome> {
  const ai = getAiClient();
  const { mimeType, data } = loadImageAsBase64(image.url, image.mimeType);

  const stepsContext = steps
    .map(
      (s) =>
        `[${s.index}] ${s.topicTitle}\nExplanation: ${s.mainExplanation}\nExcerpt: ${s.relevantScriptExcerpt}`
    )
    .join('\n\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data,
          },
        },
        {
          text: `Analyze this single reference image independently and match it to the most relevant script step below (if a confident match exists).

CRITICAL RULES:
1. Do NOT fabricate visual details that are not clearly visible in the image.
2. Check if this image is a collage/composite containing 2-4 separate panels, phone frames, or independent visual examples inside one screenshot. If yes, set isCollage=true and list each region with normalized bounding coordinates (0..1) in detectedRegions.
3. Generate 1 to 4 accurate, minimal visual annotations using normalized coordinates (0..1).
   Supported annotation types:
   arrow, curved_arrow, circle, rectangle, highlight, numbered_marker, text_label, callout, connecting_line, underline, dashed_outline, focus_indicator.
   Keep labels short (2-5 words). Use colors '#9A3412', '#1E3A8A', '#D97706', or '#FFFFFF'.
   If you are uncertain about an annotation target, set status='uncertain' and explain why in uncertainReason.
4. Match to one of the script steps by returning matchedStepIndex (integer 0..${Math.max(0, steps.length - 1)}). If you are NOT confident which step it belongs to, return matchedStepIndex = -1 and explain why in matchReason so it goes to Unassigned Images instead of forcing a wrong match.

SCRIPT STEPS:
${stepsContext || 'No script steps provided yet.'}`,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are a precise visual design analyst. Inspect only what is visible in the attached image and output accurate normalized 0..1 coordinates.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isCollage: { type: Type.BOOLEAN },
          detectedRegions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                description: { type: Type.STRING },
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER },
                width: { type: Type.NUMBER },
                height: { type: Type.NUMBER },
              },
            },
          },
          analysis: {
            type: Type.OBJECT,
            properties: {
              visibleContent: { type: Type.STRING },
              mainSubject: { type: Type.STRING },
              purpose: { type: Type.STRING },
              demonstrates: { type: Type.STRING },
              importantDetails: { type: Type.ARRAY, items: { type: Type.STRING } },
              viewerAttention: { type: Type.STRING },
              elementRelationships: { type: Type.STRING },
              uncertainOrUnclear: { type: Type.STRING },
            },
          },
          annotations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING },
                label: { type: Type.STRING },
                description: { type: Type.STRING },
                x: { type: Type.NUMBER },
                y: { type: Type.NUMBER },
                x2: { type: Type.NUMBER },
                y2: { type: Type.NUMBER },
                width: { type: Type.NUMBER },
                height: { type: Type.NUMBER },
                number: { type: Type.INTEGER },
                color: { type: Type.STRING },
                strokeWidth: { type: Type.NUMBER },
                status: { type: Type.STRING },
                uncertainReason: { type: Type.STRING },
              },
            },
          },
          matchedStepIndex: { type: Type.INTEGER },
          matchConfidence: { type: Type.STRING },
          matchReason: { type: Type.STRING },
          imageExplanation: { type: Type.STRING },
          visualBreakdown: { type: Type.STRING },
          editingInstructions: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());

  const validTypes = new Set([
    'arrow',
    'curved_arrow',
    'circle',
    'rectangle',
    'highlight',
    'numbered_marker',
    'text_label',
    'callout',
    'connecting_line',
    'underline',
    'dashed_outline',
    'focus_indicator',
  ]);

  const rawAnnotations: AnnotationItem[] = (parsed.annotations ?? []).map(
    (ann: Partial<AnnotationItem>, idx: number) =>
      sanitizeAnnotation({
        id: `ann-${image.id}-${Date.now()}-${idx}`,
        type: validTypes.has(String(ann.type)) ? (ann.type as AnnotationItem['type']) : 'callout',
        label: ann.label || 'Focus element',
        description: ann.description || '',
        x: Number(ann.x ?? 0.5),
        y: Number(ann.y ?? 0.5),
        x2: ann.x2 !== undefined ? Number(ann.x2) : undefined,
        y2: ann.y2 !== undefined ? Number(ann.y2) : undefined,
        width: ann.width !== undefined ? Number(ann.width) : undefined,
        height: ann.height !== undefined ? Number(ann.height) : undefined,
        number: ann.number !== undefined ? Number(ann.number) : idx + 1,
        color: ann.color || '#D97706',
        strokeWidth: Number(ann.strokeWidth ?? 2.5),
        status: ann.status === 'uncertain' ? 'uncertain' : 'ai_pending',
        uncertainReason: ann.uncertainReason,
      })
  );

  const matchedIndex =
    typeof parsed.matchedStepIndex === 'number' &&
    parsed.matchedStepIndex >= 0 &&
    parsed.matchedStepIndex < steps.length
      ? parsed.matchedStepIndex
      : null;

  const confidence: 'high' | 'medium' | 'uncertain' =
    parsed.matchConfidence === 'high'
      ? 'high'
      : parsed.matchConfidence === 'medium'
        ? 'medium'
        : 'uncertain';

  return {
    imageId: image.id,
    isCollage: Boolean(parsed.isCollage),
    detectedRegions: (parsed.detectedRegions ?? []).map((r: any, idx: number) => ({
      id: r.id || `reg-${image.id}-${idx}`,
      label: r.label || `Region ${idx + 1}`,
      description: r.description || '',
      x: Math.max(0, Math.min(0.95, Number(r.x ?? 0))),
      y: Math.max(0, Math.min(0.95, Number(r.y ?? 0))),
      width: Math.max(0.05, Math.min(1, Number(r.width ?? 0.3))),
      height: Math.max(0.05, Math.min(1, Number(r.height ?? 0.5))),
    })),
    analysis: {
      visibleContent: parsed.analysis?.visibleContent ?? '',
      mainSubject: parsed.analysis?.mainSubject ?? '',
      purpose: parsed.analysis?.purpose ?? '',
      demonstrates: parsed.analysis?.demonstrates ?? '',
      importantDetails: parsed.analysis?.importantDetails ?? [],
      viewerAttention: parsed.analysis?.viewerAttention ?? '',
      elementRelationships: parsed.analysis?.elementRelationships ?? '',
      uncertainOrUnclear: parsed.analysis?.uncertainOrUnclear ?? '',
      isCollage: Boolean(parsed.isCollage),
    },
    annotations: rawAnnotations,
    matchedStepIndex: matchedIndex,
    matchConfidence: confidence,
    matchReason: parsed.matchReason ?? '',
    imageExplanation: parsed.imageExplanation ?? '',
    visualBreakdown: parsed.visualBreakdown ?? '',
    editingInstructions: parsed.editingInstructions ?? '',
  };
}

export async function extractDesignKnowledgeWithGemini(params: {
  title: string;
  scriptOverview: ScriptOverview;
  steps: BreakdownStep[];
  images: ReferenceImage[];
  categories: DesignCategory[];
}): Promise<{ designRules: DesignRule[]; skillConfig: SkillConfig }> {
  const ai = getAiClient();

  const categoryList = params.categories.map((c) => `${c.id}: ${c.name}`).join('\n');
  const stepSummaries = params.steps
    .map(
      (s) =>
        `Step ${s.orderIndex + 1}: ${s.topicTitle}
Main Explanation: ${s.mainExplanation}
Visual Breakdown: ${s.visualBreakdown}
Editing Instructions: ${s.editingInstructions}
Image IDs: ${s.imageIds.join(', ')}`
    )
    .join('\n\n');

  const imageSummaries = params.images
    .map((img) => `${img.id} (${img.filename}): ${img.analysis.mainSubject} — ${img.analysis.demonstrates}`)
    .join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Extract a reusable, actionable Design Knowledge Base and Claude Skill specification from this analyzed video breakdown.

IMPORTANT:
- Assign each rule to one of the exact category IDs listed below.
- Distinguish between general_principle, specific_technique, stylistic_variation, and context_dependent.
- Distinguish between mandatory rules (isMandatory: true) and optional stylistic choices (isMandatory: false).
- Never use vague filler like "make it look premium" — always specify exact whatToCreate, whereToPosition, howItShouldLook, howToImplement, and commonMistakesToAvoid.
- Link each rule to a valid referenceImageId from the list below when relevant.

CATEGORIES:
${categoryList}

IMAGES:
${imageSummaries}

BREAKDOWN STEPS:
${stepSummaries}`,
    config: {
      systemInstruction:
        'You are a Principal Design Systems Architect creating a standalone, actionable Claude Skill knowledge base.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          designRules: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                categoryId: { type: Type.STRING },
                title: { type: Type.STRING },
                ruleType: { type: Type.STRING },
                isMandatory: { type: Type.BOOLEAN },
                corePrinciple: { type: Type.STRING },
                specificRule: { type: Type.STRING },
                purpose: { type: Type.STRING },
                whenToApply: { type: Type.STRING },
                whatToCreate: { type: Type.STRING },
                whereToPosition: { type: Type.STRING },
                howItShouldLook: { type: Type.STRING },
                howToImplement: { type: Type.STRING },
                whyItWorks: { type: Type.STRING },
                commonMistakesToAvoid: { type: Type.ARRAY, items: { type: Type.STRING } },
                practicalEditingInstructions: { type: Type.STRING },
                referenceImageId: { type: Type.STRING },
                annotationSummary: { type: Type.STRING },
                practicalExample: { type: Type.STRING },
              },
            },
          },
          skillConfig: {
            type: Type.OBJECT,
            properties: {
              skillSlug: { type: Type.STRING },
              skillTitle: { type: Type.STRING },
              skillDescription: { type: Type.STRING },
              activationTriggers: { type: Type.ARRAY, items: { type: Type.STRING } },
              corePhilosophy: { type: Type.STRING },
              globalRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              editingWorkflow: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const validCategoryIds = new Set(params.categories.map((c) => c.id));
  const validImageIds = new Set(params.images.map((i) => i.id));
  const validRuleTypes = new Set([
    'general_principle',
    'specific_technique',
    'stylistic_variation',
    'context_dependent',
  ]);

  const designRules: DesignRule[] = (parsed.designRules ?? []).map((r: any, idx: number) => ({
    id: `rule-ai-${Date.now()}-${idx}`,
    categoryId: validCategoryIds.has(r.categoryId)
      ? r.categoryId
      : params.categories[0]?.id ?? 'cat-visual-hierarchy',
    title: r.title || `Design Rule ${idx + 1}`,
    ruleType: validRuleTypes.has(r.ruleType) ? r.ruleType : 'specific_technique',
    isMandatory: Boolean(r.isMandatory),
    corePrinciple: r.corePrinciple || '',
    specificRule: r.specificRule || '',
    purpose: r.purpose || '',
    whenToApply: r.whenToApply || '',
    whatToCreate: r.whatToCreate || '',
    whereToPosition: r.whereToPosition || '',
    howItShouldLook: r.howItShouldLook || '',
    howToImplement: r.howToImplement || '',
    whyItWorks: r.whyItWorks || '',
    commonMistakesToAvoid: Array.isArray(r.commonMistakesToAvoid) ? r.commonMistakesToAvoid : [],
    practicalEditingInstructions: r.practicalEditingInstructions || '',
    referenceImageId: validImageIds.has(r.referenceImageId) ? r.referenceImageId : undefined,
    annotationSummary: r.annotationSummary || '',
    practicalExample: r.practicalExample || '',
  }));

  return {
    designRules,
    skillConfig: {
      skillSlug: parsed.skillConfig?.skillSlug || 'premium-video-editing-skill',
      skillTitle: parsed.skillConfig?.skillTitle || params.title,
      skillDescription: parsed.skillConfig?.skillDescription || params.scriptOverview.mainPurpose,
      activationTriggers: parsed.skillConfig?.activationTriggers ?? [],
      corePhilosophy: parsed.skillConfig?.corePhilosophy || '',
      globalRules: parsed.skillConfig?.globalRules ?? [],
      editingWorkflow: parsed.skillConfig?.editingWorkflow ?? [],
    },
  };
}
