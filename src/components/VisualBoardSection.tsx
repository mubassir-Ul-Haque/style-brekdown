import React, { useEffect, useState } from 'react';
import { Download, Image as ImageIcon, Loader2, RefreshCw } from 'lucide-react';
import type { BreakdownProject } from '../types/breakdown';
import {
  stageServerDownloadTicket,
  triggerDownloadBlob,
  triggerUrlDownload,
} from '../utils/canvasExport';
import { renderProjectMasterBoardBlob } from '../utils/masterBoardExport';
import { slugify } from '../utils/annotationMath';
import {
  BLUEPRINT_BOARD_URL,
  CATEGORY_MASTER_BOARD_SPECS,
} from '../data/extendedInspiration';

interface VisualBoardSectionProps {
  project: BreakdownProject;
}

type BoardPresetId =
  | 'overview'
  | 'color-typography'
  | 'hooks-subtitles'
  | 'broll-animations'
  | 'blueprint';

export const VisualBoardSection: React.FC<VisualBoardSectionProps> = ({ project }) => {
  const [boardMode, setBoardMode] = useState<BoardPresetId>('overview');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadReadyUrl, setDownloadReadyUrl] = useState<string | null>(null);

  const activeCategorySpec = CATEGORY_MASTER_BOARD_SPECS.find((c) => c.id === boardMode);

  const buildLiveBoard = async (autoDownload = false, targetMode: BoardPresetId = boardMode) => {
    if (targetMode === 'blueprint') return;
    setIsGenerating(true);
    try {
      const spec = CATEGORY_MASTER_BOARD_SPECS.find((c) => c.id === targetMode);
      const blob = await renderProjectMasterBoardBlob(
        project,
        spec
          ? {
              badgeLabel: `CATEGORY MASTER BOARD · ${spec.categoryTag.toUpperCase()}`,
              boardTitle: spec.title,
              boardSubtitle: spec.subtitle,
              imageIds: spec.imageIds,
              ruleCategoryIds: spec.ruleCategoryIds,
            }
          : undefined
      );

      const localObjUrl = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
        return localObjUrl;
      });

      const filename = `${slugify(project.title || 'visual-breakdown')}-${targetMode}-board.png`;
      if (autoDownload) {
        const ticketUrl = await stageServerDownloadTicket(blob, filename);
        if (ticketUrl) {
          setDownloadReadyUrl(ticketUrl);
          triggerUrlDownload(ticketUrl, filename);
        } else {
          triggerDownloadBlob(blob, filename);
        }
      }
    } finally {
      setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (boardMode !== 'blueprint') {
      buildLiveBoard(false, boardMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardMode, project.id, project.steps.length, project.images.length, project.designRules.length]);

  const activeImageSrc =
    boardMode === 'blueprint' ? BLUEPRINT_BOARD_URL : previewUrl || BLUEPRINT_BOARD_URL;
  const activeDownloadFilename =
    boardMode === 'blueprint'
      ? '4-pillar-style-blueprint.jpg'
      : `${slugify(project.title || 'visual-breakdown')}-${boardMode}-board.png`;

  const handleDownloadActiveBoard = async () => {
    if (boardMode !== 'blueprint') {
      await buildLiveBoard(true, boardMode);
      return;
    }

    try {
      const resp = await fetch(BLUEPRINT_BOARD_URL);
      const blob = await resp.blob();
      const ticketUrl = await stageServerDownloadTicket(blob, activeDownloadFilename);
      if (ticketUrl) {
        setDownloadReadyUrl(ticketUrl);
        triggerUrlDownload(ticketUrl, activeDownloadFilename);
      } else {
        triggerDownloadBlob(blob, activeDownloadFilename);
      }
    } catch {
      triggerUrlDownload(BLUEPRINT_BOARD_URL, activeDownloadFilename);
    }
  };

  return (
    <section id="visual-board" className="scroll-mt-24">
      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#E5E0D8] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9A3412]">
                Single-Image Export For AI · Multi-Board Architecture
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#1C1917]">
                Visual Master Boards & 4-Pillar Style Blueprint
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
                Generate high-resolution visual boards compiled directly from your provided training
                frames and design rules, or inspect the 4-Pillar Style Blueprint—both included in
                published view.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              {boardMode !== 'blueprint' && (
                <button
                  type="button"
                  onClick={() => buildLiveBoard(false, boardMode)}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F5F4F0] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
                  Refresh Board
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadActiveBoard}
                disabled={isGenerating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1917] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#292524] disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download Master Image
              </button>
            </div>
          </div>

          {/* Board Selector Tabs */}
          <div
            role="tablist"
            aria-label="Visual board presets"
            className="mt-5 flex flex-wrap gap-2 no-print"
          >
            {[
              { id: 'overview', label: 'Master Overview Board' },
              { id: 'color-typography', label: 'Board 01 · Color & Typography' },
              { id: 'hooks-subtitles', label: 'Board 02 · Hooks & Subtitles' },
              { id: 'broll-animations', label: 'Board 03 · B-Roll & 4 Archetypes' },
              { id: 'blueprint', label: '4-Pillar Style Blueprint' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={boardMode === tab.id}
                onClick={() => setBoardMode(tab.id as BoardPresetId)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  boardMode === tab.id
                    ? 'bg-[#9A3412] text-[#FFFFFF] shadow-xs'
                    : 'border border-[#E5E0D8] bg-[#F8F7F4] text-[#44403C] hover:bg-[#EFECE6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeCategorySpec && (
            <p className="mt-3 text-xs text-[#57534E]">{activeCategorySpec.subtitle}</p>
          )}

          {downloadReadyUrl && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#14532D]/30 bg-[#14532D]/10 px-4 py-2.5 text-xs text-[#14532D] no-print">
              <span className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 shrink-0" />
                Master board image ready for download.
              </span>
              <a
                href={downloadReadyUrl}
                download={activeDownloadFilename}
                className="font-semibold underline hover:no-underline"
              >
                Save {activeDownloadFilename}
              </a>
            </div>
          )}

          <div className="mt-5 overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#15110E]">
            <img
              src={activeImageSrc}
              alt={
                boardMode === 'blueprint'
                  ? 'Four-pillar viral talking-head visual style blueprint'
                  : `${project.title} ${boardMode} visual breakdown board`
              }
              referrerPolicy="no-referrer"
              className="block w-full h-auto"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
