import type { Tab, Settings } from "../types";
import { PAGE_SIZES } from "../types";
import { marked } from "marked";
import DOMPurify from "dompurify";
import katex from "katex";
import katexCss from "katex/dist/katex.min.css?inline";
import { invoke } from "./safeTauri";
import { writeTextFile } from "./fs-bridge";
import { classifyImageSrc, isRemoteAllowedFor } from "./remoteImages";

// KaTeX CSS inlined so print/export never fetch a remote stylesheet. The
// @font-face rules are dropped: math falls back to local fonts and the output
// stays self-contained.
const KATEX_CSS = katexCss.replace(/@font-face\s*\{[^}]*\}/g, "");

export function gateRemoteImagesForPrint(html: string, allowed: boolean): string {
  // <source> (in <picture>/<video>) and srcset/sizes can load remote files on their own: drop them.
  const withoutSources = html.replace(/<source\b[^>]*>/gi, "");
  return withoutSources.replace(/<img\b[^>]*>/gi, (rawTag) => {
    const tag = rawTag.replace(/\s+(?:srcset|sizes)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    const match = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!match) return tag;
    const src = match[1] ?? match[2] ?? match[3] ?? "";
    const kind = classifyImageSrc(src);
    const remote = kind === "remote";
    const resolvesToHttp = /^http:\/\//i.test(src.trim()) || src.trim().startsWith("//");
    if (remote && resolvesToHttp) {
      let host = "remote host";
      try { host = new URL(src.trim().startsWith("//") ? `http:${src.trim()}` : src.trim()).host || host; } catch { /* invalid URL */ }
      return `[image from ${host} cannot be shown here]`;
    }
    if ((remote && !allowed) || kind === "neither") {
      let host = "remote host";
      if (remote) { try { host = new URL(src.startsWith("//") ? `https:${src}` : src).host || host; } catch { /* invalid URL */ } }
      return `[image from ${host} not loaded]`;
    }
    return tag;
  });
}

/**
 * Print the content of a tab via a hidden iframe + native OS print dialog.
 * This gives real printer discovery, page setup, copies, etc.
 */
