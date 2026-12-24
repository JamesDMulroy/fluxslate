import type { WorkspaceTab } from "../store/workspaceSlice";

interface TabsProps {
  activeTabId: string | null;
  onCloseTab: (tabId: string) => void;
  onSelectTab: (tabId: string) => void;
  tabs: WorkspaceTab[];
}

export function Tabs({ activeTabId, onCloseTab, onSelectTab, tabs }: TabsProps) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-fp-border bg-fp-bg-secondary px-3 pt-1.5">
      {tabs.length === 0 ? (
        <div className="px-2 py-1.5 text-sm text-fp-text-muted">No files open.</div>
      ) : null}
      {tabs.map((tab) => {
        const active = tab.id === activeTabId;
        return (
          <div key={tab.id} className={`group editor-tab${active ? " is-active" : ""}`}>
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 bg-transparent text-left text-inherit"
              aria-current={active ? "page" : undefined}
              onClick={() => onSelectTab(tab.id)}
            >
              <span className="truncate font-medium">{tab.name}</span>
              {tab.dirty ? (
                <span
                  role="img"
                  aria-label="Unsaved changes"
                  className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-fp-accent"
                />
              ) : null}
            </button>
            <button
              type="button"
              aria-label={`Close ${tab.name}`}
              className="ml-auto flex-shrink-0 rounded px-1 text-xs text-fp-text-muted transition-colors hover:bg-fp-surface hover:text-fp-text"
              onClick={() => onCloseTab(tab.id)}
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
