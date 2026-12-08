export type AnnotationType =
  | 'arrow'
  | 'curved_arrow'
  | 'circle'
  | 'rectangle'
  | 'highlight'
  | 'numbered_marker'
  | 'text_label'
  | 'callout'
  | 'connecting_line'
  | 'underline'
  | 'dashed_outline'
  | 'focus_indicator';

export type AnnotationStatus = 'ai_pending' | 'approved' | 'uncertain' | 'manual';

export interface AnnotationItem {
  id: string;
  type: AnnotationType;
  label: string;
  description: string;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  x2?: number; // Normalized 0..1 (for arrows, lines, underlines, callouts)
  y2?: number; // Normalized 0..1
  width?: number; // Normalized 0..1 (for rectangles, circles, highlights, focus)
  height?: number; // Normalized 0..1
  number?: number; // For numbered markers
  color: string;
  strokeWidth: number;
  status: AnnotationStatus;
  uncertainReason?: string;
}

export interface DetectedRegion {
  id: string;
  label: string;
  description: string;
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageAnalysis {
  visibleContent: string;
  mainSubject: string;
  purpose: string;
  demonstrates: string;
  importantDetails: string[];
  viewerAttention: string;
  elementRelationships: string;
  uncertainOrUnclear: string;
  isCollage: boolean;
}

export interface ReferenceImage {
  id: string;
  filename: string;
  mimeType: string;
  url: string;
  orderIndex: number;
  isCrop: boolean;
  parentImageId?: string;
  cropBox?: CropBox;
  detectedRegions: DetectedRegion[];
  analysis: ImageAnalysis;
  annotations: AnnotationItem[];
  isAdditionalReference?: boolean;
  displayScale?: number;
}

export interface ScriptTopic {
  id: string;
  title: string;
  summary: string;
  keyConcepts: string[];
  terminology: string[];
  relationships: string;
}

export interface ScriptOverview {
  mainPurpose: string;
  mainTopics: ScriptTopic[];
  topicSequence: string[];
  keyTerminology: Array<{ term: string; definition: string }>;
  conceptRelationships: string;
}

export interface ExtraExplanation {
  id: string;
  title: string;
  body: string;
}

export interface BreakdownStep {
  id: string;
  orderIndex: number;
  topicTitle: string;
  subtopic: string;
  mainExplanation: string;
  imageExplanation: string;
  visualBreakdown: string;
  importantDetails: string[];
  visualRequirements: string;
  editingInstructions: string;
  relevantScriptExcerpt: string;
  notes: string;
  imageIds: string[];
  extraExplanations: ExtraExplanation[];
  matchConfidence: 'high' | 'medium' | 'uncertain' | 'manual';
  matchReason?: string;
}

export interface UnassignedImageEntry {
  imageId: string;
  suggestedStepId?: string;
  uncertaintyReason: string;
}

export type DesignRuleType =
  | 'general_principle'
  | 'specific_technique'
  | 'stylistic_variation'
  | 'context_dependent';

export interface DesignCategory {
  id: string;
  name: string;
  description: string;
  orderIndex: number;
}

export interface DesignRule {
  id: string;
  categoryId: string;
  title: string;
  ruleType: DesignRuleType;
  isMandatory: boolean;
  corePrinciple: string;
  specificRule: string;
  purpose: string;
  whenToApply: string;
  whatToCreate: string;
  whereToPosition: string;
  howItShouldLook: string;
  howToImplement: string;
  whyItWorks: string;
  commonMistakesToAvoid: string[];
  practicalEditingInstructions: string;
  referenceImageId?: string;
  annotationSummary?: string;
  practicalExample?: string;
}

export interface SkillConfig {
  skillSlug: string;
  skillTitle: string;
  skillDescription: string;
  activationTriggers: string[];
  corePhilosophy: string;
  globalRules: string[];
  editingWorkflow: string[];
}

export interface BreakdownProject {
  id: string;
  shareId: string;
  title: string;
  description: string;
  isPublished: boolean;
  analysisStatus: 'idle' | 'analyzing_script' | 'analyzing_images' | 'matching' | 'complete' | 'error';
  createdAt: string;
  updatedAt: string;
  scriptText: string;
  scriptOverview: ScriptOverview;
  images: ReferenceImage[];
  steps: BreakdownStep[];
  unassignedImages: UnassignedImageEntry[];
  designCategories: DesignCategory[];
  designRules: DesignRule[];
  skillConfig: SkillConfig;
}

export interface SkillFileEntry {
  path: string;
  content: string;
  kind: 'markdown' | 'asset_ref';
  assetUrl?: string;
}

export interface SkillValidationCheck {
  id: string;
  label: string;
  passed: boolean;
  details: string;
}

export interface GeneratedClaudeSkillPackage {
  rootFolder: string;
  files: SkillFileEntry[];
  validationChecks: SkillValidationCheck[];
  assetMappings: Array<{
    imageId: string;
    originalPath: string;
    annotatedPath: string;
    sourceUrl: string;
  }>;
}
