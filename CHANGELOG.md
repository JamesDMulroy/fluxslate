# Changelog

## [0.3.4]

### Fixed
- **Installer:** Setup no longer asks about removing earlier settings and data when the data folders exist but are empty.

### Changed
- **Notices:** The third-party notice lists are regenerated from the current locked dependencies.

## [0.3.3]

### Fixed
- **Installer:** Setup asks about removing earlier settings and data only when some exist, and keeps them unless you choose otherwise. A silent install never asks and keeps them.

### Security
- **Dependencies:** Tauri is updated to 2.13. The Linux window libraries it brings in no longer include the old glib version that had a known advisory.

## [0.3.2]

### Security
- **Embeds and bookmarks:** An embed stored in a document is shown only when its address is https and on the allowed list. A bookmark link is used only when it is a web (http, https) address.
- **Removed:** Unused code for plugins, publishing, workspace webhooks and button actions, which could send requests or open addresses without checks.
- **Dependencies:** The JSON library is updated to a version without known advisories.

## [0.3.1]

### Security
- **Word import:** The library that reads .docx files is updated to a version without known advisories.
- **File access:** The app's own lists of approved files and folders can no longer be opened or changed through the editor's file commands, and the folder that holds them can no longer be moved or deleted there (this mattered on macOS and Linux).
- **Removed:** An unused command that reported the Git repository of a path.

## [0.3.0]

FluxSlate is free from this release: there is no licence, trial or paid tier.

### Changed
- **Open tabs are remembered across restarts** without storing the text of
  file-backed notes; the text is read again from the file. State saved by 0.2.1
  loads unchanged.
- **Insert Section Break inserts a real section-break node.** It used to become a
  plain horizontal rule and was lost on save; it now survives the markdown round
  trip as `<hr data-type="section-break">`.
- **Help is reachable** from More > Help and F1, and says only what the app does.
- **Editors have an accessible name.**
- Macro recording ignores programmatic loads.

### Privacy
- An `http:` image never renders, even inside a document.
- Pasted web content fetches remote images only when the document allows remote
  images, and only over https (checked again on every redirect). Otherwise
  nothing is fetched and the image shows its placeholder.

### Removed
- Split preview, the add-comment control, the status-bar language select, vim
  mode and the dead code-editor settings. Stored 0.2.1 settings that name them
  are dropped on load.
- The unused Tauri `fs` and `dialog` plugins (Rust and JavaScript sides).
- Unreachable modules: 17 components and the EPUB, LaTeX and offline-sync
  libraries. Export is PDF only; there is no Print command (see README, Known
  limits).

### Dependencies
- `npm audit` reports 0 findings (tiptap 3.35, katex 0.19.1, mermaid 12.3.0).

## [0.2.1] - 2026-04-10

### Fixed
- Restored App.tsx from minimal stub to full 720-line application shell wiring all components
- Restored api/bridge.ts from minimal stub to full 499-line API bridge (initApiBridge + all REST action handlers)
- PomodoroTimer CSS variables corrected (zn- → fp-)

### Added
- FullTextSearch.tsx: real full-text search across all open tabs with highlighted match lines, line numbers, expand/collapse per tab, case-sensitive toggle, and result counts
- DocumentBrowser: full-text search panel toggled via AlignLeft button in header
- DailyNotesPanel: wired into App.tsx + store; Ctrl+Shift+D shortcut; Command Palette entry; Escape to close
- FolderSidebar: wired into App.tsx as fixed left overlay + store; Ctrl+Shift+F shortcut; Command Palette entry; default export fix
- BatchOperations: wired into App.tsx panel area + store; Command Palette entry; Escape to close
- SuggestingPanel: wired into App.tsx with editor instance via window.__fluxslateEditor global; Command Palette entry "Suggested Edits Panel"
- RichEditor: exposes TipTap editor instance globally as window.__fluxslateEditor on every editor change
- aiWriter.ts: replaced stubs with real local implementations — analyzeText() detects grammar issues (doubled words, spacing), style issues (passive voice, adverb density, sentence length, weak openers), tone (formal/casual/neutral/inquisitive); improveText() applies simplify/formal/casual transforms locally without external API
- bridge.ts: 4 new API handlers — toggleDailyNotes, toggleFolderSidebar, toggleBatchOperations, toggleSuggestingPanel
- WorkspaceIntelligencePanel: wired in App.tsx with store toggle + Command Palette entry; local RAG search, transclusion preview, equation export, collab server config
- WorkflowAutomationPanel: wired in App.tsx with store toggle + Command Palette entry; metadata property injection, filtered collection views, workspace profiles, template records
- PluginManager: wired in App.tsx modal with store toggle + Command Palette entry
- PomodoroTimer: wired in App.tsx floating overlay with store toggle + Command Palette entry
- KeyboardShortcutsPanel: wired in App.tsx modal with store toggle + Command Palette entry (F2) + expanded to 30 shortcuts across 4 categories
- APIWebhooks: refactored from stub-prop pattern to self-contained internal state; real add/toggle/test/delete with 6 event types and theme-correct styling
- ShareSettings: refactored from stub-prop pattern to self-contained; copy link, access picker, future sync note
- Store: 5 new showX/toggleX pairs (pluginManager, keyboardShortcuts, pomodoro, workspaceIntelligence, workflowAutomation)
- CommandPalette: new panel entries (daily-notes, folder-sidebar, batch-operations, suggesting-panel, plugin manager, keyboard shortcuts, pomodoro, workspace intelligence, workflow automation, share settings, api webhooks)
- Keyboard shortcuts: Ctrl+Shift+D (Daily Notes), Ctrl+Shift+F (Folder Sidebar), F2 (Keyboard Shortcuts panel)

## [0.2.0] - 2026-04-07
### Added
- Document engine with 1000+ functions
- Rich text editor with formatting toolbar
- Template system with field extraction
- Export to PDF, DOCX, HTML, Markdown
- Theme switching (5 themes)
- Build and QC artifacts
