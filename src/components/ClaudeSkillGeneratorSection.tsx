import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  CheckCircle2,
  Download,
  FileArchive,
  FileCode2,
  FileJson,
  FolderTree,
  Loader2,
  XCircle,
} from 'lucide-react';
import type { BreakdownProject, SkillConfig } from '../types/breakdown';
import { generateClaudeSkillPackage } from '../utils/claudeSkill';
import {
  renderAnnotatedImageBlob,
  stageServerDownloadTicket,
  triggerDownloadBlob,
  triggerUrlDownload,
} from '../utils/canvasExport';
import { renderProjectMasterBoardBlob } from '../utils/masterBoardExport';

interface ClaudeSkillGeneratorSectionProps {
  project: BreakdownProject;
  isReadOnly: boolean;
  onUpdateSkillConfig: (patch: Partial<SkillConfig>) => void;
}

async function fetchWithTimeout(url: string, timeoutMs = 5000): Promise<Blob | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return null;
    return await resp.blob();
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export const ClaudeSkillGeneratorSection: React.FC<ClaudeSkillGeneratorSectionProps> = ({
  project,
  isReadOnly,
  onUpdateSkillConfig,
}) => {
  const pkg = useMemo(() => generateClaudeSkillPackage(project), [project]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('SKILL.md');
  const [isPackagingZip, setIsPackagingZip] = useState(false);
  const [packagingProgress, setPackagingProgress] = useState<string>('');
  const [zipError, setZipError] = useState<string | null>(null);
  const [readyDownload, setReadyDownload] = useState<{
    url: string;
    filename: string;
    sizeLabel: string;
    fileCount: number;
  } | null>(null);

  const selectedFile =
    pkg.files.find((f) => f.path === selectedFilePath) || pkg.files[0];

  const allChecksPassed = pkg.validationChecks.every((c) => c.passed);

  const handleDownloadSingleFile = (path: string, content: string) => {
    const filename = path.split('/').pop() || 'SKILL.md';
    triggerDownloadBlob(new Blob([content], { type: 'text/markdown;charset=utf-8' }), filename);
  };

  const handleDownloadJsonKnowledgeBase = () => {
    const payload = {
      skillConfig: project.skillConfig,
      categories: project.designCategories,
      designRules: project.designRules,
      assetMappings: pkg.assetMappings,
      validationChecks: pkg.validationChecks,
    };
    triggerDownloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
      `${pkg.rootFolder}-knowledge-base.json`
    );
  };

  const finalizeZipDownload = async (zipBlob: Blob, filename: string, fileCount: number) => {
    const ticketUrl = await stageServerDownloadTicket(zipBlob, filename);
    const sizeMb = zipBlob.size / (1024 * 1024);
    const sizeLabel =
      sizeMb >= 1 ? `${sizeMb.toFixed(1)} MB` : `${Math.max(1, Math.round(zipBlob.size / 1024))} KB`;

    if (ticketUrl) {
      setReadyDownload({ url: ticketUrl, filename, sizeLabel, fileCount });
      triggerUrlDownload(ticketUrl, filename);
    } else {
      const objectUrl = URL.createObjectURL(zipBlob);
      setReadyDownload({ url: objectUrl, filename, sizeLabel, fileCount });
      triggerDownloadBlob(zipBlob, filename);
    }
  };

  const handleDownloadMarkdownOnlyZip = async () => {
    setZipError(null);
    setReadyDownload(null);
    setIsPackagingZip(true);
    setPackagingProgress('Packaging Markdown files...');
    try {
      const zip = new JSZip();
      const root = zip.folder(pkg.rootFolder);
      if (!root) return;
      for (const file of pkg.files) {
        root.file(file.path, file.content);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      await finalizeZipDownload(zipBlob, `${pkg.rootFolder}-markdown.zip`, pkg.files.length);
    } catch (err: any) {
      setZipError(err?.message || 'Failed to package Markdown skill.');
    } finally {
      setIsPackagingZip(false);
      setPackagingProgress('');
    }
  };

  const handleDownloadSkillZip = async () => {
    setZipError(null);
    setReadyDownload(null);
    setIsPackagingZip(true);
    setPackagingProgress('Preparing Markdown documents...');

    try {
      const zip = new JSZip();
      const root = zip.folder(pkg.rootFolder);
      if (!root) throw new Error('Could not initialize ZIP archive.');

      let totalFiles = 0;
      for (const file of pkg.files) {
        root.file(file.path, file.content);
        totalFiles += 1;
      }

      // Include Single-Image Visual Architecture Board inside the skill package
      try {
        setPackagingProgress('Rendering visual architecture board...');
        const boardBlob = await renderProjectMasterBoardBlob(project);
        root.file('assets/visual-system-board.png', boardBlob);
        totalFiles += 1;
      } catch {
        // Non-fatal if canvas unavailable
      }

      const imageById = new Map(project.images.map((i) => [i.id, i]));
      const totalAssets = pkg.assetMappings.length;
      const BATCH_SIZE = 4;

      for (let i = 0; i < totalAssets; i += BATCH_SIZE) {
        const batch = pkg.assetMappings.slice(i, i + BATCH_SIZE);
        setPackagingProgress(
          `Packaging assets (${Math.min(i + batch.length, totalAssets)}/${totalAssets})...`
        );

        await Promise.all(
          batch.map(async (mapping) => {
            const [origBlob, annotatedBlob] = await Promise.all([
              fetchWithTimeout(mapping.sourceUrl, 5000),
              (async () => {
                const img = imageById.get(mapping.imageId);
                if (!img) return null;
                try {
                  return await renderAnnotatedImageBlob(img);
                } catch {
                  return null;
                }
              })(),
            ]);

            if (origBlob) {
              root.file(mapping.originalPath, origBlob);
              totalFiles += 1;
            }
            if (annotatedBlob) {
              root.file(mapping.annotatedPath, annotatedBlob);
              totalFiles += 1;
            }
          })
        );
      }

      setPackagingProgress('Finalizing ZIP archive...');
      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'STORE',
      });
      await finalizeZipDownload(zipBlob, `${pkg.rootFolder}.zip`, totalFiles);
    } catch (err: any) {
      setZipError(err?.message || 'Unable to package Claude Skill ZIP.');
    } finally {
      setIsPackagingZip(false);
      setPackagingProgress('');
    }
  };

  return (
    <section id="claude-skill" className="scroll-mt-16 bg-[#F7F4EE]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78716C]">
              06 · Claude Skill Package & Validator
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] md:text-3xl">
              Generate Claude Skill Package
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
              Compiles your visual breakdown, design rule library, master visual board, and
              annotated assets into a validated Claude-compatible Skill ZIP.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 no-print">
            <button
              type="button"
              onClick={handleDownloadJsonKnowledgeBase}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5 text-[#57534E]" />
              JSON Knowledge Base
            </button>
            <button
              type="button"
              disabled={isPackagingZip}
              onClick={handleDownloadMarkdownOnlyZip}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] disabled:opacity-50 cursor-pointer"
            >
              <FileArchive className="h-3.5 w-3.5 text-[#57534E]" />
              Markdown Only (.zip)
            </button>
            <button
              type="button"
              disabled={isPackagingZip}
              onClick={handleDownloadSkillZip}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#9A3412] px-4 py-2 text-xs font-semibold text-[#FBF9F5] hover:bg-[#7C2D12] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isPackagingZip ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              {isPackagingZip ? packagingProgress || 'Packaging Skill ZIP...' : 'Download Claude Skill (.zip)'}
            </button>
          </div>
        </div>

        {/* Ready Download Banner (guarantees download works inside any iframe) */}
        {readyDownload && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#14532D]/30 bg-[#14532D]/10 px-4 py-3 text-xs text-[#14532D] no-print">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                <strong>{readyDownload.filename}</strong> is ready ({readyDownload.sizeLabel} ·{' '}
                {readyDownload.fileCount} files). If your browser did not save it automatically:
              </span>
            </div>
            <a
              href={readyDownload.url}
              download={readyDownload.filename}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#14532D] px-3 py-1.5 font-semibold text-[#FBF9F5] hover:bg-[#14532D]/90"
            >
              <Download className="h-3.5 w-3.5" />
              Save ZIP File
            </a>
          </div>
        )}

        {zipError && (
          <div className="mt-4 rounded-md border border-[#9A3412]/30 bg-[#9A3412]/10 px-4 py-3 text-xs text-[#9A3412]">
            {zipError}
          </div>
        )}

        {/* Skill Configuration & Validation Summary */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 min-w-0 space-y-5">
            {!isReadOnly && (
              <div className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Skill Metadata & Philosophy
                </h3>
                <label className="block text-xs text-[#57534E]">
                  Skill Folder Slug
                  <input
                    type="text"
                    value={project.skillConfig.skillSlug}
                    onChange={(e) => onUpdateSkillConfig({ skillSlug: e.target.value })}
                    className="mt-1 w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 font-mono text-xs text-[#1C1917]"
                  />
                </label>
                <label className="block text-xs text-[#57534E]">
                  Skill Description
                  <textarea
                    rows={2}
                    value={project.skillConfig.skillDescription}
                    onChange={(e) => onUpdateSkillConfig({ skillDescription: e.target.value })}
                    className="mt-1 w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] p-2 text-xs text-[#1C1917]"
                  />
                </label>
                <label className="block text-xs text-[#57534E]">
                  Core Design Philosophy
                  <textarea
                    rows={3}
                    value={project.skillConfig.corePhilosophy}
                    onChange={(e) => onUpdateSkillConfig({ corePhilosophy: e.target.value })}
                    className="mt-1 w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] p-2 text-xs text-[#1C1917]"
                  />
                </label>
              </div>
            )}

            {/* Automated Validation Report */}
            <div className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Skill Package Validation
                </h3>
                <span
                  className={`text-xs font-semibold ${
                    allChecksPassed ? 'text-[#14532D]' : 'text-[#9A3412]'
                  }`}
                >
                  {allChecksPassed ? 'All Checks Passed' : 'Needs Review'}
                </span>
              </div>
              <ul className="divide-y divide-[#E5E0D8] text-xs">
                {pkg.validationChecks.map((check) => (
                  <li key={check.id} className="py-2.5 flex items-start gap-2.5">
                    {check.passed ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9A3412]" />
                    )}
                    <div>
                      <p className="font-semibold text-[#1C1917]">{check.label}</p>
                      <p className="mt-0.5 text-[#57534E]">{check.details}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Package File Tree */}
            <div className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                <FolderTree className="h-3.5 w-3.5" />
                <span>{pkg.rootFolder}/</span>
              </div>
              <div className="space-y-1">
                {pkg.files.map((file) => (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedFilePath(file.path)}
                    className={`flex w-full items-center justify-between rounded px-2.5 py-1.5 text-left font-mono text-xs transition-colors cursor-pointer ${
                      selectedFile.path === file.path
                        ? 'bg-[#9A3412]/10 font-semibold text-[#9A3412]'
                        : 'text-[#44403C] hover:bg-[#F7F4EE]'
                    }`}
                  >
                    <span className="truncate">{file.path}</span>
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  </button>
                ))}
                <div className="pt-2 border-t border-[#E5E0D8] text-[11px] font-mono text-[#78716C] space-y-1">
                  <p>assets/visual-system-board.png (1 master AI board)</p>
                  <p>assets/original-references/ ({pkg.assetMappings.length} files)</p>
                  <p>assets/annotated-examples/ ({pkg.assetMappings.length} files)</p>
                </div>
              </div>
            </div>
          </div>

          {/* Markdown Previewer */}
          <div className="lg:col-span-7 min-w-0">
            <div className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D8] bg-[#FBF9F5] px-4 py-3">
                <span className="truncate font-mono text-xs font-semibold text-[#1C1917]">
                  {pkg.rootFolder}/{selectedFile.path}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadSingleFile(selectedFile.path, selectedFile.content)
                  }
                  className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  Download Markdown
                </button>
              </div>
              <pre className="max-h-[680px] overflow-auto p-5 font-mono text-xs leading-relaxed text-[#1C1917] whitespace-pre-wrap break-words">
                {selectedFile.content}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
