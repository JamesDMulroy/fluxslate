/**
 * FluxSlate Welcome — warm-paper editorial / commonplace book.
 * Cream paper bg, sepia ink, deep brown spine, Cormorant Garamond display,
 * Source Serif body, Iosevka mono. Two-column with marginalia. Drop cap.
 */
import { useEffect, useState } from "react";
import { readRecentFiles, type RecentFile } from "../store/workspaceSlice";

const MARGIN_NOTES = ["draft", "cf. Berger 1972", "see also Atlas", "→ inbox", "♢ 1973"];

const folderName = (root: string) =>
  root.replaceAll("\\", "/").split("/").filter(Boolean).pop() ?? root;

const formatOpened = (ts: number) => {
  try {
    return new Date(ts).toLocaleDateString(undefined, { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
};

export default function Welcome({
  onStart,
  onOpenRecent,
}: {
  onStart?: (kind: string) => void;
  onOpenRecent?: (entry: RecentFile) => void;
}) {
  const [annot, setAnnot] = useState<number | null>(null);
  const [page] = useState(42);
  // The shelf is the user's REAL open history (persisted in localStorage by the
  // workspace store). First run = empty list = honest empty state, never fabricated rows.
  const [recent] = useState<RecentFile[]>(() => readRecentFiles());
  useEffect(() => {
    const t = window.setTimeout(() => setAnnot(2), 1200);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <main className="fs-page">
      <style>{styles}</style>
      <div className="fs-spine" aria-hidden />
      <div className="fs-deckle" aria-hidden />
      <header className="fs-masthead">
        <div className="fs-folio-l">FLUXSLATE / a commonplace book</div>
        <div className="fs-folio-r">№ {page} · cream edition</div>
      </header>
      <section className="fs-grid">
        <aside className="fs-margin">
          <div className="fs-margin-stack">
            {MARGIN_NOTES.map((n, i) => (
              <span key={i} className="fs-margin-note" style={{ ["--rot" as any]: `${(i % 2 === 0 ? -2 : 1.5)}deg` }}>{n}</span>
            ))}
            <svg viewBox="0 0 60 120" className="fs-margin-doodle" aria-hidden>
              <path d="M 8 8 Q 30 30 12 50 Q -6 70 24 90 Q 50 105 32 118" stroke="#8B5A3C" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeDasharray="3 4" />
              <circle cx="32" cy="118" r="3" fill="#C9A66B" />
            </svg>
          </div>
        </aside>
        <article className="fs-column">
          <div className="fs-eyebrow">
            <span>Vol. III</span><span className="fs-rule" aria-hidden /><span>An invitation, lightly edited</span>
          </div>
          <h1 className="fs-headline">
            <span className="fs-drop">A</span>place to write<em> slowly,</em>
            <span className="fs-headline-ornament" aria-hidden> ❦ </span>and read<em> well.</em>
          </h1>
          <p className="fs-deck">FluxSlate is a notebook for ideas you'd rather not lose to a chat log. Drop in clippings. Annotate them. Cross-link a recipe to a field note to a forgotten letter. The slate keeps everything; nothing leaves unless you tell it to.</p>
          <div className="fs-actions">
            <button className="fs-btn fs-btn--ink" onClick={() => onStart?.("new-entry")}>Open a fresh page<span className="fs-btn-glyph">→</span></button>
            <button className="fs-btn fs-btn--ghost" onClick={() => onStart?.("import")}>Import a notebook</button>
          </div>
          <section className="fs-recent">
            <div className="fs-recent-head">
              <h2>From your shelf</h2>
              <div className="fs-recent-meta">last opened · most recent first</div>
            </div>
            {recent.length === 0 ? (
              <div className="fs-recent-empty" onClick={() => onStart?.("import")}>
                <div className="fs-shelf-intro">Your shelf is empty — three ways to begin a commonplace book.</div>
                <div className="fs-shelf-cards">
                  <button
                    className="fs-shelf-card"
                    onClick={(e) => { e.stopPropagation(); onStart?.("import"); }}
                  >
                    <span className="fs-shelf-card-title">Open a folder</span>
                    <span className="fs-shelf-card-desc">Begin with a local library.</span>
                    <span className="fs-shelf-stamp">Local</span>
                  </button>
                  <button
                    className="fs-shelf-card"
                    onClick={(e) => { e.stopPropagation(); onStart?.("import"); }}
                  >
                    <span className="fs-shelf-card-title">Import Markdown</span>
                    <span className="fs-shelf-card-desc">Bring an old notebook forward.</span>
                    <span className="fs-shelf-stamp">Draft</span>
                  </button>
                  <button
                    className="fs-shelf-card"
                    onClick={(e) => { e.stopPropagation(); onStart?.("new-entry"); }}
                  >
                    <span className="fs-shelf-card-title">A fresh page</span>
                    <span className="fs-shelf-card-desc">Start a new entry, nothing to sign up for.</span>
                    <span className="fs-shelf-stamp">No cloud</span>
                  </button>
                </div>
              </div>
            ) : (
              <ol className="fs-recent-list">
                {recent.map((r, i) => (
                  <li
                    key={r.path}
                    className={"fs-recent-row" + (annot === i ? " is-annot" : "")}
                    onMouseEnter={() => setAnnot(i)}
                    onClick={() => onOpenRecent?.(r)}
                  >
                    <span className="fs-recent-num">{String(i + 1).padStart(2, "0")}</span>
                    <span className="fs-recent-title">{r.name}</span>
                    <span className="fs-recent-author">{folderName(r.root)}</span>
                    <span className="fs-recent-date">{formatOpened(r.openedAt)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <blockquote className="fs-pullquote">"A commonplace book is a drawer where the unfinished thought<em> waits, patient, for tomorrow.</em>"<cite>— marginalia found in a 1923 first edition</cite></blockquote>
        </article>
        <aside className="fs-ribbon">
          <div className="fs-ribbon-strip" aria-hidden />
          <div className="fs-toc">
            <div className="fs-toc-head">contents</div>
            <ol>
              <li>i.&nbsp;&nbsp;welcome</li>
              <li>ii.&nbsp; index</li>
              <li>iii.&nbsp;cuttings</li>
              <li>iv.&nbsp; shelf</li>
              <li>v.&nbsp;&nbsp;archive</li>
            </ol>
            <div className="fs-toc-foot"><span className="fs-bookmark" aria-hidden />page xlii</div>
          </div>
        </aside>
      </section>
      <footer className="fs-footer">
        <span>set in cormorant garamond &amp; source serif · printed at home</span>
        <span className="fs-footer-glyph" aria-hidden>※</span>
        <span>fluxslate · summitflux</span>
      </footer>
    </main>
  );
}
const styles = `
.fs-page { position: relative; min-height: 100vh; width: 100%;
  background: repeating-linear-gradient(0deg, transparent 0 28px, rgba(139, 90, 60, 0.04) 28px 29px), radial-gradient(1200px 800px at 30% 0%, rgba(201, 166, 107, 0.18), transparent 60%), radial-gradient(900px 500px at 100% 100%, rgba(139, 90, 60, 0.08), transparent 60%), var(--bg, #F4EFE6);
  color: var(--fg, #2A241B); font-family: var(--font-body, 'Source Serif 4', Georgia, serif); font-feature-settings: "kern", "liga", "onum"; overflow: hidden; }
.fs-spine { position: absolute; left: 0; top: 0; bottom: 0; width: 36px;
  background: linear-gradient(90deg, rgba(0,0,0,0.18), rgba(0,0,0,0) 80%), repeating-linear-gradient(0deg, #5C3F2A 0 4px, #4A311F 4px 8px); box-shadow: 6px 0 14px rgba(43, 36, 27, 0.18); }
.fs-deckle { position: absolute; right: -2px; top: 0; bottom: 0; width: 14px; background-image: radial-gradient(circle at 100% 50%, transparent 6px, var(--bg) 6.5px); background-size: 14px 14px; background-repeat: repeat-y; opacity: 0.7; }
.fs-masthead { position: relative; z-index: 2; display: flex; justify-content: space-between; padding: 18px 56px 18px 64px; font-family: var(--font-mono, 'Iosevka', monospace); font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--muted, #6B6053); border-bottom: 1px solid rgba(43, 36, 27, 0.22); }
.fs-grid { position: relative; z-index: 2; display: grid; grid-template-columns: 140px minmax(0, 1fr) 220px; gap: 56px; padding: clamp(36px, 6vh, 80px) clamp(40px, 5vw, 80px) 40px 64px; max-width: 1500px; }
.fs-margin { position: relative; border-right: 1px dashed rgba(139, 90, 60, 0.4); padding-right: 18px; }
.fs-margin-stack { display: flex; flex-direction: column; gap: 16px; padding-top: 60px; }
.fs-margin-note { font-family: var(--font-display, 'Cormorant Garamond', serif); font-style: italic; font-size: 16px; color: var(--accent, #8B5A3C); transform: rotate(var(--rot, 0deg)); display: inline-block; padding-left: 6px; border-left: 2px solid rgba(139, 90, 60, 0.4); }
.fs-margin-doodle { width: 60px; height: 120px; margin-top: 24px; opacity: 0.7; }
.fs-column { max-width: 720px; }
.fs-eyebrow { display: flex; align-items: center; gap: 14px; font-family: var(--font-mono, monospace); font-size: 11px; letter-spacing: 0.3em; text-transform: uppercase; color: var(--muted); margin-bottom: 16px; }
.fs-rule { flex: 0 0 60px; height: 1px; background: var(--accent, #8B5A3C); opacity: 0.6; }
.fs-headline { font-family: var(--font-display, 'Cormorant Garamond', serif); font-weight: 500; font-size: clamp(48px, 6.5vw, 92px); line-height: 1.04; letter-spacing: -0.012em; margin: 0 0 24px; }
.fs-drop { float: left; font-size: 96px; line-height: 0.86; padding: 6px 12px 0 0; color: var(--accent, #8B5A3C); font-family: var(--font-display); }
.fs-headline em { font-style: italic; color: var(--accent, #8B5A3C); font-family: var(--font-display); }
.fs-headline-ornament { color: var(--accent-2, #C9A66B); font-style: normal; }
.fs-deck { font-size: 19px; line-height: 1.62; max-width: 60ch; color: var(--fg); margin: 0 0 32px; text-indent: 1em; }
.fs-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 56px; }
.fs-btn { font-family: var(--font-display, 'Cormorant Garamond', serif); font-size: 17px; font-style: italic; cursor: pointer; padding: 12px 22px; border-radius: var(--radius, 4px); background: transparent; color: var(--fg); border: 1.5px solid var(--fg); display: inline-flex; align-items: center; gap: 10px; transition: background 160ms, color 160ms, transform 160ms; }
.fs-btn:hover { transform: translateY(-1px); }
.fs-btn--ink { background: var(--fg); color: var(--bg); }
.fs-btn--ink:hover { background: var(--accent); border-color: var(--accent); }
.fs-btn--ghost { color: var(--accent); border-color: var(--accent); background: rgba(255,255,255,0.4); }
.fs-btn--ghost:hover { background: var(--accent); color: var(--bg); }
.fs-btn--quiet { border-color: transparent; color: var(--muted); padding-left: 4px; }
.fs-btn--quiet:hover { color: var(--fg); border-color: var(--muted); padding-left: 22px; }
.fs-btn-glyph { font-family: var(--font-mono); font-style: normal; font-size: 14px; }
.fs-recent { border-top: 1px solid rgba(43, 36, 27, 0.22); padding-top: 22px; margin-bottom: 56px; }
.fs-recent-head { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 12px; }
.fs-recent h2 { font-family: var(--font-display); font-weight: 500; font-style: italic; font-size: 28px; margin: 0; }
.fs-recent-meta { font-family: var(--font-mono, monospace); font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--muted); }
.fs-recent-list { list-style: none; padding: 0; margin: 0; }
.fs-recent-row { display: grid; grid-template-columns: 36px 1fr auto auto; gap: 18px; align-items: baseline; padding: 10px 0; border-bottom: 1px dotted rgba(139, 90, 60, 0.32); cursor: pointer; transition: padding 200ms, color 200ms; }
.fs-recent-row:hover, .fs-recent-row.is-annot { padding-left: 12px; background: linear-gradient(90deg, rgba(201, 166, 107, 0.18), transparent 90%); }
.fs-recent-num { font-family: var(--font-mono); font-size: 11px; color: var(--accent); }
.fs-recent-title { font-family: var(--font-display); font-style: italic; font-size: 19px; }
.fs-recent-author { font-size: 14px; color: var(--muted); font-style: italic; }
.fs-recent-date { font-family: var(--font-mono); font-size: 11px; color: var(--muted); letter-spacing: 0.1em; }
.fs-recent-empty { display: block; width: 100%; text-align: left; padding: 4px 0 8px; border: 0; background: transparent; }
.fs-pullquote { margin: 0 0 24px; padding: 18px 28px; border-left: 3px solid var(--accent, #8B5A3C); font-family: var(--font-display, serif); font-size: 22px; line-height: 1.4; font-style: italic; color: var(--fg); background: rgba(255, 255, 255, 0.4); }
.fs-pullquote em { color: var(--accent); }
.fs-pullquote cite { display: block; font-size: 12px; font-style: normal; letter-spacing: 0.2em; text-transform: uppercase; color: var(--muted); margin-top: 10px; font-family: var(--font-mono); }
.fs-ribbon { position: relative; padding-left: 16px; padding-top: 56px; }
.fs-ribbon-strip { position: absolute; right: 0; top: -10px; width: 28px; height: 320px; background: linear-gradient(180deg, var(--accent, #8B5A3C), #5C3F2A); box-shadow: 0 4px 8px rgba(43, 36, 27, 0.25); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 92%, 0 100%); }
.fs-toc { font-family: var(--font-display, 'Cormorant Garamond', serif); border: 1px solid rgba(43, 36, 27, 0.18); padding: 22px; background: rgba(255, 255, 255, 0.45); }
.fs-toc-head { font-family: var(--font-mono, monospace); font-size: 10px; letter-spacing: 0.32em; text-transform: uppercase; color: var(--muted); margin-bottom: 12px; }
.fs-toc ol { list-style: none; padding: 0; margin: 0 0 24px; }
.fs-toc li { font-size: 17px; line-height: 1.7; font-style: italic; }
.fs-toc-foot { display: flex; align-items: center; gap: 10px; font-family: var(--font-mono); font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--muted); padding-top: 12px; border-top: 1px solid rgba(43, 36, 27, 0.18); }
.fs-bookmark { width: 12px; height: 22px; background: var(--accent, #8B5A3C); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 78%, 0 100%); }
.fs-footer { position: relative; z-index: 2; display: flex; align-items: center; gap: 18px; justify-content: center; padding: 18px 24px 32px; border-top: 1px solid rgba(43, 36, 27, 0.18); font-family: var(--font-mono, monospace); font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--muted); }
.fs-footer-glyph { font-family: var(--font-display); font-style: italic; font-size: 18px; color: var(--accent-2, #C9A66B); }
@media (max-width: 1100px) { .fs-grid { grid-template-columns: 1fr; gap: 36px; padding-left: 80px; } .fs-margin, .fs-ribbon { display: none; } }
`;
