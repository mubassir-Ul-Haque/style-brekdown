import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  MessageSquarePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AnnotationItem,
  BreakdownStep,
  CropBox,
  ReferenceImage,
} from '../types/breakdown';
import { AnnotationCanvas } from './AnnotationCanvas';

interface StepBreakdownSectionProps {
  steps: BreakdownStep[];
  images: ReferenceImage[];
  isReadOnly: boolean;
  onUpdateStep: (stepId: string, patch: Partial<BreakdownStep>) => void;
  onAddStep: () => void;
  onDeleteStep: (stepId: string) => void;
  onMoveStep: (stepId: string, direction: 'up' | 'down') => void;
  onAttachUploadedImageToStep: (stepId: string, file: File) => Promise<void>;
  onUpdateAnnotations: (imageId: string, annotations: AnnotationItem[]) => void;
  onExtractCrop: (
    parentImage: ReferenceImage,
    cropBox: CropBox,
    label: string,
    dataUrl: string,
    targetStepId?: string
  ) => Promise<void>;
  onReplaceImageFile: (imageId: string, file: File) => Promise<void>;
  onDuplicateImage: (imageId: string, targetStepId?: string) => void;
  onDeleteImageFromStep: (imageId: string, stepId?: string) => void;
  onMoveImageToStep: (imageId: string, fromStepId: string, toStepId: string) => void;
  onUpdateImageScale: (imageId: string, scale: number) => void;
}

