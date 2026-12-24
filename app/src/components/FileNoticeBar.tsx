import { useEffect } from "react";
import { useAppStore } from "../store/appStore";
import { takeAppStateNotice } from "../lib/appState";

/** The label of the one-click recovery for a refused open or save. */
export function fileNoticeActionLabel(action: "open-file" | "save-as" | "info"): string {
  if (action === "info") return "";
  return action === "open-file" ? "Open file…" : "Save as…";
}

/**
 * Shown when a recent file, a restored tab or a save target is refused because it was not chosen
 * with Open file / Save as in this app (files from earlier versions). Never silent: one click
 * reopens the picker.
 */
export function FileNoticeBar() {
  const notice = useAppStore((s) => s.fileNotice);
  // Saved settings that were corrupt or too large are reported once (the app started with defaults).
  useEffect(() => {
    takeAppStateNotice()
      .then((message) => { if (message && !useAppStore.getState().fileNotice) useAppStore.setState({ fileNotice: { message, action: "info" } }); })
      .catch(() => {});
  }, []);
  if (!notice) return null;
  const dismiss = () => useAppStore.setState({ fileNotice: null });
  const act = () => {
    dismiss();
    if (notice.action === "open-file") void useAppStore.getState().openFile();
    else if (notice.action === "save-as") void useAppStore.getState().saveFileAs();
  };
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-[var(--fp-border)] bg-[var(--fp-surface)] px-5 py-2 text-sm">
      <span className="min-w-0 flex-1">{notice.message}</span>
      {notice.action !== "info" && <button type="button" onClick={act} className="rounded border border-[var(--fp-border)] px-3 py-1.5">
        {fileNoticeActionLabel(notice.action)}
      </button>}
      <button type="button" onClick={dismiss} aria-label="Dismiss" className="min-h-[44px] min-w-[44px] rounded text-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--fp-accent)]">×</button>
    </div>
  );
}
