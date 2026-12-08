import React from 'react';
import { AlertCircle, ArrowRight, PlusCircle, Sparkles, Trash2 } from 'lucide-react';
import type {
  BreakdownStep,
  ReferenceImage,
  UnassignedImageEntry,
} from '../types/breakdown';

interface UnassignedReferencesSectionProps {
  images: ReferenceImage[];
  steps: BreakdownStep[];
  unassignedEntries: UnassignedImageEntry[];
  isReadOnly: boolean;
  isAnalyzing: boolean;
  onAssignToStep: (imageId: string, stepId: string) => void;
  onCreateStepFromImage: (imageId: string) => void;
  onDeleteUnassignedImage: (imageId: string) => void;
  onAnalyzeAdditionalImages: () => Promise<void>;
}

export const UnassignedReferencesSection: React.FC<UnassignedReferencesSectionProps> = ({
  images,
  steps,
  unassignedEntries,
  isReadOnly,
  isAnalyzing,
  onAssignToStep,
  onCreateStepFromImage,
  onDeleteUnassignedImage,
  onAnalyzeAdditionalImages,
}) => {
  const assignedIds = new Set(steps.flatMap((s) => s.imageIds));
  const unassignedImages = images.filter((img) => !assignedIds.has(img.id));
  const entryMap = new Map(unassignedEntries.map((e) => [e.imageId, e]));

  const additionalUnanalyzed = unassignedImages.filter((i) => i.isAdditionalReference);

  if (unassignedImages.length === 0 && isReadOnly) {
    return null;
  }

  return (
    <section id="unassigned" className="scroll-mt-16 border-b border-[#E5E0D8] bg-[#F7F4EE]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78716C]">
              04 · Unassigned & Additional References
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]">
              Unassigned Images & New Additions ({unassignedImages.length})
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Images that could not be matched with high confidence, or newly uploaded references
              awaiting attachment without altering existing edits.
            </p>
          </div>

          {!isReadOnly && additionalUnanalyzed.length > 0 && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onAnalyzeAdditionalImages}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#172554] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Analyze {additionalUnanalyzed.length} New Reference{additionalUnanalyzed.length > 1 ? 's' : ''} Only
            </button>
          )}
        </div>

        {unassignedImages.length === 0 ? (
          <div className="mt-6 rounded-md border border-[#E5E0D8] bg-[#FFFFFF] px-6 py-8 text-center text-sm text-[#57534E]">
            All uploaded reference images are currently assigned to breakdown steps. Use{' '}
            <strong className="text-[#1C1917]">Add Reference Images</strong> in the Input bar
            above to append more visuals at any time.
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {unassignedImages.map((img) => {
              const entry = entryMap.get(img.id);
              return (
                <div
                  key={img.id}
                  className="flex flex-col justify-between rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-4 space-y-3"
                >
                  <div>
                    <div className="aspect-video overflow-hidden rounded bg-[#1C1917]">
                      <img
                        src={img.url}
                        alt={img.filename}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span className="truncate font-mono font-medium text-[#1C1917]">
                        {img.filename}
                      </span>
                      <span className="shrink-0 text-[#9A3412] font-medium">
                        {img.isAdditionalReference ? 'Additional Reference' : 'Unassigned'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                      {img.analysis.mainSubject || img.analysis.visibleContent || 'Pending vision inspection.'}
                    </p>
                    {entry?.uncertaintyReason && (
                      <p className="mt-2 flex items-start gap-1.5 text-xs text-[#9A3412]">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{entry.uncertaintyReason}</span>
                      </p>
                    )}
                  </div>

                  {!isReadOnly && (
                    <div className="space-y-2 border-t border-[#E5E0D8] pt-3">
                      {steps.length > 0 && (
                        <select
                          aria-label={`Assign ${img.filename} to step`}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) onAssignToStep(img.id, e.target.value);
                          }}
                          className="w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 py-1.5 text-xs text-[#1C1917]"
                        >
                          <option value="">Attach to existing step...</option>
                          {steps.map((s) => (
                            <option key={s.id} value={s.id}>
                              Step {s.orderIndex + 1}: {s.topicTitle}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onCreateStepFromImage(img.id)}
                          className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5 text-[#9A3412]" />
                          New Step
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete unassigned image ${img.filename}`}
                          onClick={() => onDeleteUnassignedImage(img.id)}
                          className="rounded border border-[#9A3412]/30 p-1.5 text-[#9A3412] hover:bg-[#9A3412]/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