export function printTab(tab: Tab, settings: Settings) {
  // The body is written into a same-origin iframe (iframeDoc.write below), so any
  // script/event-handler markup in note content would execute with full app
  // privileges. Sanitize everything before it reaches the iframe.
  const body = gateRemoteImagesForPrint(DOMPurify.sanitize(buildPrintBody(tab, settings)), isRemoteAllowedFor(tab.filePath ?? tab.id));
  const fontFamily = tab.language === "fluxslate"
    ? (tab.noteFontFamily ?? settings.noteFontFamily)
    : (settings.fontFamily);
  const fontSize = tab.language === "fluxslate"
    ? (tab.noteFontSize ?? settings.noteFontSize)
    : settings.fontSize;
  const lineHeight = tab.lineHeight ?? settings.lineHeight;

  // Use theme-aware colors for print preview; @media print forces black/white
  const isDark = settings.theme === "dark";
  const textColor = isDark ? "#e4e4ef" : "#000";
  const bgColor = isDark ? "#0a0a12" : "#fff";
  const codeBg = isDark ? "#16162a" : "#f5f5f5";
  const borderColor = isDark ? "#2a2a48" : "#ddd";
  const linkColor = isDark ? "#818cf8" : "#333";
  const quoteBorder = isDark ? "#6366f1" : "#999";
  const quoteColor = isDark ? "#9999b8" : "#555";
  const thBg = isDark ? "#1c1c36" : "#f0f0f0";

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escHtml(tab.title)} — FluxSlate</title>
<style>${KATEX_CSS}</style>
<style>
  @page { ${getPageCss(tab, settings)} }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: ${fontFamily};
    font-size: ${fontSize}px;
    line-height: ${lineHeight};
    color: ${textColor};
    background: ${bgColor};
  }
  @media print {
    body { color: #000; background: #fff; }
    code, pre { background: #f5f5f5 !important; border-color: #ddd !important; }
    blockquote { border-color: #999 !important; color: #555 !important; }
    th { background: #f0f0f0 !important; }
    a { color: #333 !important; }
  }
  h1 { font-size: 2em; font-weight: 700; margin: 0.67em 0; }
  h2 { font-size: 1.5em; font-weight: 600; margin: 0.83em 0; }
  h3 { font-size: 1.25em; font-weight: 600; margin: 1em 0; }
  p { margin: 0.5em 0; }
  a { color: ${linkColor}; text-decoration: underline; }
  code {
    background: ${codeBg};
    padding: 0.1em 0.35em;
    border-radius: 3px;
    font-family: "Cascadia Code", "Consolas", monospace;
    font-size: 0.9em;
  }
  pre {
    background: ${codeBg};
    padding: 12px 16px;
    border-radius: 6px;
    overflow-x: auto;
    font-family: "Cascadia Code", "Consolas", monospace;
    font-size: 0.85em;
    line-height: 1.5;
    border: 1px solid ${borderColor};
  }
  pre code { background: none; padding: 0; }
  blockquote {
    border-left: 3px solid ${quoteBorder};
    padding-left: 16px;
    margin: 1em 0;
    color: ${quoteColor};
    font-style: italic;
  }
  ul, ol { padding-left: 2em; }
  li { margin: 0.2em 0; }
  table { border-collapse: collapse; width: 100%; margin: 1em 0; }
  th, td { border: 1px solid ${borderColor}; padding: 6px 10px; text-align: left; }
  th { background: ${thBg}; font-weight: 600; }
  hr { border: none; border-top: 1px solid ${borderColor}; margin: 1.5em 0; }
  img { max-width: 100%; }
  mark { background: rgba(251, 191, 36, 0.4); padding: 0 0.2em; }
  .katex-display { overflow-x: auto; }
  .print-code { white-space: pre-wrap; word-wrap: break-word; }
</style>
</head>
<body>${body}</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "-9999px";
  iframe.style.width = "0";
  iframe.style.height = "0";
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!iframeDoc) {
    document.body.removeChild(iframe);
    return;
  }

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  // Wait for styles/fonts to load before printing
  iframe.onload = () => {
    setTimeout(() => {
      iframe.contentWindow?.print();
      // Clean up after dialog closes
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 300);
  };

  // Fallback if onload already fired (small documents)
  setTimeout(() => {
    if (iframe.parentNode) {
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) document.body.removeChild(iframe);
      }, 1000);
    }
  }, 800);
}

function getPageCss(tab: Tab, settings: Settings): string {
  if (tab.docMode === "doc") {
    const size = PAGE_SIZES[tab.pageSize ?? settings.defaultPageSize];
    const mt = tab.marginTop ?? settings.defaultMarginTop;
    const mb = tab.marginBottom ?? settings.defaultMarginBottom;
    const ml = tab.marginLeft ?? settings.defaultMarginLeft;
    const mr = tab.marginRight ?? settings.defaultMarginRight;
    return `size: ${size.widthIn}in ${size.heightIn}in; margin: ${mt}in ${mr}in ${mb}in ${ml}in;`;
  }
  return "margin: 0.75in;";
}

function escHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildPrintBody(tab: Tab, _settings: Settings): string {
  const lang = tab.language;

  // Rich note (TipTap JSON)
  if (lang === "fluxslate") {
    return tiptapJsonToHtml(tab.content);
  }

  // Markdown
  if (lang === "markdown") {
    return renderMarkdown(tab.content);
  }

  // LaTeX
  if (lang === "latex") {
    return renderLatex(tab.content);
  }

  // HTML — render directly
  if (lang === "html") {
    return tab.content;
  }

  // CSS — show as code
  if (lang === "css") {
    return `<pre class="print-code"><code>${escHtml(tab.content)}</code></pre>`;
  }

  // All other code languages
  return `<pre class="print-code"><code>${escHtml(tab.content)}</code></pre>`;
}

function tiptapJsonToHtml(content: string): string {
  if (!content) return "";
  try {
    const json = JSON.parse(content);
    return renderTiptapNode(json);
  } catch {
    // Fallback: treat as HTML
    return content;
  }
}

function renderTiptapNode(node: Record<string, unknown>): string {
  if (node.type === "text") {
    let text = escHtml(node.text as string || "");
    const marks = node.marks as Array<{ type: string; attrs?: Record<string, unknown> }> | undefined;
    if (marks) {
      for (const mark of marks) {
        switch (mark.type) {
          case "bold": text = `<strong>${text}</strong>`; break;
          case "italic": text = `<em>${text}</em>`; break;
          case "underline": text = `<u>${text}</u>`; break;
          case "strike": text = `<s>${text}</s>`; break;
          case "code": text = `<code>${text}</code>`; break;
          case "highlight": text = `<mark>${text}</mark>`; break;
          case "link": text = `<a href="${escHtml(String(mark.attrs?.href ?? ""))}">${text}</a>`; break;
          case "textStyle": {
            const styles: string[] = [];
            if (mark.attrs?.color) styles.push(`color:${mark.attrs.color}`);
            if (mark.attrs?.fontFamily) styles.push(`font-family:${mark.attrs.fontFamily}`);
            if (mark.attrs?.fontSize) styles.push(`font-size:${mark.attrs.fontSize}`);
            if (styles.length) text = `<span style="${styles.join(";")}">${text}</span>`;
            break;
          }
        }
      }
    }
    return text;
  }

  const children = (node.content as Array<Record<string, unknown>> | undefined) ?? [];
  const inner = children.map(renderTiptapNode).join("");

  switch (node.type) {
    case "doc": return inner;
    case "paragraph": {
      const attrs = node.attrs as { textAlign?: string } | undefined;
      const align = attrs?.textAlign && attrs.textAlign !== "left" ? ` style="text-align:${attrs.textAlign}"` : "";
      return `<p${align}>${inner || "<br>"}</p>`;
    }
    case "heading": {
      const attrs = node.attrs as { level?: number; textAlign?: string } | undefined;
      const level = attrs?.level ?? 1;
      const align = attrs?.textAlign && attrs.textAlign !== "left" ? ` style="text-align:${attrs.textAlign}"` : "";
      return `<h${level}${align}>${inner}</h${level}>`;
    }
    case "bulletList": return `<ul>${inner}</ul>`;
    case "orderedList": return `<ol>${inner}</ol>`;
    case "listItem": return `<li>${inner}</li>`;
    case "codeBlock": return `<pre><code>${inner}</code></pre>`;
    case "blockquote": return `<blockquote>${inner}</blockquote>`;
    case "horizontalRule": return `<hr>`;
    case "hardBreak": return `<br>`;
    default: return inner;
  }
}

function renderMarkdown(content: string): string {
  try {
    return marked.parse(content, { async: false }) as string;
  } catch {
    return `<pre>${escHtml(content)}</pre>`;
  }
}

function renderLatex(content: string): string {
  const trimmed = content.trim();
  const docMatch = trimmed.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = docMatch ? docMatch[1].trim() : trimmed;

  // Split into blocks and render each
  const blocks = body.split(/\n\n+/);
  return blocks.map((block) => {
    const b = block.trim();
    if (!b) return "";
    // If it looks like math, render with KaTeX
    if (b.startsWith("$$") || b.startsWith("\\") || b.includes("=") || b.includes("^") || b.includes("_")) {
      const math = b.replace(/^\$\$/, "").replace(/\$\$$/, "").trim();
      try {
        return `<div class="katex-display">${katex.renderToString(math, { displayMode: true, throwOnError: false })}</div>`;
      } catch {
        return `<pre>${escHtml(b)}</pre>`;
      }
    }
    return `<p>${escHtml(b)}</p>`;
  }).join("\n");
}

/**
 * Export as PDF via the native print dialog (select "Save as PDF" / "Microsoft Print to PDF").
 * Reuses printTab infrastructure with a clear PDF-oriented workflow.
 */
export function exportPdf(tab: Tab, settings: Settings) {
  printTab(tab, settings);
}

/**
 * Export the tab content as a DOCX (.docx) file via Tauri save dialog.
 */
export async function exportDocx(tab: Tab): Promise<void> {
  const { textToDocx, richToDocx } = await import("./docxUtils");
  const buffer =
    tab.language === "fluxslate"
      ? await richToDocx(tab.content, tab.title)
      : await textToDocx(tab.content, tab.title);

  const filePath = await invoke<string | null>("fs_pick_save_file", {
    defaultName: `${tab.title.replace(/[<>:"/\\|?*]/g, "_")}.docx`,
    filters: [{ name: "Word Document", extensions: ["docx"] }],
  });
  if (!filePath) return;
  await invoke("fs_write_file_bytes", { path: filePath, contents: Array.from(new Uint8Array(buffer)) });
}

/**
 * Export the tab content as a Markdown (.md) file via Tauri save dialog.
 */
export async function exportMarkdown(tab: Tab): Promise<void> {
  let md: string;
  if (tab.language === "fluxslate") {
    md = tiptapJsonToMarkdown(tab.content);
  } else if (tab.language === "markdown") {
    md = tab.content;
  } else {
    // Code or other — wrap in fenced code block
    md = `\`\`\`${tab.language}\n${tab.content}\n\`\`\`\n`;
  }

  const filePath = await invoke<string | null>("fs_pick_save_file", {
    defaultName: `${tab.title.replace(/[<>:"/\\|?*]/g, "_")}.md`,
    filters: [{ name: "Markdown", extensions: ["md"] }],
  });
  if (!filePath) return;
  await writeTextFile(filePath, md);
}

function tiptapJsonToMarkdown(content: string): string {
  if (!content) return "";
  try {
    const json = JSON.parse(content);
    return renderTiptapNodeMd(json).trim() + "\n";
  } catch {
    return content;
  }
}

function renderTiptapNodeMd(node: Record<string, unknown>): string {
  if (node.type === "text") {
    let text = node.text as string || "";
    const marks = node.marks as Array<{ type: string; attrs?: Record<string, unknown> }> | undefined;
    if (marks) {
      for (const mark of marks) {
        switch (mark.type) {
          case "bold": text = `**${text}**`; break;
          case "italic": text = `*${text}*`; break;
          case "strike": text = `~~${text}~~`; break;
          case "code": text = `\`${text}\``; break;
          case "link": text = `[${text}](${mark.attrs?.href ?? ""})`; break;
        }
      }
    }
    return text;
  }

  const children = (node.content as Array<Record<string, unknown>> | undefined) ?? [];
  const inner = children.map(renderTiptapNodeMd).join("");

  switch (node.type) {
    case "doc": return inner;
    case "paragraph": return inner + "\n\n";
    case "heading": {
      const level = (node.attrs as { level?: number })?.level ?? 1;
      return "#".repeat(level) + " " + inner + "\n\n";
    }
    case "bulletList": return inner;
    case "orderedList": return inner;
    case "listItem": return "- " + inner.trim() + "\n";
    case "codeBlock": return "```\n" + inner + "\n```\n\n";
    case "blockquote": return inner.split("\n").filter(Boolean).map(l => "> " + l).join("\n") + "\n\n";
    case "horizontalRule": return "---\n\n";
    case "hardBreak": return "\n";
    default: return inner;
  }
}

/**
 * Export the tab content as a self-contained HTML file via Tauri save dialog.
 * The HTML includes all styles inline so it renders correctly offline.
 */
export async function exportHtml(tab: Tab, settings: Settings): Promise<void> {
  // Sanitized for the same reason as printTab — the exported file must not
  // carry executable markup from note content.
  const body = DOMPurify.sanitize(buildPrintBody(tab, settings));
  const fontFamily = tab.language === "fluxslate"
    ? (tab.noteFontFamily ?? settings.noteFontFamily)
    : (settings.fontFamily);
  const fontSize = tab.language === "fluxslate"
    ? (tab.noteFontSize ?? settings.noteFontSize)
    : settings.fontSize;
  const lineHeight = tab.lineHeight ?? settings.lineHeight;

  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${escHtml(tab.title)} — FluxSlate</title>
<style>${KATEX_CSS}</style>
<style>
  @page { ${getPageCss(tab, settings)} }
  * { box-sizing: border-box; }
  body {
    margin: 2em auto;
    max-width: 800px;
    padding: 0 1em;
    font-family: ${fontFamily};
    font-size: ${fontSize}px;
    line-height: ${lineHeight};
    color: #000;
    background: #fff;
  }
  h1 { font-size: 2em; font-weight: 700; margin: 0.67em 0; }
  h2 { font-size: 1.5em; font-weight: 600; margin: 0.83em 0; }
  h3 { font-size: 1.25em; font-weight: 600; margin: 1em 0; }
  p { margin: 0.5em 0; }
  a { color: #333; text-decoration: underline; }
  code {
    background: #f5f5f5;
    padding: 0.1em 0.35em;
    border-radius: 3px;
    font-family: "Cascadia Code", "Consolas", monospace;
    font-size: 0.9em;
  }
  pre {
    background: #f5f5f5;
    padding: 12px 16px;
    border-radius: 6px;
    overflow-x: auto;
    font-family: "Cascadia Code", "Consolas", monospace;
    font-size: 0.85em;
    line-height: 1.5;
    border: 1px solid #ddd;
  }
  pre code { background: none; padding: 0; }
  blockquote {
    border-left: 3px solid #999;
    padding-left: 16px;
    margin: 1em 0;
    color: #555;
    font-style: italic;
  }
  ul, ol { padding-left: 2em; }
  li { margin: 0.2em 0; }
  table { border-collapse: collapse; width: 100%; margin: 1em 0; }
  th, td { border: 1px solid #ddd; padding: 6px 10px; text-align: left; }
  th { background: #f0f0f0; font-weight: 600; }
  hr { border: none; border-top: 1px solid #ddd; margin: 1.5em 0; }
  img { max-width: 100%; }
  mark { background: rgba(251, 191, 36, 0.4); padding: 0 0.2em; }
  .katex-display { overflow-x: auto; }
  .print-code { white-space: pre-wrap; word-wrap: break-word; }
</style>
</head>
<body>${body}</body>
</html>`;

  const ext = "html";
  const filePath = await invoke<string | null>("fs_pick_save_file", {
    defaultName: `${tab.title.replace(/[<>:"/\\|?*]/g, "_")}.${ext}`,
    filters: [{ name: "HTML Document", extensions: [ext] }],
  });

  if (!filePath) return;
  await writeTextFile(filePath, html);
}
