import React, { useState } from 'react';
import { Download, ExternalLink, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  CURATED_EXTENDED_EXAMPLES,
  type CuratedInspirationExample,
  type InspirationCategoryId,
} from '../data/extendedInspiration';
import {
  stageServerDownloadTicket,
  triggerDownloadBlob,
  triggerUrlDownload,
} from '../utils/canvasExport';
import { slugify } from '../utils/annotationMath';

const CATEGORY_FILTERS: Array<{ id: 'all' | InspirationCategoryId; label: string }> = [
  { id: 'all', label: 'All Categories' },
  { id: 'color-typography', label: 'Color & Typography' },
  { id: 'hooks-subtitles', label: 'Hook & Subtitles' },
  { id: 'broll-stylization', label: 'B-Roll Stylization' },
  { id: 'fullscreen-animations', label: 'Full-Screen Animations' },
];

export const ExtendedInspirationSection: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | InspirationCategoryId>('all');
  const [customExamples, setCustomExamples] = useState<CuratedInspirationExample[]>(() => {
    try {
      const saved = localStorage.getItem('vbs_extended_examples_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<InspirationCategoryId>('color-typography');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newSourcePlatform, setNewSourcePlatform] = useState('Pinterest / Google Images');
  const [newNotes, setNewNotes] = useState('');

  const allExamples = [...customExamples, ...CURATED_EXTENDED_EXAMPLES];
  const visibleExamples =
    selectedCategory === 'all'
      ? allExamples
      : allExamples.filter((ex) => ex.categoryId === selectedCategory);

  const saveCustomExamples = (next: CuratedInspirationExample[]) => {
    setCustomExamples(next);
    try {
      localStorage.setItem('vbs_extended_examples_v1', JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  };

  const handleAddExample = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newImageUrl.trim()) return;
    const categoryLabel =
      CATEGORY_FILTERS.find((c) => c.id === newCategory)?.label || 'Color & Typography';
    const created: CuratedInspirationExample = {
      id: `custom-ext-${Date.now()}`,
      categoryId: newCategory,
      categoryLabel,
      title: newTitle.trim(),
      sourcePlatform: newSourcePlatform.trim() || 'Web Reference',
      referenceSearchQuery: newTitle.trim(),
      referenceUrl: newImageUrl.trim(),
      imageUrl: newImageUrl.trim(),
      visualBreakdown:
        newNotes.trim() || 'Added separately to the curated inspiration library.',
      editingTakeaway: 'Reference example kept separate from core training frames.',
    };
    saveCustomExamples([created, ...customExamples]);
    setNewTitle('');
    setNewImageUrl('');
    setNewNotes('');
    setShowAddForm(false);
  };

  const handleDownloadExampleImage = async (ex: CuratedInspirationExample) => {
    const filename = `${slugify(ex.title)}.jpg`;
    try {
      const resp = await fetch(ex.imageUrl);
      const blob = await resp.blob();
      const ticketUrl = await stageServerDownloadTicket(blob, filename);
      if (ticketUrl) {
        triggerUrlDownload(ticketUrl, filename);
      } else {
        triggerDownloadBlob(blob, filename);
      }
    } catch {
      triggerUrlDownload(ex.imageUrl, filename);
    }
  };

  return (
    <section id="extended-examples" className="scroll-mt-24">
      <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-[#E5E0D8] bg-[#FFFFFF] p-6 sm:p-8 shadow-xs">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[#F5F4F0] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                <Sparkles className="h-3 w-3 text-[#9A3412]" />
                Isolated Reference Bank · Core Training Data Untouched
              </div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#1C1917]">
                Extended Style Examples & Web Inspiration
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
                Cross-platform editorial examples (Pinterest, Behance, and creator breakdowns)
                organized under the exact same design categories—kept completely separate from your
                21 trained Fable frames.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F5F4F0] cursor-pointer no-print"
            >
              <Plus className="h-3.5 w-3.5" />
              Add External Example URL
            </button>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddExample}
              className="mt-5 grid grid-cols-1 gap-4 rounded-xl border border-[#E5E0D8] bg-[#F8F7F4] p-4 sm:grid-cols-2 no-print"
            >
              <label className="block text-xs font-medium text-[#44403C]">
                Example Title
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Kinetic Bold Subtitle Reference"
                  className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1C1917]"
                />
              </label>
              <label className="block text-xs font-medium text-[#44403C]">
                Category
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as InspirationCategoryId)}
                  className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1C1917]"
                >
                  <option value="color-typography">Color & Typography</option>
                  <option value="hooks-subtitles">Hook & Subtitles</option>
                  <option value="broll-stylization">B-Roll Stylization</option>
                  <option value="fullscreen-animations">Full-Screen Animations</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-[#44403C]">
                Direct Image URL
                <input
                  type="url"
                  required
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1C1917]"
                />
              </label>
              <label className="block text-xs font-medium text-[#44403C]">
                Source Platform
                <input
                  type="text"
                  value={newSourcePlatform}
                  onChange={(e) => setNewSourcePlatform(e.target.value)}
                  placeholder="Pinterest / Behance / Google Images"
                  className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-2 text-xs text-[#1C1917]"
                />
              </label>
              <label className="block text-xs font-medium text-[#44403C] sm:col-span-2">
                Visual Breakdown Notes
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Why this layout, typography contrast, or color palette works..."
                  className="mt-1 w-full rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] p-2.5 text-xs text-[#1C1917]"
                />
              </label>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-lg border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#57534E] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#9A3412] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] cursor-pointer"
                >
                  Save to Extended Gallery
                </button>
              </div>
            </form>
          )}

          {/* Category Filter Chips */}
          <div className="mt-5 flex flex-wrap gap-2 no-print">
            {CATEGORY_FILTERS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#1C1917] text-[#FFFFFF]'
                    : 'border border-[#E5E0D8] bg-[#F8F7F4] text-[#44403C] hover:bg-[#EFECE6]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Curated Examples Grid */}
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
            {visibleExamples.map((ex) => {
              const isCustom = ex.id.startsWith('custom-ext-');
              return (
                <article
                  key={ex.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] transition-shadow hover:shadow-sm"
                >
                  <div className="aspect-video w-full overflow-hidden bg-[#15110E]">
                    <img
                      src={ex.imageUrl}
                      alt={ex.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9A3412]">
                          {ex.categoryLabel}
                        </span>
                        <span className="text-[11px] text-[#78716C]">{ex.sourcePlatform}</span>
                      </div>
                      <h3 className="mt-1.5 text-base font-semibold text-[#1C1917]">{ex.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#44403C]">
                        {ex.visualBreakdown}
                      </p>
                      <p className="mt-2.5 rounded-lg border border-[#E5E0D8] bg-[#FFFFFF] px-3 py-2 text-xs text-[#57534E]">
                        <strong className="text-[#1C1917]">Takeaway:</strong> {ex.editingTakeaway}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D8] pt-3 no-print">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadExampleImage(ex)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F5F4F0] cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          Download Image
                        </button>
                        <a
                          href={ex.referenceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Explore Source
                        </a>
                      </div>

                      {isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            saveCustomExamples(customExamples.filter((c) => c.id !== ex.id))
                          }
                          aria-label={`Remove ${ex.title}`}
                          className="inline-flex items-center gap-1 text-xs text-[#9A3412] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