export const StepBreakdownSection: React.FC<StepBreakdownSectionProps> = ({
  steps,
  images,
  isReadOnly,
  onUpdateStep,
  onAddStep,
  onDeleteStep,
  onMoveStep,
  onAttachUploadedImageToStep,
  onUpdateAnnotations,
  onExtractCrop,
  onReplaceImageFile,
  onDuplicateImage,
  onDeleteImageFromStep,
  onMoveImageToStep,
  onUpdateImageScale,
}) => {
  const imageById = new Map(images.map((i) => [i.id, i]));
  const attachInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const sortedSteps = [...steps].sort((a, b) => a.orderIndex - b.orderIndex);

  return (
    <section id="breakdown" className="scroll-mt-16 border-b border-[#E5E0D8] bg-[#FBF9F5]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78716C]">
              03 · Visual Explanation Document
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] md:text-3xl">
              Step-by-Step Script & Image Breakdown
            </h2>
          </div>

          {!isReadOnly && (
            <button
              type="button"
              onClick={onAddStep}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F3EFE6] transition-colors cursor-pointer no-print"
            >
              <Plus className="h-3.5 w-3.5 text-[#9A3412]" />
              Add Breakdown Step
            </button>
          )}
        </div>

        {sortedSteps.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-serif text-lg text-[#44403C]">
              No breakdown steps yet.
            </p>
            <p className="mt-1 text-sm text-[#78716C]">
              Paste a video script and upload screenshots above to generate your visual breakdown.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E0D8]">
            {sortedSteps.map((step, idx) => {
              const stepImages = step.imageIds
                .map((id) => imageById.get(id))
                .filter((img): img is ReferenceImage => Boolean(img));

              return (
                <article
                  key={step.id}
                  className="py-12 first:pt-8"
                  data-testid={`breakdown-step-${step.id}`}
                >
                  {/* Step Index & Controls Header */}
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] tabular-nums">
                      <span className="font-mono font-semibold text-[#9A3412]">
                        Step {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {step.matchConfidence === 'high'
                          ? 'High-confidence match'
                          : step.matchConfidence === 'medium'
                            ? 'Medium-confidence match'
                            : step.matchConfidence === 'uncertain'
                              ? 'Uncertain match — review recommended'
                              : 'Manual curation'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{stepImages.length} visual{stepImages.length === 1 ? '' : 's'}</span>
                    </div>

                    {!isReadOnly && (
                      <div className="flex items-center gap-1.5 no-print">
                        <button
                          type="button"
                          aria-label={`Move step ${idx + 1} up`}
                          disabled={idx === 0}
                          onClick={() => onMoveStep(step.id, 'up')}
                          className="rounded border border-[#D6CEBE] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move step ${idx + 1} down`}
                          disabled={idx === sortedSteps.length - 1}
                          onClick={() => onMoveStep(step.id, 'down')}
                          className="rounded border border-[#D6CEBE] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => attachInputRefs.current[step.id]?.click()}
                          className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                        >
                          <ImagePlus className="h-3.5 w-3.5 text-[#9A3412]" />
                          Attach Image
                        </button>
                        <input
                          ref={(el) => {
                            attachInputRefs.current[step.id] = el;
                          }}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              onAttachUploadedImageToStep(step.id, e.target.files[0]);
                              e.target.value = '';
                            }
                          }}
                        />
                        <button
                          type="button"
                          aria-label={`Delete step ${step.topicTitle}`}
                          onClick={() => onDeleteStep(step.id)}
                          className="rounded border border-[#9A3412]/30 bg-[#FFFFFF] p-1.5 text-[#9A3412] hover:bg-[#9A3412]/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Two-Column Editorial Split */}
                  <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
                    {/* LEFT / MAIN AREA: Visual References & Annotation Studio */}
                    <div className="lg:col-span-7 min-w-0 space-y-8">
                      {stepImages.length === 0 ? (
                        <div className="rounded-md border border-dashed border-[#D6CEBE] bg-[#F7F4EE] p-8 text-center">
                          <p className="text-sm text-[#57534E]">
                            No reference image assigned to this step yet.
                          </p>
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() => attachInputRefs.current[step.id]?.click()}
                              className="mt-3 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                            >
                              Upload Reference Image
                            </button>
                          )}
                        </div>
                      ) : (
                        stepImages.map((img) => (
                          <div key={img.id} className="space-y-3">
                            <AnnotationCanvas
                              image={img}
                              allImages={images}
                              steps={sortedSteps}
                              currentStepId={step.id}
                              isReadOnly={isReadOnly}
                              onUpdateAnnotations={onUpdateAnnotations}
                              onExtractCrop={(parent, box, label, dataUrl) =>
                                onExtractCrop(parent, box, label, dataUrl, step.id)
                              }
                              onReplaceImageFile={onReplaceImageFile}
                              onDuplicateImage={onDuplicateImage}
                              onDeleteImageFromStep={onDeleteImageFromStep}
                              onMoveImageToStep={onMoveImageToStep}
                              onUpdateImageScale={onUpdateImageScale}
                            />
                            {/* Grounded Image Analysis Summary */}
                            <div className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3.5 text-xs text-[#44403C] space-y-1.5">
                              <p>
                                <strong className="text-[#1C1917]">Visible Subject:</strong>{' '}
                                {img.analysis.mainSubject || img.analysis.visibleContent}
                              </p>
                              {img.analysis.viewerAttention && (
                                <p>
                                  <strong className="text-[#1C1917]">Viewer Focus:</strong>{' '}
                                  {img.analysis.viewerAttention}
                                </p>
                              )}
                              {img.analysis.uncertainOrUnclear && (
                                <p className="text-[#9A3412]">
                                  <strong>Uncertain / Flagged:</strong>{' '}
                                  {img.analysis.uncertainOrUnclear}
                                </p>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {/* RIGHT / SIDE AREA: Structured Explanation & Editing Instructions */}
                    <div className="lg:col-span-5 min-w-0 space-y-5">
                      {/* Topic Title & Subtopic */}
                      <div>
                        {isReadOnly ? (
                          <>
                            <h3 className="font-serif text-2xl font-semibold text-[#1C1917] text-balance">
                              {step.topicTitle}
                            </h3>
                            {step.subtopic && (
                              <p className="mt-1 text-sm text-[#78716C]">{step.subtopic}</p>
                            )}
                          </>
                        ) : (
                          <div className="space-y-2">
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                              Topic / Step Title
                              <textarea
                                rows={2}
                                value={step.topicTitle}
                                onChange={(e) =>
                                  onUpdateStep(step.id, { topicTitle: e.target.value })
                                }
                                className="mt-1 w-full resize-none rounded border border-[#E5E0D8] bg-[#FFFFFF] px-3 py-2 font-serif text-lg leading-snug font-semibold text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                              />
                            </label>
                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                              Subtopic
                              <input
                                type="text"
                                value={step.subtopic}
                                onChange={(e) =>
                                  onUpdateStep(step.id, { subtopic: e.target.value })
                                }
                                className="mt-1 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                              />
                            </label>
                          </div>
                        )}
                      </div>

                      {/* Main Explanation */}
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                          Main Explanation (Speaker Intent)
                        </h4>
                        {isReadOnly ? (
                          <p className="mt-1.5 text-sm leading-relaxed text-[#1C1917]">
                            {step.mainExplanation}
                          </p>
                        ) : (
                          <textarea
                            aria-label="Main explanation"
                            rows={4}
                            value={step.mainExplanation}
                            onChange={(e) =>
                              onUpdateStep(step.id, { mainExplanation: e.target.value })
                            }
                            className="mt-1.5 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2.5 text-sm leading-relaxed text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Image Explanation */}
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                          Image Explanation
                        </h4>
                        {isReadOnly ? (
                          <p className="mt-1.5 text-sm leading-relaxed text-[#44403C]">
                            {step.imageExplanation}
                          </p>
                        ) : (
                          <textarea
                            aria-label="Image explanation"
                            rows={3}
                            value={step.imageExplanation}
                            onChange={(e) =>
                              onUpdateStep(step.id, { imageExplanation: e.target.value })
                            }
                            className="mt-1.5 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2.5 text-sm leading-relaxed text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Visual Breakdown */}
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                          Visual Breakdown (Elements, Type, Layout)
                        </h4>
                        {isReadOnly ? (
                          <p className="mt-1.5 text-sm leading-relaxed text-[#44403C]">
                            {step.visualBreakdown}
                          </p>
                        ) : (
                          <textarea
                            aria-label="Visual breakdown"
                            rows={3}
                            value={step.visualBreakdown}
                            onChange={(e) =>
                              onUpdateStep(step.id, { visualBreakdown: e.target.value })
                            }
                            className="mt-1.5 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2.5 text-sm leading-relaxed text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Editing Instructions */}
                      <div className="rounded-md border border-[#E5E0D8] bg-[#F7F4EE] p-4">
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#9A3412]">
                          Practical Editing Instructions
                        </h4>
                        {isReadOnly ? (
                          <p className="mt-1.5 text-sm leading-relaxed text-[#1C1917]">
                            {step.editingInstructions}
                          </p>
                        ) : (
                          <textarea
                            aria-label="Editing instructions"
                            rows={3}
                            value={step.editingInstructions}
                            onChange={(e) =>
                              onUpdateStep(step.id, { editingInstructions: e.target.value })
                            }
                            className="mt-1.5 w-full rounded border border-[#D6CEBE] bg-[#FFFFFF] p-2.5 text-sm leading-relaxed text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Relevant Script Excerpt */}
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                          Relevant Script Excerpt
                        </h4>
                        {isReadOnly ? (
                          <blockquote className="mt-1.5 rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3.5 font-serif text-sm italic leading-relaxed text-[#44403C]">
                            "{step.relevantScriptExcerpt}"
                          </blockquote>
                        ) : (
                          <textarea
                            aria-label="Relevant script excerpt"
                            rows={3}
                            value={step.relevantScriptExcerpt}
                            onChange={(e) =>
                              onUpdateStep(step.id, { relevantScriptExcerpt: e.target.value })
                            }
                            className="mt-1.5 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2.5 font-serif text-sm italic leading-relaxed text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Important Details */}
                      <div>
                        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                          Important Details
                        </h4>
                        {isReadOnly ? (
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-[#44403C]">
                            {step.importantDetails.map((d, i) => (
                              <li key={i}>{d}</li>
                            ))}
                          </ul>
                        ) : (
                          <textarea
                            aria-label="Important details (one per line)"
                            rows={3}
                            value={step.importantDetails.join('\n')}
                            onChange={(e) =>
                              onUpdateStep(step.id, {
                                importantDetails: e.target.value
                                  .split('\n')
                                  .map((line) => line.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="One key detail per line..."
                            className="mt-1.5 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2.5 text-xs leading-relaxed text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {/* Additional Notes & Extra Explanations */}
                      {(!isReadOnly || step.notes || step.extraExplanations.length > 0) && (
                        <div className="space-y-3 border-t border-[#E5E0D8] pt-4">
                          {step.extraExplanations.map((ex, exIdx) => (
                            <div
                              key={ex.id}
                              className="rounded border border-[#E5E0D8] bg-[#FFFFFF] p-3 space-y-1.5"
                            >
                              {isReadOnly ? (
                                <>
                                  <h5 className="text-xs font-semibold text-[#1C1917]">
                                    {ex.title}
                                  </h5>
                                  <p className="text-xs leading-relaxed text-[#44403C]">
                                    {ex.body}
                                  </p>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center justify-between gap-2">
                                    <input
                                      type="text"
                                      value={ex.title}
                                      onChange={(e) => {
                                        const next = [...step.extraExplanations];
                                        next[exIdx] = { ...ex, title: e.target.value };
                                        onUpdateStep(step.id, { extraExplanations: next });
                                      }}
                                      placeholder="Additional explanation heading..."
                                      className="w-full text-xs font-semibold text-[#1C1917] border-b border-[#E5E0D8] pb-1 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateStep(step.id, {
                                          extraExplanations: step.extraExplanations.filter(
                                            (item) => item.id !== ex.id
                                          ),
                                        })
                                      }
                                      className="text-[#9A3412] hover:opacity-75 cursor-pointer"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                  <textarea
                                    rows={2}
                                    value={ex.body}
                                    onChange={(e) => {
                                      const next = [...step.extraExplanations];
                                      next[exIdx] = { ...ex, body: e.target.value };
                                      onUpdateStep(step.id, { extraExplanations: next });
                                    }}
                                    className="w-full text-xs leading-relaxed text-[#44403C] focus:outline-none"
                                  />
                                </>
                              )}
                            </div>
                          ))}

                          {!isReadOnly && (
                            <div className="flex flex-col gap-2">
                              <label className="text-[11px] font-semibold uppercase tracking-wider text-[#78716C]">
                                Editor Notes
                                <textarea
                                  rows={2}
                                  value={step.notes}
                                  onChange={(e) =>
                                    onUpdateStep(step.id, { notes: e.target.value })
                                  }
                                  placeholder="Add personal research notes or revision reminders..."
                                  className="mt-1 w-full rounded border border-[#E5E0D8] bg-[#FFFFFF] p-2 text-xs text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateStep(step.id, {
                                    extraExplanations: [
                                      ...step.extraExplanations,
                                      {
                                        id: `ex-${Date.now()}`,
                                        title: 'Additional Context',
                                        body: '',
                                      },
                                    ],
                                  })
                                }
                                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#9A3412] hover:underline cursor-pointer"
                              >
                                <MessageSquarePlus className="h-3.5 w-3.5" />
                                Add Extra Explanation Block
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
