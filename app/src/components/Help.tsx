import { useEffect } from "react";
import { useAppStore } from "../store/appStore";
import { HIGHLIGHT_LANGUAGES, highlightLanguageCount } from "../lib/codeLanguages";

export function Help() {
  const toggleHelp = useAppStore((s) => s.toggleHelp);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        toggleHelp();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [toggleHelp]);

  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
        onClick={toggleHelp}
      />

      <div className="fixed inset-0 z-50 flex items-center justify-center p-8 pointer-events-none">
        <div role="dialog" aria-modal="true" aria-label="FluxSlate Help" className="pointer-events-auto w-full max-w-[720px] max-h-[85vh] bg-fp-bg-secondary border border-fp-border rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-fp-border flex-shrink-0">
            <div className="flex items-center gap-3">
              <img src="/fluxslate-64.png" alt="" className="w-7 h-7" />
              <div>
                <h2 className="text-base font-semibold text-fp-text">FluxSlate Help</h2>
                <p className="text-[11px] text-fp-text-muted">v0.3.2</p>
              </div>
            </div>
            <button
              onClick={toggleHelp}
              title="Close (Esc)"
              className="p-1.5 rounded-md text-fp-text-secondary hover:text-fp-text hover:bg-fp-surface transition-colors"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7 help-content">

            {/* ── Welcome ── */}
            <Section icon="sparkle" title="Welcome to FluxSlate">
              <p>
                FluxSlate is a free, offline desktop writing app. You open a folder, and FluxSlate
                works on the files in it: notes, page-aware documents, Markdown and code files are
                plain files on your own disk. There is no account. Code files get syntax
                highlighting for {highlightLanguageCount} languages.
              </p>
            </Section>

            {/* ── Getting Started ── */}
            <Section icon="rocket" title="Getting Started">
              <ul>
                <li>Click <Kbd>Open folder</Kbd> to choose the folder you want to work in; its files appear in the file tree</li>
                <li>Click <Kbd>New note</Kbd> in the header to start a new note</li>
                <li>In the file tree you can create, rename and delete files</li>
                <li>Use the <Kbd>Layout mode</Kbd> toggle in the header to switch a note between Note and Document layout</li>
              </ul>
            </Section>

            {/* ── Notes vs Docs ── */}
            <Section icon="pen" title="Notes & Documents">
              <H4>Notes</H4>
              <p>
                Rich text in a continuous flow. Markdown files open as formatted text and save back
                as Markdown.
              </p>
              <H4>Documents</H4>
              <p>
                The same editor with real page sizes (Letter, A4 and others), margins and page breaks.
              </p>
              <H4>Rich Text</H4>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1 mt-2">
                <Feature label="Headings" desc="Section titles" />
                <Feature label="Lists" desc="Bullet, numbered and task lists" />
                <Feature label="Tables" desc="Insert from the format toolbar" />
                <Feature label="Images" desc="Insert from the / command menu, or paste or drop an image file" />
                <Feature label="Block quotes" desc="Indented quote blocks" />
                <Feature label="Callouts" desc="Highlighted note blocks" />
                <Feature label="Columns" desc="Side-by-side text" />
                <Feature label="Bold / Italic / Underline" desc="Ctrl+B, Ctrl+I, Ctrl+U" />
              </div>
              <p className="mt-3">
                Insert blocks from the format toolbar or the <Key>/</Key> command menu. Equations are
                LaTeX, rendered offline with KaTeX. A range copied in FluxSheets pastes into a note as
                a real table.
              </p>
            </Section>

            {/* ── Code Editor ── */}
            <Section icon="code" title="Code Files">
              <p>
                Code files have syntax highlighting for {highlightLanguageCount} languages. Code
                blocks inside notes are not highlighted.
              </p>
              <H4>Supported Languages</H4>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {HIGHLIGHT_LANGUAGES.map((lang) => (
                  <span key={lang} className="px-2 py-0.5 text-[11px] bg-fp-surface border border-fp-border rounded-md text-fp-text-secondary">
                    {lang}
                  </span>
                ))}
              </div>
            </Section>

            {/* ── Working with files ── */}
            <Section icon="tabs" title="Working with Files">
              <ul>
                <li>File tree for the opened folder: create, rename and delete files</li>
                <li>Open several files in tabs</li>
                <li>An outline of the headings of the current file</li>
                <li>Quick open (Ctrl+P) jumps to a file by name</li>
                <li>Find and replace in a file, and find in files across the folder</li>
                <li>Named sessions: save and reopen a set of open files</li>
                <li>Text encoding and line-ending choice per file</li>
              </ul>
            </Section>

            {/* ── Focus and habits ── */}
            <Section icon="pen" title="Focus & Habits">
              <ul>
                <li><strong>Focus mode</strong> (<Key>F11</Key>) hides the file tree and outline and centres the page. Escape leaves it.</li>
                <li><strong>Writing goals</strong> with a word-count target</li>
                <li><strong>Macro recorder</strong> records typing, saves it, and replays it</li>
              </ul>
            </Section>

            {/* ── Export ── */}
            <Section icon="file" title="Export">
              <p>
                Choose <strong>More &gt; Export PDF</strong> to export the current document as a PDF,
                using the document's page size.
              </p>
            </Section>

            {/* ── Keyboard Shortcuts ── */}
            <Section icon="keyboard" title="Keyboard Shortcuts">
              <div className="space-y-0.5">
                <ShortcutGroup title="Files">
                  <Shortcut keys="Ctrl+S" action="Save" />
                  <Shortcut keys="Ctrl+P" action="Quick open" />
                  <Shortcut keys="Ctrl+Shift+F" action="Find in files" />
                </ShortcutGroup>
                <ShortcutGroup title="Editing">
                  <Shortcut keys="Ctrl+F" action="Find" />
                  <Shortcut keys="Ctrl+H" action="Find & replace" />
                  <Shortcut keys="Ctrl+Z" action="Undo" />
                  <Shortcut keys="Ctrl+Y" action="Redo" />
                  <Shortcut keys="Ctrl+Shift+Z" action="Redo" />
                  <Shortcut keys="Ctrl+B" action="Bold (notes)" />
                  <Shortcut keys="Ctrl+I" action="Italic (notes)" />
                  <Shortcut keys="Ctrl+U" action="Underline (notes)" />
                  <Shortcut keys="Tab" action="Indent in lists" />
                  <Shortcut keys="Shift+Tab" action="Outdent in lists" />
                  <Shortcut keys="Ctrl+Shift+E" action="Suggesting mode" />
                  <Shortcut keys="Ctrl+Shift+M" action="Macro recorder" />
                </ShortcutGroup>
                <ShortcutGroup title="View">
                  <Shortcut keys="F11" action="Focus mode" />
                  <Shortcut keys="F1" action="Help" />
                  <Shortcut keys="Escape" action="Close dialogs and focus mode" />
                </ShortcutGroup>
              </div>
            </Section>

            {/* ── Privacy ── */}
            <Section icon="info" title="Privacy & Network">
              <ul>
                <li>Writing, saving and exporting work fully offline</li>
                <li>Images from the web load only in documents where you allow them, and only over HTTPS</li>
                <li>Link previews (the Bookmark block) are fetched only when you enter a link and apply it</li>
                <li>Voice typing (the microphone button) is off until you turn it on and confirm a notice. While it is on, what you say is sent to your system's online speech service (Microsoft's on Windows) to be turned into text.</li>
              </ul>
            </Section>

            {/* ── Updates ── */}
            <Section icon="info" title="Updates">
              <p>
                FluxSlate never checks for updates by itself. New versions are published at jamesmulroy.com/git/; to update, download the installer from there and run it. Your files stay where they are.
              </p>
            </Section>


            {/* ── About ── */}
            <div className="pt-4 border-t border-fp-border text-center space-y-2">
              <div className="flex items-center justify-center gap-3">
                <img src="/fluxslate-64.png" alt="" className="w-10 h-10" />
                <div className="text-left">
                  <p className="text-sm font-semibold text-fp-text">FluxSlate v0.3.2</p>
                  <p className="text-[11px] text-fp-text-muted">A free, offline writing app</p>
                </div>
              </div>
              <p className="text-[11px] text-fp-text-muted">
                Built with Tauri, React, and TipTap
              </p>
              <p className="text-[11px] text-fp-text-muted">
                &copy; 2026 SummitFlux LLC. All rights reserved.
              </p>
            </div>

          </div>
        </div>
      </div>
    </>
  );
}


