import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useWorkspaceStore } from "../store/workspaceSlice";
import { goalProgress } from "../lib/wordCount";
import { Check } from "../lib/icons";

/**
 * Per-document writing goal, shown in the StatusBar for both rich and code tabs.
 *
 * The trigger shows the live count against the goal (a slim terracotta meter);
 * completion is a gentle accent state — no confetti. Setting/clearing happens in
 * a small index-card popover (never a browser prompt). The goal is stored in the
 * workspace store keyed by file path and persisted in `session.json`, so it
 * survives reload and tab close. Hover never commits — only the Set/Clear
 * buttons (or Enter) write. The popover opens upward (the bar sits at the
 * viewport bottom) and flips to right-align near the right edge.
 */
export function WritingGoal({ path, wordCount }: { path: string; wordCount: number }) {
  const goal = useWorkspaceStore((s) => s.goals[path]);
  const setGoal = useWorkspaceStore((s) => s.setGoal);
  const clearGoal = useWorkspaceStore((s) => s.clearGoal);

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [alignRight, setAlignRight] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const progress = goalProgress(wordCount, goal ?? 0);
  const hasGoal = progress.goal > 0;

  // Seed the draft from the current goal and focus the field when opening.
  useEffect(() => {
    if (!open) return;
    setDraft(hasGoal ? String(progress.goal) : "");
    inputRef.current?.focus();
    inputRef.current?.select();
    // Only re-run on open toggling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Flip horizontally so the card never spills off the right viewport edge.
  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    setAlignRight(rect.left + 240 > window.innerWidth);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onEsc, true);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onEsc, true);
    };
  }, [open]);

  const commit = () => {
    const parsed = parseInt(draft, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      setGoal(path, parsed);
    } else {
      clearGoal(path);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const clear = () => {
    clearGoal(path);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        data-testid="writing-goal-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          hasGoal
            ? `Writing goal: ${progress.count} of ${progress.goal} words${progress.complete ? " (reached)" : ""}`
            : "Set a writing goal"
        }
        title={hasGoal ? "Writing goal" : "Set a writing goal"}
        className={`flex items-center gap-1.5 transition-colors hover:text-fp-accent ${
          progress.complete ? "text-fp-accent-hover" : ""
        }`}
        onClick={() => setOpen((value) => !value)}
      >
        {hasGoal ? (
          <>
            <span className="fs-goal-meter" aria-hidden>
              <span
                className={`fs-goal-fill${progress.complete ? " is-complete" : ""}`}
                style={{ width: `${progress.percent}%` }}
              />
            </span>
            <span data-testid="writing-goal-status" className="tabular-nums">
              {progress.count}/{progress.goal}
            </span>
            {progress.complete ? <Check size={12} aria-hidden /> : null}
          </>
        ) : (
          <span data-testid="writing-goal-status">Goal</span>
        )}
      </button>

      {open ? (
        <div
          ref={popRef}
          data-testid="writing-goal-popover"
          role="dialog"
          aria-label="Writing goal"
          className="fs-goal-card"
          style={{ bottom: "calc(100% + 8px)", [alignRight ? "right" : "left"]: 0 }}
        >
          <div className="fs-goal-card-head">Writing goal</div>
          <p className="fs-goal-card-sub">
            {hasGoal
              ? progress.complete
                ? "Goal reached — beautifully done."
                : `${progress.remaining} words to go.`
              : "A gentle target for this page."}
          </p>
          <div className="fs-goal-row">
            <input
              ref={inputRef}
              data-testid="writing-goal-input"
              type="number"
              min={1}
              inputMode="numeric"
              className="fs-goal-input"
              placeholder="e.g. 500"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commit();
                }
              }}
              aria-label="Word count goal"
            />
            <span className="fs-goal-unit">words</span>
          </div>
          <div className="fs-goal-actions">
            <button
              type="button"
              data-testid="writing-goal-set"
              className="editor-btn editor-btn--primary"
              onClick={commit}
            >
              Set goal
            </button>
            <button
              type="button"
              data-testid="writing-goal-clear"
              className="editor-btn"
              disabled={!hasGoal}
              onClick={clear}
            >
              Clear
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
