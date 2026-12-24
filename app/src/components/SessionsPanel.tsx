import { useEffect, useRef, useState } from "react";
import { useWorkspaceStore } from "../store/workspaceSlice";
import { Layers, Trash2, LogIn, Type, Check, X } from "../lib/icons";

/**
 * Named-session manager. A QuickOpen-style overlay to save the current workspace
 * (open tabs + active tab + carets) under a name, then switch/rename/delete named
 * sessions. Switching is safe with dirty tabs — the store saves all unsaved work
 * (the save-all pattern) before swapping the open set. Storage is
 * `.fluxslate/sessions.json`, read/written through the same confined fs commands
 * `session.json` uses. Hover never commits; every mutation is an explicit click.
 */
export function SessionsPanel({ onClose }: { onClose: () => void }) {
  const namedSessions = useWorkspaceStore((s) => s.namedSessions);
  const rootPath = useWorkspaceStore((s) => s.rootPath);
  const dirtyCount = useWorkspaceStore((s) => s.tabs.filter((t) => t.dirty).length);
  const saveNamedSession = useWorkspaceStore((s) => s.saveNamedSession);
  const switchNamedSession = useWorkspaceStore((s) => s.switchNamedSession);
  const renameNamedSession = useWorkspaceStore((s) => s.renameNamedSession);
  const deleteNamedSession = useWorkspaceStore((s) => s.deleteNamedSession);

  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Escape closes the panel from anywhere (matches AccountPanel's overlay
  // pattern), not only when focus happens to sit in the name/rename inputs. The
  // inline rename handler calls stopPropagation first, so Escape there cancels
  // the rename instead of bubbling up and closing the whole panel.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed || !rootPath) return;
    void saveNamedSession(trimmed);
    setName("");
  };

  const beginRename = (current: string) => {
    setRenaming(current);
    setRenameDraft(current);
  };

  const commitRename = () => {
    if (renaming) void renameNamedSession(renaming, renameDraft);
    setRenaming(null);
    setRenameDraft("");
  };

  const fmt = (ms: number) => {
    if (!ms) return "";
    try {
      return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "";
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-fp-bg/70 px-4 pt-24 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        data-testid="sessions-panel"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-fp-border bg-fp-surface shadow-[0_28px_80px_-24px_rgba(0,0,0,0.7)]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-fp-border bg-fp-bg-secondary/60 px-5 py-4">
          <span aria-hidden className="text-fp-accent">
            <Layers size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-fp-text">Sessions</div>
            <div className="text-[11px] text-fp-text-muted">
              Save and restore named sets of open tabs.
            </div>
          </div>
          <span className="hidden text-[10px] uppercase tracking-[0.28em] text-fp-text-muted sm:block">
            Workspace
          </span>
        </div>

        {/* Save current workspace as a named session. */}
        <div className="flex items-center gap-2.5 border-b border-fp-border px-5 py-4">
          <input
            ref={inputRef}
            data-testid="sessions-name-input"
            className="flex-1 rounded-lg border border-fp-border bg-fp-bg px-3 py-2 text-sm text-fp-text outline-none placeholder:text-fp-text-muted focus:border-fp-accent"
            placeholder="Name this session (e.g. Chapter 3)…"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                save();
              } else if (event.key === "Escape") {
                onClose();
              }
            }}
          />
          <button
            type="button"
            data-testid="sessions-save"
            className="editor-btn editor-btn--primary"
            disabled={!name.trim() || !rootPath}
            onClick={save}
          >
            Save current
          </button>
        </div>

        <div className="max-h-[46vh] overflow-auto p-2">
          {namedSessions.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-fp-text-muted">
              No saved sessions yet. Name the current set above to keep it.
            </div>
          ) : null}

          {namedSessions.map((session) => (
            <div
              key={session.name}
              data-testid={`session-row-${session.name}`}
              className="fs-session-row"
            >
              {renaming === session.name ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    data-testid="session-rename-input"
                    autoFocus
                    className="flex-1 rounded-md border border-fp-accent bg-fp-bg px-2 py-1 text-sm text-fp-text outline-none"
                    value={renameDraft}
                    onChange={(event) => setRenameDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        commitRename();
                      } else if (event.key === "Escape") {
                        event.stopPropagation();
                        setRenaming(null);
                      }
                    }}
                  />
                  <button
                    type="button"
                    data-testid="session-rename-commit"
                    aria-label="Confirm rename"
                    className="fs-session-action"
                    onClick={commitRename}
                  >
                    <Check size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel rename"
                    className="fs-session-action"
                    onClick={() => setRenaming(null)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    data-testid="session-open"
                    className="flex min-w-0 flex-1 items-baseline gap-2 text-left"
                    onClick={() => {
                      void switchNamedSession(session.name);
                      onClose();
                    }}
                  >
                    <span className="truncate text-sm font-medium text-fp-text">{session.name}</span>
                    <span className="ml-auto shrink-0 text-[11px] text-fp-text-muted">
                      {session.openPaths.length} tab{session.openPaths.length === 1 ? "" : "s"}
                      {session.savedAt ? ` · ${fmt(session.savedAt)}` : ""}
                    </span>
                  </button>
                  <div className="fs-session-actions">
                    <button
                      type="button"
                      data-testid="session-switch"
                      aria-label={`Open session ${session.name}`}
                      className="fs-session-action"
                      onClick={() => {
                        void switchNamedSession(session.name);
                        onClose();
                      }}
                    >
                      <LogIn size={15} />
                    </button>
                    <button
                      type="button"
                      data-testid="session-rename"
                      aria-label={`Rename session ${session.name}`}
                      className="fs-session-action"
                      onClick={() => beginRename(session.name)}
                    >
                      <Type size={15} />
                    </button>
                    <button
                      type="button"
                      data-testid="session-delete"
                      aria-label={`Delete session ${session.name}`}
                      className="fs-session-action fs-session-action--danger"
                      onClick={() => void deleteNamedSession(session.name)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-fp-border bg-fp-bg-secondary/40 px-5 py-2 text-[11px] text-fp-text-muted">
          <span data-testid="sessions-dirty-note">
            {dirtyCount > 0
              ? `Switching saves ${dirtyCount} unsaved ${dirtyCount === 1 ? "change" : "changes"} first.`
              : "Open a session to switch your tabs."}
          </span>
          <span>
            <span className="text-fp-text-secondary">esc</span> close
          </span>
        </div>
      </div>
    </div>
  );
}
