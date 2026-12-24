// Markdown round-trip transforms (extracted from RichEditor for testability).
//
// FluxSlate's markdown tabs open as rich (markdown -> HTML -> TipTap) and save back as
// markdown (TipTap HTML -> turndown). A past data-loss bug (.md opening as literal paragraphs
// and saving as a JSON blob) makes this the highest-value path to regression-test. Keeping the
// transforms here — not inline in the editor component — lets the round-trip be unit-tested
// without a TipTap/ProseMirror instance.
import { marked } from "marked";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

export const richTurndown = new TurndownService({
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
  emDelimiter: "_",
  headingStyle: "atx",
});
richTurndown.use(gfm);
richTurndown.addRule("sectionBreak", {
  filter: (node: HTMLElement) =>
    node.nodeName === "HR" &&
    node.getAttribute("data-type") === "section-break",
  replacement: () => '\n\n<hr data-type="section-break">\n\n',
});

/** md -> HTML for seeding the editor (synchronous; matches Editor.tsx options). */
export const markdownToHtml = (md: string): string =>
  marked.parse(md, { async: false, breaks: true, gfm: true }) as string;

/** Editor HTML -> markdown for saving a markdown tab (trailing whitespace trimmed). */
export const htmlToMarkdown = (html: string): string =>
  richTurndown.turndown(html).trimEnd();

/** Plain text -> HTML paragraphs for seeding text tabs. */
export const textToHtml = (text: string): string =>
  text
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br />")}</p>`)
    .join("") || "<p></p>";
