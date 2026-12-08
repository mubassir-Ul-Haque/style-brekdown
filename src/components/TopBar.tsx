import React from 'react';

export type WorkspaceTabId =
  | 'boards'
  | 'breakdown'
  | 'rules'
  | 'extended'
  | 'skill'
  | 'input'
  | 'all';

interface TopBarProps {
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  onJumpToSkill: () => void;
  isReadOnly: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onJumpToSkill,
  isReadOnly,
}) => {
  const tabs: Array<{ id: WorkspaceTabId; label: string; hideInReadOnly?: boolean }> = [
    { id: 'boards', label: 'Visual Boards' },
    { id: 'breakdown', label: 'Breakdown' },
    { id: 'rules', label: 'Rule Library' },
    { id: 'extended', label: 'Extended Examples' },
    { id: 'skill', label: 'Claude Skill' },
    { id: 'input', label: 'Source Input', hideInReadOnly: true },
    { id: 'all', label: 'All Views' },
  ];

  const visibleTabs = tabs.filter((t) => !(isReadOnly && t.hideInReadOnly));

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E0D8] bg-[#FFFFFF]/95 backdrop-blur-md no-print">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-3 sm:gap-6 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('boards')}
          className="flex items-center gap-2 text-left text-base sm:text-lg font-semibold tracking-tight text-[#1C1917] whitespace-nowrap min-w-0 truncate cursor-pointer"
        >
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#9A3412] shrink-0" />
          <span className="truncate">Visual Breakdown Studio</span>
        </button>

        <nav
          aria-label="Workspace views"
          className="hidden lg:flex items-center gap-1 rounded-xl border border-[#E5E0D8] bg-[#F5F4F0] p-1 text-xs font-medium"
        >
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#FFFFFF] text-[#1C1917] font-semibold shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onJumpToSkill}
            className="rounded-lg bg-[#9A3412] px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-semibold text-[#FFFFFF] hover:bg-[#7C2D12] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <span className="sm:hidden">Claude Skill</span>
            <span className="hidden sm:inline">Generate Claude Skill</span>
          </button>
        </div>
      </div>

      {/* Compact Horizontal Tab Strip for Mobile & Tablet */}
      <div className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-[#E5E0D8] bg-[#FAF9F6] px-4 py-2 text-xs font-medium">
        {visibleTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`rounded-md px-2.5 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#1C1917] text-[#FFFFFF]'
                : 'text-[#57534E] hover:bg-[#EFECE6]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </header>
  );
};