/* ── Sub-components ── */

function Section({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="flex items-center gap-2.5 mb-3">
        <SectionIcon type={icon} />
        <h3 className="text-sm font-semibold text-fp-text">{title}</h3>
      </div>
      <div className="pl-8 text-[13px] text-fp-text-secondary leading-relaxed space-y-2">
        {children}
      </div>
    </section>
  );
}

function SectionIcon({ type }: { type: string }) {
  const cls = "w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0";
  const svgCls = "w-3 h-3";

  switch (type) {
    case "sparkle":
      return (
        <div className={`${cls} bg-fp-accent/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="var(--fp-accent)">
            <path d="M8 0l2.2 5.8L16 8l-5.8 2.2L8 16l-2.2-5.8L0 8l5.8-2.2z" />
          </svg>
        </div>
      );
    case "rocket":
      return (
        <div className={`${cls} bg-emerald-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#10b981" strokeWidth="1.5" strokeLinecap="round">
            <path d="M8 1c3 2 5 6 5 10H3c0-4 2-8 5-10z" />
            <circle cx="8" cy="7" r="1.5" />
            <path d="M3 11l-1 4 3-2M13 11l1 4-3-2" />
          </svg>
        </div>
      );
    case "pen":
      return (
        <div className={`${cls} bg-violet-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#8b5cf6" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 14l1.5-5L12 1l2 2-8.5 8.5z" />
            <path d="M10 3l2 2" />
          </svg>
        </div>
      );
    case "code":
      return (
        <div className={`${cls} bg-blue-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round">
            <path d="M5 3L1 8l4 5M11 3l4 5-4 5" />
          </svg>
        </div>
      );
    case "split":
      return (
        <div className={`${cls} bg-cyan-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#06b6d4" strokeWidth="1.5" strokeLinecap="round">
            <rect x="1" y="2" width="14" height="12" rx="1.5" />
            <path d="M8 2v12" />
          </svg>
        </div>
      );
    case "file":
      return (
        <div className={`${cls} bg-amber-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round">
            <path d="M3 1h7l4 4v10H3V1z" />
            <path d="M10 1v4h4" />
          </svg>
        </div>
      );
    case "tabs":
      return (
        <div className={`${cls} bg-pink-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#ec4899" strokeWidth="1.5" strokeLinecap="round">
            <path d="M1 5h14v9H1z" />
            <path d="M1 5l2-3h4l2 3" />
            <path d="M9 5l1-2h3l1 2" />
          </svg>
        </div>
      );
    case "keyboard":
      return (
        <div className={`${cls} bg-indigo-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#6366f1" strokeWidth="1.3" strokeLinecap="round">
            <rect x="1" y="3" width="14" height="10" rx="1.5" />
            <path d="M4 6h1M7 6h2M11 6h1M4 9h1M7 9h2M11 9h1M5 12h6" />
          </svg>
        </div>
      );
    case "gear":
      return (
        <div className={`${cls} bg-slate-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#94a3b8" strokeWidth="1.3">
            <circle cx="8" cy="8" r="2.5" />
            <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3 3l1.5 1.5M11.5 11.5L13 13M13 3l-1.5 1.5M4.5 11.5L3 13" />
          </svg>
        </div>
      );
    case "font":
      return (
        <div className={`${cls} bg-rose-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#f43f5e" strokeWidth="1.5" strokeLinecap="round">
            <path d="M3 13L8 2l5 11M4.5 10h7" />
          </svg>
        </div>
      );
    case "info":
      return (
        <div className={`${cls} bg-teal-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#14b8a6" strokeWidth="1.5">
            <circle cx="8" cy="8" r="6" />
            <path d="M8 5v0.5M8 7.5v4" strokeLinecap="round" />
          </svg>
        </div>
      );
    case "tip":
      return (
        <div className={`${cls} bg-yellow-500/20`}>
          <svg className={svgCls} viewBox="0 0 16 16" fill="none" stroke="#eab308" strokeWidth="1.5" strokeLinecap="round">
            <path d="M5 13h6M6 15h4" />
            <path d="M5 10c-1.5-1.5-2-3.5-1-5.5C5 2 7 1 8 1s3 1 4 3.5c1 2 .5 4-1 5.5-.5.5-1 1.5-1 2.5v.5H6v-.5c0-1-.5-2-1-2.5z" />
          </svg>
        </div>
      );
    default:
      return <div className={`${cls} bg-fp-surface`} />;
  }
}

function H4({ children }: { children: React.ReactNode }) {
  return <h4 className="text-xs font-semibold text-fp-text uppercase tracking-wider mt-3 mb-1">{children}</h4>;
}

function Feature({ label, desc }: { label: string; desc: string }) {
  return (
    <div className="py-0.5">
      <span className="text-fp-text font-medium">{label}</span>
      <span className="text-fp-text-muted"> — {desc}</span>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 bg-fp-surface border border-fp-border rounded text-[11px] font-medium text-fp-accent mx-0.5">
      {children}
    </span>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center px-1.5 py-0.5 bg-fp-surface border border-fp-border rounded text-[11px] font-mono text-fp-text mx-0.5">
      {children}
    </kbd>
  );
}

function ShortcutGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <h4 className="text-[11px] font-semibold text-fp-text-muted uppercase tracking-wider mb-1.5">{title}</h4>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Shortcut({ keys, action }: { keys: string; action: string }) {
  return (
    <div className="flex items-center justify-between py-1 px-2 rounded hover:bg-fp-surface/50 transition-colors">
      <span className="text-[12px] text-fp-text-secondary">{action}</span>
      <kbd className="text-[11px] font-mono px-2 py-0.5 bg-fp-surface border border-fp-border rounded text-fp-text min-w-[80px] text-center">
        {keys}
      </kbd>
    </div>
  );
}
