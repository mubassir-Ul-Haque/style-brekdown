import { useEffect, useState } from 'react';
import { TopBar, type WorkspaceTabId } from './components/TopBar';
import { ProjectHeaderBar } from './components/ProjectHeaderBar';
import { InputSection } from './components/InputSection';
import { ScriptOverviewSection } from './components/ScriptOverviewSection';
import { StepBreakdownSection } from './components/StepBreakdownSection';
import { UnassignedReferencesSection } from './components/UnassignedReferencesSection';
import { DesignRuleLibrarySection } from './components/DesignRuleLibrarySection';
import { VisualBoardSection } from './components/VisualBoardSection';
import { ExtendedInspirationSection } from './components/ExtendedInspirationSection';
import { ClaudeSkillGeneratorSection } from './components/ClaudeSkillGeneratorSection';
import { SAMPLE_TUTORIAL_SCRIPT, SEED_PROJECT } from './data/seedProject';
import type {
  AnnotationItem,
  BreakdownProject,
  BreakdownStep,
  CropBox,
  DesignCategory,
  DesignRule,
  ReferenceImage,
  ScriptOverview,
  SkillConfig,
} from './types/breakdown';
import { DEFAULT_DESIGN_CATEGORIES, slugify } from './utils/annotationMath';
import { exportProjectAsMarkdown } from './utils/claudeSkill';
import {
  renderAnnotatedImageBlob,
  stageServerDownloadTicket,
  triggerDownloadBlob,
  triggerUrlDownload,
} from './utils/canvasExport';
import { renderProjectMasterBoardBlob } from './utils/masterBoardExport';

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function persistUpload(dataUrl: string, filename: string, mimeType: string): Promise<string> {
  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, filename, mimeType }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to upload image.');
  return json.url as string;
}

function createEmptyProject(): BreakdownProject {
  const id = `proj-${Date.now()}`;
  return {
    id,
    shareId: `breakdown-${Date.now().toString(36)}`,
    title: 'Untitled Visual Breakdown',
    description: 'Paste a video script and upload reference screenshots to extract visual breakdowns and reusable design rules.',
    isPublished: false,
    analysisStatus: 'idle',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    scriptText: '',
    scriptOverview: {
      mainPurpose: '',
      mainTopics: [],
      topicSequence: [],
      keyTerminology: [],
      conceptRelationships: '',
    },
    images: [],
    steps: [],
    unassignedImages: [],
    designCategories: DEFAULT_DESIGN_CATEGORIES,
    designRules: [],
    skillConfig: {
      skillSlug: 'custom-video-editing-skill',
      skillTitle: 'Custom Video Editing Skill',
      skillDescription: 'Reusable video editing design principles extracted from visual breakdown.',
      activationTriggers: ['Editing videos in this visual style'],
      corePhilosophy: '',
      globalRules: [],
      editingWorkflow: [],
    },
  };
}

