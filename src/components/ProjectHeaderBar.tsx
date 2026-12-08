import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  FileText,
  FolderPlus,
  Globe,
  Lock,
  PenLine,
  Printer,
  Save,
} from 'lucide-react';
import type { BreakdownProject } from '../types/breakdown';

interface ProjectHeaderBarProps {
  project: BreakdownProject;
  allProjects: BreakdownProject[];
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  isReadOnly: boolean;
  onToggleReadOnly: (readOnly: boolean) => void;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onUpdateProjectMeta: (patch: Partial<Pick<BreakdownProject, 'title' | 'description'>>) => void;
  onSaveProject: () => void;
  onTogglePublish: () => void;
  onExportJson: () => void;
  onExportMarkdown: () => void;
  onExportPdf: () => void;
  onExportMasterBoard: () => void;
  onDownloadAllOriginals: () => void;
  onDownloadAllAnnotated: () => void;
}

export const ProjectHeaderBar: React.FC<ProjectHeaderBarProps> = ({
  project,
  allProjects,
  hasUnsavedChanges,
  isSaving,
  isReadOnly,
  onToggleReadOnly,
  onSelectProject,
  onNewProject,
  onUpdateProjectMeta,
  onSaveProject,
  onTogglePublish,
  onExportJson,
  onExportMarkdown,
  onExportPdf,
  onExportMasterBoard,
  onDownloadAllOriginals,
  onDownloadAllAnnotated,
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const shareUrl = `${window.location.origin}/p/${project.shareId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2000);
  };

  const statusText =
    project.analysisStatus === 'analyzing_script'
      ? 'Analyzing script...'
      : project.analysisStatus === 'analyzing_images'
        ? 'Analyzing images...'
        : project.analysisStatus === 'matching'
          ? 'Matching visuals...'
          : project.analysisStatus === 'error'
            ? 'Needs attention'
            : 'Analysis ready';

  return (
    <section id="top" className="scroll-mt-24 border-b border-[#E5E0D8] bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6 sm:py-6">
        {/* Toolbar Row */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] pb-4 no-print">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 min-w-0 max-w-full">
            <label htmlFor="project-switcher" className="text-xs font-medium text-[#57534E]">
              Project
            </label>
            <select
              id="project-switcher"
              value={project.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="min-w-0 max-w-full rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
            >
              {allProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title || 'Untitled Breakdown'}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Project
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Access Mode Toggle */}
            <div
              role="group"
              aria-label="Access mode"
              className="inline-flex items-center rounded-md border border-[#D6CEBE] bg-[#EBE6DF] p-0.5"
            >
              <button
                type="button"
                onClick={() => onToggleReadOnly(false)}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !isReadOnly
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <PenLine className="h-3 w-3" />
                Editor Mode
              </button>
              <button
                type="button"
                onClick={() => onToggleReadOnly(true)}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isReadOnly
                    ? 'bg-[#FFFFFF] text-[#1C1917] shadow-xs'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Eye className="h-3 w-3" />
                Public Read-Only
              </button>
            </div>

            {!isReadOnly && (
              <button
                type="button"
                onClick={onSaveProject}
                disabled={isSaving}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  hasUnsavedChanges
                    ? 'bg-[#1C1917] text-[#FBF9F5] hover:bg-[#292524]'
                    : 'border border-[#D6CEBE] bg-[#FFFFFF] text-[#1C1917] hover:bg-[#F3EFE6]'
                }`}
              >
                <Save className="h-3.5 w-3.5" />
                {isSaving ? 'Saving...' : hasUnsavedChanges ? 'Save Changes' : 'Saved'}
              </button>
            )}

            {/* Publish / Unpublish */}
            {!isReadOnly && (
              <button
                type="button"
                onClick={onTogglePublish}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  project.isPublished
                    ? 'border-[#14532D]/30 bg-[#14532D]/10 text-[#14532D] hover:bg-[#14532D]/15'
                    : 'border-[#D6CEBE] bg-[#FFFFFF] text-[#44403C] hover:bg-[#F3EFE6]'
                }`}
              >
                {project.isPublished ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {project.isPublished ? 'Published' : 'Unpublished'}
              </button>
            )}

            {/* Export Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
                aria-expanded={showExportMenu}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-1.5 w-56 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] py-1 shadow-lg z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportJson();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                  >
                    <FileJson className="h-3.5 w-3.5 text-[#57534E]" />
                    Export Full Project (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportMarkdown();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#57534E]" />
                    Export Breakdown (Markdown)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportPdf();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5 text-[#57534E]" />
                    Export as PDF (Print)
                  </button>
                  <div className="my-1 border-t border-[#E5E0D8]" />
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onExportMasterBoard();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9A3412]" />
                    Single-Image Visual Board (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onDownloadAllAnnotated();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#9A3412]" />
                    Download Annotated Images
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      onDownloadAllOriginals();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#57534E]" />
                    Download Original Images
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Metadata Row */}
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#57534E] tabular-nums">
          <span>{isReadOnly ? 'Public Read-Only View' : 'Editor Workspace'}</span>
          <span aria-hidden="true">·</span>
          <span>{statusText}</span>
          <span aria-hidden="true">·</span>
          <span>{project.steps.length} Steps</span>
          <span aria-hidden="true">·</span>
          <span>{project.images.length} Reference Images</span>
          <span aria-hidden="true">·</span>
          <span>{project.designRules.length} Design Rules</span>
          <span aria-hidden="true">·</span>
          <span>{hasUnsavedChanges ? 'Unsaved changes' : 'All changes saved'}</span>
        </div>

        {/* Editable Title & Description */}
        {isReadOnly ? (
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1C1917] md:text-4xl text-balance">
              {project.title}
            </h1>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#44403C]">
              {project.description}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              aria-label="Project title"
              rows={2}
              value={project.title}
              onChange={(e) => onUpdateProjectMeta({ title: e.target.value })}
              placeholder="Enter project title..."
              className="w-full resize-none bg-transparent font-serif text-2xl sm:text-3xl md:text-4xl leading-tight font-semibold tracking-tight text-[#1C1917] border-b border-transparent hover:border-[#D6CEBE] focus:border-[#9A3412] focus:outline-none pb-1"
            />
            <textarea
              aria-label="Project description"
              rows={2}
              value={project.description}
              onChange={(e) => onUpdateProjectMeta({ description: e.target.value })}
              placeholder="Short description of this visual breakdown..."
              className="w-full max-w-3xl resize-none bg-transparent text-base leading-relaxed text-[#44403C] border-b border-transparent hover:border-[#D6CEBE] focus:border-[#9A3412] focus:outline-none"
            />
          </div>
        )}

        {/* Shareable URL Banner when Published */}
        {project.isPublished && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#E5E0D8] bg-[#FFFFFF] px-4 py-2.5 text-xs no-print">
            <div className="flex items-center gap-2 text-[#44403C] min-w-0">
              <Globe className="h-3.5 w-3.5 text-[#14532D] shrink-0" />
              <span className="font-medium text-[#1C1917]">Published semantic URL:</span>
              <code className="truncate font-mono text-[11px] text-[#57534E]">{shareUrl}</code>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
              >
                {copiedShareLink ? <Check className="h-3 w-3 text-[#14532D]" /> : <Copy className="h-3 w-3" />}
                {copiedShareLink ? 'Copied' : 'Copy Link'}
              </button>
              <a
                href={`/p/${project.shareId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] px-2.5 py-1 text-xs font-medium text-[#9A3412] hover:bg-[#F7F4EE]"
              >
                <ExternalLink className="h-3 w-3" />
                Open Semantic HTML
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
