# FluxSlate: product description (0.3.2)

FluxSlate is a free, offline desktop writing app for Windows. You open a folder, and FluxSlate works on the
files in it: notes, page-aware documents, Markdown and code are plain files on your own disk. There is no
account. Nothing is sent over the network except by the features listed under "Privacy and network".

This document describes only what 0.3.2 does. Each feature below is reachable from the app's own windows,
menus or keyboard shortcuts.

## Writing

- **Notes**: rich text in a continuous flow. Markdown files open as formatted text and save back as Markdown.
- **Documents**: the same editor with real page sizes (Letter, A4 and others), margins and page breaks.
  Switch any note between Note and Document layout in the header.
- **Rich text**: headings, lists, task lists, tables, images, block quotes, callouts and columns,
  inserted from the format toolbar or the `/` command menu.
- **Equations**: LaTeX equations rendered with KaTeX, offline.
- **Code files**: syntax highlighting for highlight.js's common languages. Code blocks inside notes are not
  highlighted.
- **Tables from FluxSheets**: a range copied in FluxSheets pastes into a note as a real table.

## Working with files

- File tree for the opened folder: create, rename and delete files.
- Tabs, an outline of the headings, quick open, find and replace in a file, and find in files across the folder.
- Named sessions: save and reopen a set of open files.
- Text encoding and line-ending choice per file.

## Focus and habits

- Focus mode (F11): hides the file tree and outline and centres the page.
- Writing goals with a word-count target.
- Macro recorder: record typing, save it, and replay it.

## Output

- Export to PDF, using the document's page size (from the More menu).

## Privacy and network

- Writing, saving and exporting work fully offline.
- Images from the web load only in documents where you allow them, and only over HTTPS.
- Link previews (the Bookmark block) are fetched only when you enter a link and apply it.
- Voice typing (the microphone button) is off until you turn it on and confirm a notice. While it is on, what you
  say is sent to your system's online speech service (Microsoft's on Windows) to be turned into text.
- See PRIVACY.md for details.

## Not in 0.3.2

- There is no database view, wiki or backlinks panel, version-diff viewer, web clipper or knowledge graph.
- Only PDF export is available; there is no HTML, Markdown, Word or LaTeX export and no Print command in the app.
  To print, export a PDF and print that.
