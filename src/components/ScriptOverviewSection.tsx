import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type { ScriptOverview } from '../types/breakdown';

interface ScriptOverviewSectionProps {
  overview: ScriptOverview;
  scriptText: string;
  isReadOnly: boolean;
  onUpdateOverview: (patch: Partial<ScriptOverview>) => void;
}

export const ScriptOverviewSection: React.FC<ScriptOverviewSectionProps> = ({
  overview,
  scriptText,
  isReadOnly,
  onUpdateOverview,
}) => {
  const [showFullScript, setShowFullScript] = useState(false);

  return (
    <section id="overview" className="scroll-mt-16 border-b border-[#E5E0D8] bg-[#FBF9F5]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#78716C]">
              02 · Script Architecture
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917] md:text-3xl">
              Script Overview & Topic Sequence
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowFullScript((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#F3EFE6] transition-colors cursor-pointer no-print"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#57534E]" />
            {showFullScript ? 'Hide Original Script' : 'Reference Original Script'}
            {showFullScript ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showFullScript && (
          <div className="mt-6 rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
              Original Supplied Script
            </h3>
            <pre className="mt-3 max-h-80 overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#44403C]">
              {scriptText || 'No script supplied yet.'}
            </pre>
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Main Purpose & Relationships */}
          <div className="lg:col-span-5 min-w-0 space-y-6">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Main Purpose of Video
              </h3>
              {isReadOnly ? (
                <p className="mt-2 text-base leading-relaxed text-[#1C1917]">
                  {overview.mainPurpose || 'Run script analysis to generate an overview.'}
                </p>
              ) : (
                <textarea
                  aria-label="Main purpose of video"
                  rows={4}
                  value={overview.mainPurpose}
                  onChange={(e) => onUpdateOverview({ mainPurpose: e.target.value })}
                  placeholder="Describe the core purpose of this script..."
                  className="mt-2 w-full rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3 text-sm leading-relaxed text-[#1C1917] focus:border-[#9A3412] focus:outline-none"
                />
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Concept Relationships
              </h3>
              {isReadOnly ? (
                <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
                  {overview.conceptRelationships}
                </p>
              ) : (
                <textarea
                  aria-label="Concept relationships"
                  rows={3}
                  value={overview.conceptRelationships}
                  onChange={(e) => onUpdateOverview({ conceptRelationships: e.target.value })}
                  className="mt-2 w-full rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3 text-sm leading-relaxed text-[#44403C] focus:border-[#9A3412] focus:outline-none"
                />
              )}
            </div>

            {overview.topicSequence.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Topic Sequence
                </h3>
                <ol className="mt-2.5 space-y-1.5 text-sm text-[#44403C] tabular-nums">
                  {overview.topicSequence.map((item, idx) => (
                    <li key={`${item}-${idx}`} className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-[#9A3412]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          {/* Main Topics & Key Terminology */}
          <div className="lg:col-span-7 min-w-0 space-y-6">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                Main Topics & Explanations
              </h3>
              {overview.mainTopics.length === 0 ? (
                <p className="mt-2 text-sm text-[#78716C]">
                  No topics extracted yet. Paste a script above and run analysis.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E5E0D8] border-y border-[#E5E0D8]">
                  {overview.mainTopics.map((topic) => (
                    <div key={topic.id} className="py-4">
                      <h4 className="font-serif text-base font-semibold text-[#1C1917]">
                        {topic.title}
                      </h4>
                      <p className="mt-1 text-sm leading-relaxed text-[#44403C]">
                        {topic.summary}
                      </p>
                      {(topic.keyConcepts.length > 0 || topic.terminology.length > 0) && (
                        <p className="mt-2 text-xs text-[#78716C]">
                          Concepts: {[...topic.keyConcepts, ...topic.terminology].join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {overview.keyTerminology.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#78716C]">
                  Important Terminology
                </h3>
                <dl className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {overview.keyTerminology.map((term, i) => (
                    <div key={i} className="rounded-md border border-[#E5E0D8] bg-[#FFFFFF] p-3">
                      <dt className="text-xs font-semibold text-[#1C1917]">{term.term}</dt>
                      <dd className="mt-1 text-xs leading-relaxed text-[#57534E]">
                        {term.definition}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
