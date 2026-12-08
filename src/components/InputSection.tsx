import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ReferenceImage } from '../types/breakdown';

interface InputSectionProps {
  scriptText: string;
  images: ReferenceImage[];
  isAnalyzing: boolean;
  analysisProgress: string;
  errorMessage: string | null;
  hasExistingBreakdown: boolean;
  onChangeScript: (text: string) => void;
  onUploadFiles: (files: FileList | File[], asAdditional: boolean) => Promise<void>;
  onReplaceImageFile: (imageId: string, file: File) => Promise<void>;
  onRemoveImage: (imageId: string) => void;
  onReorderImage: (imageId: string, direction: 'left' | 'right') => void;
  onRunFullAnalysis: () => Promise<void>;
  onAnalyzeNewImagesOnly: () => Promise<void>;
  onLoadSampleInput: () => void;
}

export const InputSection: React.FC<InputSectionProps> = ({
  scriptText,
  images,
  isAnalyzing,
  analysisProgress,
  errorMessage,
  hasExistingBreakdown,
  onChangeScript,
  onUploadFiles,
  onReplaceImageFile,
  onRemoveImage,
  onReorderImage,
  onRunFullAnalysis,
  onAnalyzeNewImagesOnly,
  onLoadSampleInput,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isExpanded, setIsExpanded] = useState(!hasExistingBreakdown);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const addMoreInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const pendingAdditionalCount = images.filter((i) => i.isAdditionalReference).length;

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onUploadFiles(e.dataTransfer.files, hasExistingBreakdown);
    }
  };

  return (
    <section id="input" className="scroll-mt-16 border-b border-[#E5E0D8] bg-[#FBF9F5] no-print">
      <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78716C]">
              01 · Source Material & Ingestion
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]">
              Script & Reference Screenshots
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => addMoreInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5 text-[#9A3412]" />
              Add Reference Images
            </button>
            <input
              ref={addMoreInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  onUploadFiles(e.target.files, hasExistingBreakdown);
                  setIsExpanded(true);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              className="rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer"
            >
              {isExpanded ? 'Collapse Input Panel' : 'Expand Script & Images'}
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Script Input */}
            <div className="lg:col-span-6 min-w-0 space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="script-input-area"
                  className="text-xs font-semibold uppercase tracking-wider text-[#57534E]"
                >
                  Video Script or Transcript
                </label>
                <button
                  type="button"
                  onClick={onLoadSampleInput}
                  className="text-xs font-medium text-[#9A3412] hover:underline cursor-pointer"
                >
                  Load Fable 5.2 Tutorial Sample
                </button>
              </div>
              <textarea
                id="script-input-area"
                rows={12}
                value={scriptText}
                onChange={(e) => onChangeScript(e.target.value)}
                placeholder="Paste your complete video script or timestamped transcript in the order it appears in the video..."
                className="w-full rounded-md border border-[#D6CEBE] bg-[#FFFFFF] p-4 text-sm leading-relaxed text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#9A3412] focus:outline-none"
              />
              <p className="text-xs text-[#78716C] tabular-nums">
                {scriptText.trim() ? `${scriptText.trim().split(/\s+/).length} words` : '0 words'} ·
                Original meaning and sequence are preserved during analysis.
              </p>
            </div>

            {/* Image Upload & Pre-Analysis Preview */}
            <div className="lg:col-span-6 min-w-0 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                  Reference Screenshots ({images.length})
                </span>
                <span className="text-xs text-[#78716C]">PNG, JPG, JPEG, WEBP</span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`rounded-md border border-dashed p-6 text-center transition-colors ${
                  isDragging
                    ? 'border-[#9A3412] bg-[#9A3412]/5'
                    : 'border-[#D6CEBE] bg-[#F7F4EE]'
                }`}
              >
                <Upload className="mx-auto h-6 w-6 text-[#78716C]" />
                <p className="mt-2 text-sm font-medium text-[#1C1917]">
                  Drag and drop screenshots in sequence
                </p>
                <p className="mt-1 text-xs text-[#78716C]">
                  Multi-panel collages are automatically detected for region extraction.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                >
                  Browse Image Files
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      onUploadFiles(e.target.files, hasExistingBreakdown);
                      e.target.value = '';
                    }
                  }}
                />
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0] && replacingId) {
                      onReplaceImageFile(replacingId, e.target.files[0]);
                      setReplacingId(null);
                      e.target.value = '';
                    }
                  }}
                />
              </div>

              {/* Pre-analysis Thumbnail Grid */}
              {images.length > 0 && (
                <div className="max-h-64 overflow-y-auto rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {images.map((img, idx) => (
                      <div
                        key={img.id}
                        className="group relative rounded border border-[#E5E0D8] bg-[#FBF9F5] p-1.5"
                      >
                        <div className="aspect-video overflow-hidden rounded-sm bg-[#1C1917]">
                          <img
                            src={img.url}
                            alt={img.filename}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] text-[#57534E]">
                          <span className="truncate font-mono">
                            #{idx + 1} {img.filename}
                          </span>
                          {img.isAdditionalReference && (
                            <span className="shrink-0 font-semibold text-[#9A3412]">New</span>
                          )}
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              aria-label={`Move ${img.filename} earlier`}
                              disabled={idx === 0}
                              onClick={() => onReorderImage(img.id, 'left')}
                              className="rounded p-1 text-[#57534E] hover:bg-[#EBE6DF] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${img.filename} later`}
                              disabled={idx === images.length - 1}
                              onClick={() => onReorderImage(img.id, 'right')}
                              className="rounded p-1 text-[#57534E] hover:bg-[#EBE6DF] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              aria-label={`Replace ${img.filename}`}
                              onClick={() => {
                                setReplacingId(img.id);
                                replaceInputRef.current?.click();
                              }}
                              className="rounded p-1 text-[#57534E] hover:bg-[#EBE6DF] cursor-pointer"
                              title="Replace image"
                            >
                              <RefreshCw className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${img.filename}`}
                              onClick={() => onRemoveImage(img.id)}
                              className="rounded p-1 text-[#9A3412] hover:bg-[#9A3412]/10 cursor-pointer"
                              title="Remove image"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Error Display */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-[#9A3412]/40 bg-[#9A3412]/10 px-4 py-3 text-xs font-medium text-[#9A3412]"
          >
            {errorMessage}
          </div>
        )}

        {/* Analysis Action Bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E0D8] pt-5">
          <div className="text-xs text-[#57534E]">
            {isAnalyzing ? (
              <span className="inline-flex items-center gap-2 font-medium text-[#9A3412]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {analysisProgress || 'Running Gemini analysis...'}
              </span>
            ) : (
              <span>
                Gemini analyzes the script first, inspects each screenshot independently, and matches
                visuals to topics without overwriting manual edits.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasExistingBreakdown && pendingAdditionalCount > 0 && (
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onAnalyzeNewImagesOnly}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#172554] disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Analyze {pendingAdditionalCount} New Image{pendingAdditionalCount > 1 ? 's' : ''} Only
              </button>
            )}
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={onRunFullAnalysis}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#9A3412] px-5 py-2 text-xs font-semibold text-[#FBF9F5] hover:bg-[#7C2D12] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {hasExistingBreakdown ? 'Re-Analyze Script & Unmatched' : 'Analyze Script & Match Images'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