export default function App() {
  const [projects, setProjects] = useState<BreakdownProject[]>([SEED_PROJECT]);
  const [activeProjectId, setActiveProjectId] = useState<string>(SEED_PROJECT.id);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isReadOnly, setIsReadOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('boards');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExtractingRules, setIsExtractingRules] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedProject = params.get('project');
    const modeParam = params.get('mode');
    if (modeParam === 'readonly') setIsReadOnly(true);

    fetch('/api/projects')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.projects?.length > 0) {
          setProjects(data.projects);
          if (requestedProject && data.projects.some((p: BreakdownProject) => p.id === requestedProject)) {
            setActiveProjectId(requestedProject);
          } else {
            const populated = data.projects.find(
              (p: BreakdownProject) => p.images.length > 0 || p.steps.length > 0
            );
            setActiveProjectId((populated || data.projects[0]).id);
          }
        }
      })
      .catch(() => {
        // Keep seeded state if server unavailable
      });
  }, []);

  const activeProject =
    projects.find((p) => p.id === activeProjectId) || projects[0] || SEED_PROJECT;

  const updateActiveProject = (updater: (prev: BreakdownProject) => BreakdownProject) => {
    setProjects((prevList) =>
      prevList.map((p) => (p.id === activeProject.id ? updater(p) : p))
    );
    setHasUnsavedChanges(true);
  };

  const saveProjectToServer = async (projectToSave: BreakdownProject) => {
    setIsSaving(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(projectToSave.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project: projectToSave }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save project.');
      setProjects((list) => list.map((p) => (p.id === projectToSave.id ? json.project : p)));
      setHasUnsavedChanges(false);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Unable to save project.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleNewProject = async () => {
    const fresh = createEmptyProject();
    setProjects((prev) => [fresh, ...prev]);
    setActiveProjectId(fresh.id);
    setHasUnsavedChanges(false);
    setIsReadOnly(false);
    await saveProjectToServer(fresh);
    document.getElementById('input')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleTogglePublish = async () => {
    const nextProject: BreakdownProject = {
      ...activeProject,
      isPublished: !activeProject.isPublished,
    };
    setProjects((list) => list.map((p) => (p.id === nextProject.id ? nextProject : p)));
    await saveProjectToServer(nextProject);
  };

  const handleUploadFiles = async (files: FileList | File[], asAdditional: boolean) => {
    setErrorMessage(null);
    const validFiles = Array.from(files).filter((f) =>
      ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(f.type)
    );
    if (validFiles.length === 0) {
      setErrorMessage('Please upload PNG, JPG, JPEG, or WEBP image files.');
      return;
    }

    try {
      const uploaded: ReferenceImage[] = [];
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        const dataUrl = await fileToDataUrl(file);
        const url = await persistUpload(dataUrl, file.name, file.type);
        uploaded.push({
          id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          filename: file.name,
          mimeType: file.type,
          url,
          orderIndex: activeProject.images.length + i,
          isCrop: false,
          detectedRegions: [],
          analysis: {
            visibleContent: '',
            mainSubject: '',
            purpose: '',
            demonstrates: '',
            importantDetails: [],
            viewerAttention: '',
            elementRelationships: '',
            uncertainOrUnclear: '',
            isCollage: false,
          },
          annotations: [],
          isAdditionalReference: asAdditional,
        });
      }

      updateActiveProject((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded],
        unassignedImages: asAdditional
          ? [
              ...prev.unassignedImages,
              ...uploaded.map((u) => ({
                imageId: u.id,
                uncertaintyReason: 'Newly uploaded additional reference awaiting analysis or assignment.',
              })),
            ]
          : prev.unassignedImages,
      }));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Image upload failed.');
    }
  };

  const handleReplaceImageFile = async (imageId: string, file: File) => {
    try {
      const dataUrl = await fileToDataUrl(file);
      const url = await persistUpload(dataUrl, file.name, file.type);
      updateActiveProject((prev) => ({
        ...prev,
        images: prev.images.map((img) =>
          img.id === imageId ? { ...img, filename: file.name, mimeType: file.type, url } : img
        ),
      }));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to replace image.');
    }
  };

  const handleRemoveImage = (imageId: string) => {
    updateActiveProject((prev) => ({
      ...prev,
      images: prev.images.filter((i) => i.id !== imageId),
      steps: prev.steps.map((s) => ({
        ...s,
        imageIds: s.imageIds.filter((id) => id !== imageId),
      })),
      unassignedImages: prev.unassignedImages.filter((u) => u.imageId !== imageId),
    }));
  };

  const handleReorderImage = (imageId: string, direction: 'left' | 'right') => {
    updateActiveProject((prev) => {
      const idx = prev.images.findIndex((i) => i.id === imageId);
      if (idx < 0) return prev;
      const swapIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= prev.images.length) return prev;
      const nextImages = [...prev.images];
      [nextImages[idx], nextImages[swapIdx]] = [nextImages[swapIdx], nextImages[idx]];
      return {
        ...prev,
        images: nextImages.map((img, i) => ({ ...img, orderIndex: i })),
      };
    });
  };

  const handleLoadSampleInput = () => {
    updateActiveProject((prev) => ({
      ...prev,
      title: prev.title === 'Untitled Visual Breakdown' ? 'Viral Talking-Head Visual Breakdown' : prev.title,
      scriptText: SAMPLE_TUTORIAL_SCRIPT,
      images: prev.images.length === 0 ? SEED_PROJECT.images : prev.images,
    }));
  };

  const handleRunFullAnalysis = async () => {
    if (!activeProject.scriptText.trim()) {
      setErrorMessage('Please paste a video script or transcript before running analysis.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      setAnalysisProgress('Step 1/3 · Understanding script structure & sequence...');
      const scriptRes = await fetch('/api/ai/analyze-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scriptText: activeProject.scriptText }),
      });
      const scriptData = await scriptRes.json();
      if (!scriptRes.ok) throw new Error(scriptData.error || 'Script analysis failed.');

      const hasExistingSteps = activeProject.steps.length > 0;
      let nextSteps: BreakdownStep[] = hasExistingSteps
        ? activeProject.steps
        : (scriptData.sections || []).map((sec: any, idx: number) => ({
            id: `step-${Date.now()}-${idx}`,
            orderIndex: idx,
            topicTitle: sec.topicTitle || `Step ${idx + 1}`,
            subtopic: sec.subtopic || '',
            mainExplanation: sec.mainExplanation || '',
            imageExplanation: '',
            visualBreakdown: '',
            importantDetails: sec.importantDetails || [],
            visualRequirements: sec.visualRequirements || '',
            editingInstructions: '',
            relevantScriptExcerpt: sec.relevantScriptExcerpt || '',
            notes: '',
            imageIds: [],
            extraExplanations: [],
            matchConfidence: 'medium' as const,
          }));

      let updatedImages = [...activeProject.images];
      let nextUnassigned = [...activeProject.unassignedImages];

      // Analyze images that don't yet have analysis or are unmatched
      const assignedIds = new Set(nextSteps.flatMap((s) => s.imageIds));
      const imagesToAnalyze = updatedImages.filter(
        (img) => !assignedIds.has(img.id) || !img.analysis.visibleContent
      );

      if (imagesToAnalyze.length > 0 && nextSteps.length > 0) {
        setAnalysisProgress(
          `Step 2/3 · Analyzing ${imagesToAnalyze.length} reference image(s) individually with Gemini Vision...`
        );
        const imgRes = await fetch('/api/ai/analyze-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            images: imagesToAnalyze,
            steps: nextSteps.map((s, index) => ({
              index,
              topicTitle: s.topicTitle,
              mainExplanation: s.mainExplanation,
              relevantScriptExcerpt: s.relevantScriptExcerpt,
            })),
          }),
        });
        const imgData = await imgRes.json();
        if (!imgRes.ok) throw new Error(imgData.error || 'Image analysis failed.');

        for (const outcome of imgData.outcomes || []) {
          updatedImages = updatedImages.map((img) =>
            img.id === outcome.imageId
              ? {
                  ...img,
                  detectedRegions: outcome.detectedRegions,
                  analysis: outcome.analysis,
                  annotations: img.annotations.length > 0 ? img.annotations : outcome.annotations,
                  isAdditionalReference: false,
                }
              : img
          );

          if (outcome.matchedStepIndex !== null && nextSteps[outcome.matchedStepIndex]) {
            const targetStep = nextSteps[outcome.matchedStepIndex];
            if (!targetStep.imageIds.includes(outcome.imageId)) {
              nextSteps[outcome.matchedStepIndex] = {
                ...targetStep,
                imageIds: [...targetStep.imageIds, outcome.imageId],
                imageExplanation: targetStep.imageExplanation || outcome.imageExplanation,
                visualBreakdown: targetStep.visualBreakdown || outcome.visualBreakdown,
                editingInstructions: targetStep.editingInstructions || outcome.editingInstructions,
                matchConfidence: outcome.matchConfidence,
                matchReason: outcome.matchReason,
              };
            }
            nextUnassigned = nextUnassigned.filter((u) => u.imageId !== outcome.imageId);
          } else {
            if (!nextUnassigned.some((u) => u.imageId === outcome.imageId)) {
              nextUnassigned.push({
                imageId: outcome.imageId,
                uncertaintyReason:
                  outcome.matchReason ||
                  'Could not confidently match this image to a specific script section.',
              });
            }
          }
        }
      }

      setAnalysisProgress('Step 3/3 · Extracting reusable design rules...');
      let nextRules = activeProject.designRules;
      let nextSkillConfig = activeProject.skillConfig;

      if (nextRules.length === 0) {
        const rulesRes = await fetch('/api/ai/extract-rules', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: activeProject.title,
            scriptOverview: scriptData.scriptOverview,
            steps: nextSteps,
            images: updatedImages,
            categories: activeProject.designCategories,
          }),
        });
        if (rulesRes.ok) {
          const rulesData = await rulesRes.json();
          nextRules = rulesData.designRules || nextRules;
          nextSkillConfig = rulesData.skillConfig || nextSkillConfig;
        }
      }

      const completedProject: BreakdownProject = {
        ...activeProject,
        analysisStatus: 'complete',
        scriptOverview: scriptData.scriptOverview,
        steps: nextSteps,
        images: updatedImages,
        unassignedImages: nextUnassigned,
        designRules: nextRules,
        skillConfig: nextSkillConfig,
      };
      setProjects((list) => list.map((p) => (p.id === completedProject.id ? completedProject : p)));
      await saveProjectToServer(completedProject);
    } catch (err: any) {
      setErrorMessage(err?.message || 'AI analysis failed.');
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress('');
    }
  };

  const handleAnalyzeNewImagesOnly = async () => {
    const newImages = activeProject.images.filter((i) => i.isAdditionalReference);
    if (newImages.length === 0) return;

    setIsAnalyzing(true);
    setErrorMessage(null);
    try {
      setAnalysisProgress(`Analyzing ${newImages.length} newly added image(s)...`);
      const res = await fetch('/api/ai/analyze-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: newImages,
          steps: activeProject.steps.map((s, index) => ({
            index,
            topicTitle: s.topicTitle,
            mainExplanation: s.mainExplanation,
            relevantScriptExcerpt: s.relevantScriptExcerpt,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to analyze new images.');

      let updatedImages = [...activeProject.images];
      const nextSteps = [...activeProject.steps];
      let nextUnassigned = [...activeProject.unassignedImages];

      for (const outcome of data.outcomes || []) {
        updatedImages = updatedImages.map((img) =>
          img.id === outcome.imageId
            ? {
                ...img,
                detectedRegions: outcome.detectedRegions,
                analysis: outcome.analysis,
                annotations: outcome.annotations,
                isAdditionalReference: false,
              }
            : img
        );

        if (outcome.matchedStepIndex !== null && nextSteps[outcome.matchedStepIndex]) {
          const target = nextSteps[outcome.matchedStepIndex];
          if (!target.imageIds.includes(outcome.imageId)) {
            nextSteps[outcome.matchedStepIndex] = {
              ...target,
              imageIds: [...target.imageIds, outcome.imageId],
            };
          }
          nextUnassigned = nextUnassigned.filter((u) => u.imageId !== outcome.imageId);
        } else {
          nextUnassigned = nextUnassigned.map((u) =>
            u.imageId === outcome.imageId
              ? {
                  ...u,
                  uncertaintyReason:
                    outcome.matchReason ||
                    'Could not confidently match to an existing step. Assign manually below.',
                }
              : u
          );
        }
      }

      updateActiveProject((prev) => ({
        ...prev,
        images: updatedImages,
        steps: nextSteps,
        unassignedImages: nextUnassigned,
      }));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to analyze new images.');
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgress('');
    }
  };

  const handleExtractRulesWithGemini = async () => {
    setIsExtractingRules(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/ai/extract-rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: activeProject.title,
          scriptOverview: activeProject.scriptOverview,
          steps: activeProject.steps,
          images: activeProject.images,
          categories: activeProject.designCategories,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to extract design rules.');
      updateActiveProject((prev) => ({
        ...prev,
        designRules: data.designRules || prev.designRules,
        skillConfig: data.skillConfig || prev.skillConfig,
      }));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Rule extraction failed.');
    } finally {
      setIsExtractingRules(false);
    }
  };

  const handleExtractCrop = async (
    parentImage: ReferenceImage,
    cropBox: CropBox,
    label: string,
    dataUrl: string,
    targetStepId?: string
  ) => {
    try {
      const filename = `${slugify(label)}-${Date.now().toString(36)}.png`;
      const url = await persistUpload(dataUrl, filename, 'image/png');
      const newImage: ReferenceImage = {
        id: `crop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        filename,
        mimeType: 'image/png',
        url,
        orderIndex: activeProject.images.length,
        isCrop: true,
        parentImageId: parentImage.id,
        cropBox,
        detectedRegions: [],
        analysis: {
          visibleContent: `Extracted sub-region "${label}" from ${parentImage.filename}`,
          mainSubject: label,
          purpose: `Isolated visual example from ${parentImage.filename}`,
          demonstrates: label,
          importantDetails: [],
          viewerAttention: label,
          elementRelationships: `Cropped from ${parentImage.filename}`,
          uncertainOrUnclear: '',
          isCollage: false,
        },
        annotations: [],
      };

      updateActiveProject((prev) => ({
        ...prev,
        images: [...prev.images, newImage],
        steps: targetStepId
          ? prev.steps.map((s) =>
              s.id === targetStepId ? { ...s, imageIds: [...s.imageIds, newImage.id] } : s
            )
          : prev.steps,
      }));
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save cropped region.');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeProject, null, 2)], {
      type: 'application/json',
    });
    triggerDownloadBlob(blob, `${slugify(activeProject.title)}.json`);
  };

  const handleExportMarkdown = () => {
    const md = exportProjectAsMarkdown(activeProject);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    triggerDownloadBlob(blob, `${slugify(activeProject.title)}.md`);
  };

  const handleExportMasterBoard = async () => {
    try {
      const blob = await renderProjectMasterBoardBlob(activeProject);
      const filename = `${slugify(activeProject.title || 'visual-breakdown')}-master-board.png`;
      const ticketUrl = await stageServerDownloadTicket(blob, filename);
      if (ticketUrl) {
        triggerUrlDownload(ticketUrl, filename);
      } else {
        triggerDownloadBlob(blob, filename);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to export master board.');
    }
  };

  const handleDownloadAllOriginals = async () => {
    for (const img of activeProject.images) {
      try {
        const resp = await fetch(img.url);
        const blob = await resp.blob();
        triggerDownloadBlob(blob, img.filename);
      } catch {
        // skip broken asset
      }
    }
  };

  const handleDownloadAllAnnotated = async () => {
    for (const img of activeProject.images) {
      try {
        const blob = await renderAnnotatedImageBlob(img);
        const base = img.filename.replace(/\.[^.]+$/, '');
        triggerDownloadBlob(blob, `${base}-annotated.png`);
      } catch {
        // skip
      }
    }
  };

  const handleExportPdf = () => {
    setActiveTab('all');
    window.setTimeout(() => window.print(), 150);
  };

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#1C1917]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        isReadOnly={isReadOnly}
        onJumpToSkill={() => {
          if (activeTab === 'all') {
            document.getElementById('claude-skill')?.scrollIntoView({ behavior: 'smooth' });
          } else {
            setActiveTab('skill');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      <main className="pb-12">
        <ProjectHeaderBar
          project={activeProject}
          allProjects={projects}
          hasUnsavedChanges={hasUnsavedChanges}
          isSaving={isSaving}
          isReadOnly={isReadOnly}
          onToggleReadOnly={(nextReadOnly) => {
            setIsReadOnly(nextReadOnly);
            if (nextReadOnly && activeTab === 'input') setActiveTab('boards');
          }}
          onSelectProject={(id) => {
            setActiveProjectId(id);
            setHasUnsavedChanges(false);
          }}
          onNewProject={handleNewProject}
          onUpdateProjectMeta={(patch) =>
            updateActiveProject((prev) => ({ ...prev, ...patch }))
          }
          onSaveProject={() => saveProjectToServer(activeProject)}
          onTogglePublish={handleTogglePublish}
          onExportJson={handleExportJson}
          onExportMarkdown={handleExportMarkdown}
          onExportPdf={handleExportPdf}
          onExportMasterBoard={handleExportMasterBoard}
          onDownloadAllOriginals={handleDownloadAllOriginals}
          onDownloadAllAnnotated={handleDownloadAllAnnotated}
        />

        {!isReadOnly && (activeTab === 'input' || activeTab === 'all') && (
          <InputSection
            scriptText={activeProject.scriptText}
            images={activeProject.images}
            isAnalyzing={isAnalyzing}
            analysisProgress={analysisProgress}
            errorMessage={errorMessage}
            hasExistingBreakdown={activeProject.steps.length > 0}
            onChangeScript={(text) =>
              updateActiveProject((prev) => ({ ...prev, scriptText: text }))
            }
            onUploadFiles={handleUploadFiles}
            onReplaceImageFile={handleReplaceImageFile}
            onRemoveImage={handleRemoveImage}
            onReorderImage={handleReorderImage}
            onRunFullAnalysis={handleRunFullAnalysis}
            onAnalyzeNewImagesOnly={handleAnalyzeNewImagesOnly}
            onLoadSampleInput={handleLoadSampleInput}
          />
        )}

        {(activeTab === 'breakdown' || activeTab === 'all') && (
          <>
            <ScriptOverviewSection
              overview={activeProject.scriptOverview}
              scriptText={activeProject.scriptText}
              isReadOnly={isReadOnly}
              onUpdateOverview={(patch: Partial<ScriptOverview>) =>
                updateActiveProject((prev) => ({
                  ...prev,
                  scriptOverview: { ...prev.scriptOverview, ...patch },
                }))
              }
            />

            <StepBreakdownSection
          steps={activeProject.steps}
          images={activeProject.images}
          isReadOnly={isReadOnly}
          onUpdateStep={(stepId, patch) =>
            updateActiveProject((prev) => ({
              ...prev,
              steps: prev.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
            }))
          }
          onAddStep={() =>
            updateActiveProject((prev) => ({
              ...prev,
              steps: [
                ...prev.steps,
                {
                  id: `step-${Date.now()}`,
                  orderIndex: prev.steps.length,
                  topicTitle: `Step ${prev.steps.length + 1}: New Visual Section`,
                  subtopic: '',
                  mainExplanation: '',
                  imageExplanation: '',
                  visualBreakdown: '',
                  importantDetails: [],
                  visualRequirements: '',
                  editingInstructions: '',
                  relevantScriptExcerpt: '',
                  notes: '',
                  imageIds: [],
                  extraExplanations: [],
                  matchConfidence: 'manual',
                },
              ],
            }))
          }
          onDeleteStep={(stepId) =>
            updateActiveProject((prev) => ({
              ...prev,
              steps: prev.steps
                .filter((s) => s.id !== stepId)
                .map((s, idx) => ({ ...s, orderIndex: idx })),
            }))
          }
          onMoveStep={(stepId, direction) =>
            updateActiveProject((prev) => {
              const sorted = [...prev.steps].sort((a, b) => a.orderIndex - b.orderIndex);
              const idx = sorted.findIndex((s) => s.id === stepId);
              if (idx < 0) return prev;
              const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
              if (swapIdx < 0 || swapIdx >= sorted.length) return prev;
              [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
              return {
                ...prev,
                steps: sorted.map((s, i) => ({ ...s, orderIndex: i })),
              };
            })
          }
          onAttachUploadedImageToStep={async (stepId, file) => {
            try {
              const dataUrl = await fileToDataUrl(file);
              const url = await persistUpload(dataUrl, file.name, file.type);
              const newImg: ReferenceImage = {
                id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                filename: file.name,
                mimeType: file.type,
                url,
                orderIndex: activeProject.images.length,
                isCrop: false,
                detectedRegions: [],
                analysis: {
                  visibleContent: '',
                  mainSubject: file.name,
                  purpose: '',
                  demonstrates: '',
                  importantDetails: [],
                  viewerAttention: '',
                  elementRelationships: '',
                  uncertainOrUnclear: '',
                  isCollage: false,
                },
                annotations: [],
              };
              updateActiveProject((prev) => ({
                ...prev,
                images: [...prev.images, newImg],
                steps: prev.steps.map((s) =>
                  s.id === stepId ? { ...s, imageIds: [...s.imageIds, newImg.id] } : s
                ),
              }));
            } catch (err: any) {
              setErrorMessage(err?.message || 'Failed to attach image.');
            }
          }}
          onUpdateAnnotations={(imageId: string, annotations: AnnotationItem[]) =>
            updateActiveProject((prev) => ({
              ...prev,
              images: prev.images.map((i) =>
                i.id === imageId ? { ...i, annotations } : i
              ),
            }))
          }
          onExtractCrop={handleExtractCrop}
          onReplaceImageFile={handleReplaceImageFile}
          onDuplicateImage={(imageId, targetStepId) => {
            const orig = activeProject.images.find((i) => i.id === imageId);
            if (!orig) return;
            const copy: ReferenceImage = {
              ...orig,
              id: `img-copy-${Date.now()}`,
              filename: `${orig.filename.replace(/\.[^.]+$/, '')}-copy.png`,
              annotations: orig.annotations.map((a) => ({
                ...a,
                id: `${a.id}-copy-${Date.now()}`,
              })),
            };
            updateActiveProject((prev) => ({
              ...prev,
              images: [...prev.images, copy],
              steps: targetStepId
                ? prev.steps.map((s) =>
                    s.id === targetStepId
                      ? { ...s, imageIds: [...s.imageIds, copy.id] }
                      : s
                  )
                : prev.steps,
            }));
          }}
          onDeleteImageFromStep={(imageId, stepId) =>
            updateActiveProject((prev) => ({
              ...prev,
              steps: stepId
                ? prev.steps.map((s) =>
                    s.id === stepId
                      ? { ...s, imageIds: s.imageIds.filter((id) => id !== imageId) }
                      : s
                  )
                : prev.steps,
            }))
          }
          onMoveImageToStep={(imageId, fromStepId, toStepId) =>
            updateActiveProject((prev) => ({
              ...prev,
              steps: prev.steps.map((s) => {
                if (s.id === fromStepId) {
                  return { ...s, imageIds: s.imageIds.filter((id) => id !== imageId) };
                }
                if (s.id === toStepId && !s.imageIds.includes(imageId)) {
                  return { ...s, imageIds: [...s.imageIds, imageId] };
                }
                return s;
              }),
            }))
          }
          onUpdateImageScale={(imageId, scale) =>
            updateActiveProject((prev) => ({
              ...prev,
              images: prev.images.map((i) =>
                i.id === imageId ? { ...i, displayScale: scale } : i
              ),
            }))
          }
        />

            <UnassignedReferencesSection
              images={activeProject.images}
              steps={activeProject.steps}
              unassignedEntries={activeProject.unassignedImages}
              isReadOnly={isReadOnly}
              isAnalyzing={isAnalyzing}
              onAssignToStep={(imageId, stepId) =>
                updateActiveProject((prev) => ({
                  ...prev,
                  images: prev.images.map((i) =>
                    i.id === imageId ? { ...i, isAdditionalReference: false } : i
                  ),
                  steps: prev.steps.map((s) =>
                    s.id === stepId && !s.imageIds.includes(imageId)
                      ? { ...s, imageIds: [...s.imageIds, imageId] }
                      : s
                  ),
                  unassignedImages: prev.unassignedImages.filter((u) => u.imageId !== imageId),
                }))
              }
              onCreateStepFromImage={(imageId) => {
                const img = activeProject.images.find((i) => i.id === imageId);
                updateActiveProject((prev) => ({
                  ...prev,
                  images: prev.images.map((i) =>
                    i.id === imageId ? { ...i, isAdditionalReference: false } : i
                  ),
                  steps: [
                    ...prev.steps,
                    {
                      id: `step-${Date.now()}`,
                      orderIndex: prev.steps.length,
                      topicTitle: img?.analysis.mainSubject || `Step ${prev.steps.length + 1}`,
                      subtopic: '',
                      mainExplanation: img?.analysis.purpose || '',
                      imageExplanation: img?.analysis.demonstrates || '',
                      visualBreakdown: img?.analysis.elementRelationships || '',
                      importantDetails: img?.analysis.importantDetails || [],
                      visualRequirements: '',
                      editingInstructions: '',
                      relevantScriptExcerpt: '',
                      notes: '',
                      imageIds: [imageId],
                      extraExplanations: [],
                      matchConfidence: 'manual',
                    },
                  ],
                  unassignedImages: prev.unassignedImages.filter((u) => u.imageId !== imageId),
                }));
              }}
              onDeleteUnassignedImage={handleRemoveImage}
              onAnalyzeAdditionalImages={handleAnalyzeNewImagesOnly}
            />
          </>
        )}

        {(activeTab === 'rules' || activeTab === 'all') && (
          <DesignRuleLibrarySection
            categories={activeProject.designCategories}
            rules={activeProject.designRules}
            images={activeProject.images}
            isReadOnly={isReadOnly}
            isExtractingRules={isExtractingRules}
            onUpdateCategories={(designCategories: DesignCategory[]) =>
              updateActiveProject((prev) => ({ ...prev, designCategories }))
            }
            onUpdateRules={(designRules: DesignRule[]) =>
              updateActiveProject((prev) => ({ ...prev, designRules }))
            }
            onExtractRulesWithGemini={handleExtractRulesWithGemini}
          />
        )}

        {(activeTab === 'boards' || activeTab === 'all') && (
          <VisualBoardSection project={activeProject} />
        )}

        {(activeTab === 'extended' || activeTab === 'all') && (
          <ExtendedInspirationSection />
        )}

        {(activeTab === 'skill' || activeTab === 'all') && (
          <ClaudeSkillGeneratorSection
            project={activeProject}
            isReadOnly={isReadOnly}
            onUpdateSkillConfig={(patch: Partial<SkillConfig>) =>
              updateActiveProject((prev) => ({
                ...prev,
                skillConfig: { ...prev.skillConfig, ...patch },
              }))
            }
          />
        )}
      </main>

      <footer className="border-t border-[#E5E0D8] bg-[#FFFFFF] py-6 text-center text-xs text-[#78716C] no-print">
        Visual Breakdown Studio · Visual Architecture, Design Rules & Claude Skill Workspace
      </footer>
    </div>
  );
}
