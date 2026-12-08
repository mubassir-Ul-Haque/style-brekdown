import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  DesignCategory,
  DesignRule,
  DesignRuleType,
  ReferenceImage,
} from '../types/breakdown';

interface DesignRuleLibrarySectionProps {
  categories: DesignCategory[];
  rules: DesignRule[];
  images: ReferenceImage[];
  isReadOnly: boolean;
  isExtractingRules: boolean;
  onUpdateCategories: (categories: DesignCategory[]) => void;
  onUpdateRules: (rules: DesignRule[]) => void;
  onExtractRulesWithGemini: () => Promise<void>;
}

const RULE_TYPE_LABELS: Record<DesignRuleType, string> = {
  general_principle: 'General Design Principle',
  specific_technique: 'Specific Editing Technique',
  stylistic_variation: 'Optional Stylistic Variation',
  context_dependent: 'Context-Dependent Recommendation',
};

export const DesignRuleLibrarySection: React.FC<DesignRuleLibrarySectionProps> = ({
  categories,
  rules,
  images,
  isReadOnly,
  isExtractingRules,
  onUpdateCategories,
  onUpdateRules,
  onExtractRulesWithGemini,
}) => {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [requirementFilter, setRequirementFilter] = useState<'all' | 'mandatory' | 'optional'>('all');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(rules[0]?.id ?? null);

  const sortedCategories = [...categories].sort((a, b) => a.orderIndex - b.orderIndex);
  const imageMap = new Map(images.map((i) => [i.id, i]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const filteredRules = rules.filter((r) => {
    if (selectedCategoryId !== 'all' && r.categoryId !== selectedCategoryId) return false;
    if (requirementFilter === 'mandatory' && !r.isMandatory) return false;
    if (requirementFilter === 'optional' && r.isMandatory) return false;
    return true;
  });

  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const next: DesignCategory = {
      id: `cat-${Date.now()}`,
      name: trimmed,
      description: 'Custom reusable visual design category.',
      orderIndex: categories.length,
    };
    onUpdateCategories([...categories, next]);
    setNewCategoryName('');
    setSelectedCategoryId(next.id);
  };

  const handleMoveCategory = (catId: string, dir: 'up' | 'down') => {
    const idx = sortedCategories.findIndex((c) => c.id === catId);
    if (idx < 0) return;
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= sortedCategories.length) return;
    const copy = [...sortedCategories];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    onUpdateCategories(copy.map((c, i) => ({ ...c, orderIndex: i })));
  };

  const handleDeleteCategory = (catId: string) => {
    if (categories.length <= 1) return;
    const remaining = sortedCategories
      .filter((c) => c.id !== catId)
      .map((c, i) => ({ ...c, orderIndex: i }));
    onUpdateCategories(remaining);
    if (selectedCategoryId === catId) setSelectedCategoryId('all');
  };

  const handleAddRule = () => {
    const targetCat =
      selectedCategoryId !== 'all'
        ? selectedCategoryId
        : sortedCategories[0]?.id ?? 'cat-visual-hierarchy';
    const nextRule: DesignRule = {
      id: `rule-${Date.now()}`,
      categoryId: targetCat,
      title: 'New Reusable Design Rule',
      ruleType: 'specific_technique',
      isMandatory: false,
      corePrinciple: 'State the underlying visual principle.',
      specificRule: 'Define the concrete design rule.',
      purpose: 'Explain why this rule improves viewer comprehension.',
      whenToApply: 'Specify the exact narrative or scene trigger.',
      whatToCreate: 'Describe the graphic, text, or layout element to build.',
      whereToPosition: 'Specify normalized placement or safe-zone coordinates.',
      howItShouldLook: 'Detail colors, weights, strokes, and spacing.',
      howToImplement: 'Step-by-step execution steps.',
      whyItWorks: 'Visual psychology rationale.',
      commonMistakesToAvoid: ['Avoid overcrowding the focal region.'],
      practicalEditingInstructions: 'Actionable editor instructions.',
      referenceImageId: images[0]?.id,
      annotationSummary: '',
      practicalExample: '',
    };
    onUpdateRules([nextRule, ...rules]);
    setExpandedRuleId(nextRule.id);
  };

  const updateRule = (ruleId: string, patch: Partial<DesignRule>) => {
    onUpdateRules(rules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)));
  };

  return (
    <section id="rule-library" className="scroll-mt-16 border-b border-[#E5E0D8] bg-[#FBF9F5]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E0D8] pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78716C]">
              05 · Reusable Design Knowledge Base
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] md:text-3xl">
              Structured Design Rule Library
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
              Distilled design principles, mandatory constraints, and optional stylistic variations
              linked directly to annotated visual references.
            </p>
          </div>

          {!isReadOnly && (
            <div className="flex flex-wrap items-center gap-2.5 no-print">
              <button
                type="button"
                disabled={isExtractingRules}
                onClick={onExtractRulesWithGemini}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A8A] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-[#1E3A8A]/5 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isExtractingRules ? 'Extracting Rules...' : 'Extract Rules with Gemini'}
              </button>
              <button
                type="button"
                onClick={handleAddRule}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1C1917] px-3.5 py-2 text-xs font-semibold text-[#FBF9F5] hover:bg-[#292524] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Design Rule
              </button>
            </div>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Categories Sidebar */}
          <aside className="lg:col-span-4 min-w-0 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Categories ({sortedCategories.length})
              </h3>
              <div
                role="group"
                aria-label="Filter requirement level"
                className="inline-flex rounded border border-[#D6CEBE] bg-[#EBE6DF] p-0.5 text-[11px]"
              >
                {(['all', 'mandatory', 'optional'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setRequirementFilter(mode)}
                    className={`rounded px-2 py-0.5 capitalize cursor-pointer ${
                      requirementFilter === mode
                        ? 'bg-[#FFFFFF] font-semibold text-[#1C1917]'
                        : 'text-[#57534E]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-[#E5E0D8] rounded-md border border-[#E5E0D8] bg-[#FFFFFF]">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                  selectedCategoryId === 'all'
                    ? 'bg-[#F7F4EE] font-semibold text-[#9A3412]'
                    : 'text-[#1C1917] hover:bg-[#FBF9F5]'
                }`}
              >
                <span>All Categories</span>
                <span className="font-mono text-[11px] text-[#78716C] tabular-nums">
                  {rules.length}
                </span>
              </button>

              {sortedCategories.map((cat, idx) => {
                const count = rules.filter((r) => r.categoryId === cat.id).length;
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2 text-xs ${
                      isSelected ? 'bg-[#F7F4EE]' : 'hover:bg-[#FBF9F5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId(cat.id)}
                      className={`min-w-0 flex-1 text-left cursor-pointer ${
                        isSelected ? 'font-semibold text-[#9A3412]' : 'text-[#1C1917]'
                      }`}
                    >
                      <span className="truncate block">{cat.name}</span>
                    </button>
                    <span className="font-mono text-[11px] text-[#78716C] tabular-nums shrink-0">
                      {count}
                    </span>
                    {!isReadOnly && (
                      <div className="flex items-center gap-0.5 shrink-0 no-print">
                        <button
                          type="button"
                          aria-label={`Move category ${cat.name} up`}
                          disabled={idx === 0}
                          onClick={() => handleMoveCategory(cat.id, 'up')}
                          className="p-0.5 text-[#78716C] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move category ${cat.name} down`}
                          disabled={idx === sortedCategories.length - 1}
                          onClick={() => handleMoveCategory(cat.id, 'down')}
                          className="p-0.5 text-[#78716C] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete category ${cat.name}`}
                          onClick={() => handleDeleteCategory(cat.id)}
                          className="p-0.5 text-[#9A3412] hover:opacity-75 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!isReadOnly && (
              <div className="flex items-center gap-2 no-print">
                <input
                  type="text"
                  aria-label="New category name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Add custom category..."
                  className="w-full rounded border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs focus:border-[#9A3412] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  className="shrink-0 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}
          </aside>

          {/* Rules List */}
          <div className="lg:col-span-8 min-w-0 space-y-4">
            {filteredRules.length === 0 ? (
              <div className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-8 text-center text-sm text-[#57534E]">
                No design rules match the current filter. Select another category or add a new rule.
              </div>
            ) : (
              filteredRules.map((rule) => {
                const cat = categoryMap.get(rule.categoryId);
                const refImg = rule.referenceImageId
                  ? imageMap.get(rule.referenceImageId)
                  : undefined;
                const isExpanded = expandedRuleId === rule.id || isReadOnly;

                return (
                  <article
                    key={rule.id}
                    className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                          <span>{cat?.name ?? 'Uncategorized'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{RULE_TYPE_LABELS[rule.ruleType]}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              rule.isMandatory
                                ? 'font-semibold text-[#9A3412]'
                                : 'font-medium text-[#1E3A8A]'
                            }
                          >
                            {rule.isMandatory ? 'Mandatory Rule' : 'Optional Stylistic Choice'}
                          </span>
                        </div>

                        {isReadOnly ? (
                          <h3 className="mt-1.5 font-serif text-xl font-semibold text-[#1C1917]">
                            {rule.title}
                          </h3>
                        ) : (
                          <input
                            type="text"
                            aria-label="Rule title"
                            value={rule.title}
                            onChange={(e) => updateRule(rule.id, { title: e.target.value })}
                            className="mt-1.5 w-full font-serif text-xl font-semibold text-[#1C1917] border-b border-transparent hover:border-[#E5E0D8] focus:border-[#9A3412] focus:outline-none"
                          />
                        )}
                      </div>

                      {!isReadOnly && (
                        <div className="flex items-center gap-1.5 shrink-0 no-print">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRuleId(isExpanded ? null : rule.id)
                            }
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] px-2.5 py-1 text-xs font-medium text-[#1C1917] hover:bg-[#F7F4EE] cursor-pointer"
                          >
                            {isExpanded ? 'Collapse' : 'Edit Spec'}
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete rule ${rule.title}`}
                            onClick={() =>
                              onUpdateRules(rules.filter((r) => r.id !== rule.id))
                            }
                            className="rounded border border-[#9A3412]/30 p-1.5 text-[#9A3412] hover:bg-[#9A3412]/10 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-[#44403C]">
                      {rule.corePrinciple}
                    </p>

                    {isExpanded && (
                      <div className="mt-5 space-y-4 border-t border-[#E5E0D8] pt-4 text-xs">
                        {!isReadOnly && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <label className="block text-[#57534E]">
                              Category
                              <select
                                value={rule.categoryId}
                                onChange={(e) =>
                                  updateRule(rule.id, { categoryId: e.target.value })
                                }
                                className="mt-1 w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2 py-1.5 text-xs text-[#1C1917]"
                              >
                                {sortedCategories.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block text-[#57534E]">
                              Knowledge Type
                              <select
                                value={rule.ruleType}
                                onChange={(e) =>
                                  updateRule(rule.id, {
                                    ruleType: e.target.value as DesignRuleType,
                                  })
                                }
                                className="mt-1 w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2 py-1.5 text-xs text-[#1C1917]"
                              >
                                {Object.entries(RULE_TYPE_LABELS).map(([k, label]) => (
                                  <option key={k} value={k}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block text-[#57534E]">
                              Requirement
                              <select
                                value={rule.isMandatory ? 'mandatory' : 'optional'}
                                onChange={(e) =>
                                  updateRule(rule.id, {
                                    isMandatory: e.target.value === 'mandatory',
                                  })
                                }
                                className="mt-1 w-full rounded border border-[#D6CEBE] bg-[#FBF9F5] px-2 py-1.5 text-xs text-[#1C1917]"
                              >
                                <option value="mandatory">Mandatory Rule</option>
                                <option value="optional">Optional Stylistic Choice</option>
                              </select>
                            </label>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {(
                            [
                              ['specificRule', 'Specific Design Rule'],
                              ['purpose', 'Purpose of Rule'],
                              ['whenToApply', 'When to Apply'],
                              ['whatToCreate', 'What to Create'],
                              ['whereToPosition', 'Where to Position'],
                              ['howItShouldLook', 'How It Should Look'],
                              ['howToImplement', 'How to Implement'],
                              ['whyItWorks', 'Why It Works'],
                            ] as const
                          ).map(([field, label]) => (
                            <div key={field}>
                              <span className="font-semibold uppercase tracking-wider text-[#78716C]">
                                {label}
                              </span>
                              {isReadOnly ? (
                                <p className="mt-1 text-sm leading-relaxed text-[#1C1917]">
                                  {rule[field]}
                                </p>
                              ) : (
                                <textarea
                                  rows={2}
                                  value={rule[field]}
                                  onChange={(e) =>
                                    updateRule(rule.id, { [field]: e.target.value })
                                  }
                                  className="mt-1 w-full rounded border border-[#E5E0D8] bg-[#FBF9F5] p-2 text-xs leading-relaxed text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                                />
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <span className="font-semibold uppercase tracking-wider text-[#78716C]">
                              Common Mistakes to Avoid
                            </span>
                            {isReadOnly ? (
                              <ul className="mt-1 list-disc pl-4 text-sm text-[#44403C]">
                                {rule.commonMistakesToAvoid.map((m, i) => (
                                  <li key={i}>{m}</li>
                                ))}
                              </ul>
                            ) : (
                              <textarea
                                rows={2}
                                value={rule.commonMistakesToAvoid.join('\n')}
                                onChange={(e) =>
                                  updateRule(rule.id, {
                                    commonMistakesToAvoid: e.target.value
                                      .split('\n')
                                      .map((s) => s.trim())
                                      .filter(Boolean),
                                  })
                                }
                                className="mt-1 w-full rounded border border-[#E5E0D8] bg-[#FBF9F5] p-2 text-xs leading-relaxed text-[#1C1917]"
                              />
                            )}
                          </div>
                          <div>
                            <span className="font-semibold uppercase tracking-wider text-[#9A3412]">
                              Practical Editing Instructions
                            </span>
                            {isReadOnly ? (
                              <p className="mt-1 text-sm leading-relaxed text-[#1C1917]">
                                {rule.practicalEditingInstructions}
                              </p>
                            ) : (
                              <textarea
                                rows={2}
                                value={rule.practicalEditingInstructions}
                                onChange={(e) =>
                                  updateRule(rule.id, {
                                    practicalEditingInstructions: e.target.value,
                                  })
                                }
                                className="mt-1 w-full rounded border border-[#E5E0D8] bg-[#FBF9F5] p-2 text-xs leading-relaxed text-[#1C1917]"
                              />
                            )}
                          </div>
                        </div>

                        {/* Visual Documentation Link */}
                        <div className="flex flex-wrap items-center gap-4 rounded border border-[#E5E0D8] bg-[#F7F4EE] p-3">
                          {refImg && (
                            <img
                              src={refImg.url}
                              alt={refImg.filename}
                              referrerPolicy="no-referrer"
                              className="h-16 w-28 shrink-0 rounded border border-[#D6CEBE] bg-[#1C1917] object-contain"
                            />
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            {!isReadOnly && (
                              <select
                                aria-label="Linked visual reference"
                                value={rule.referenceImageId ?? ''}
                                onChange={(e) =>
                                  updateRule(rule.id, {
                                    referenceImageId: e.target.value || undefined,
                                  })
                                }
                                className="w-full max-w-full min-w-0 rounded border border-[#D6CEBE] bg-[#FFFFFF] px-2 py-1 text-xs"
                              >
                                <option value="">No visual reference linked</option>
                                {images.map((i) => (
                                  <option key={i.id} value={i.id}>
                                    {i.filename} — {i.analysis.mainSubject}
                                  </option>
                                ))}
                              </select>
                            )}
                            <p className="text-xs text-[#44403C]">
                              <strong className="text-[#1C1917]">Annotation Note:</strong>{' '}
                              {rule.annotationSummary || 'Link an annotated reference image.'}
                            </p>
                            {rule.practicalExample && (
                              <p className="text-xs text-[#57534E]">
                                <strong className="text-[#1C1917]">Example:</strong>{' '}
                                {rule.practicalExample}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
