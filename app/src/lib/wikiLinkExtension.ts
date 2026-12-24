import { Mark, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * TipTap extension that renders [[Page Name]] as styled, clickable wiki links.
 * Works as a decoration (not a mark) so the raw text stays in the document
 * and the wikiStore's regex-based extraction continues to work.
 */

const WIKI_LINK_RE = /\[\[([^\]]+)\]\]/g;

const wikiLinkPluginKey = new PluginKey("wikiLink");

export interface WikiLinkOptions {
  /** CSS class applied to wiki links */
  linkClass: string;
  /** CSS class applied to wiki links whose target page exists */
  existsClass: string;
  /** CSS class applied to wiki links whose target page doesn't exist */
  missingClass: string;
  /** Callback to check if a page exists by title */
  pageExists: (title: string) => boolean;
}

export const WikiLinkExtension = Mark.create<WikiLinkOptions>({
  name: "wikiLink",

  addOptions() {
    return {
      linkClass: "wiki-link",
      existsClass: "wiki-link-exists",
      missingClass: "wiki-link-missing",
      pageExists: () => false,
    };
  },

  // We don't actually use the mark schema — we use decorations instead
  // so the underlying text stays as [[Page Name]] in the document model.
  // This keeps backlink extraction working.

  parseHTML() {
    return [];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },

  addProseMirrorPlugins() {
    const opts = this.options;

    return [
      new Plugin({
        key: wikiLinkPluginKey,
        state: {
          init(_, state) {
            return buildDecorations(state.doc, opts);
          },
          apply(tr, oldDecorations, _oldState, newState) {
            if (tr.docChanged) {
              return buildDecorations(newState.doc, opts);
            }
            return oldDecorations;
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});

function buildDecorations(
  doc: Parameters<typeof DecorationSet.create>[0],
  opts: WikiLinkOptions
): DecorationSet {
  const decorations: Decoration[] = [];

  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;

    WIKI_LINK_RE.lastIndex = 0;
    let match;
    while ((match = WIKI_LINK_RE.exec(node.text)) !== null) {
      const start = pos + match.index;
      const end = start + match[0].length;
      const title = match[1].trim();
      const exists = opts.pageExists(title);

      decorations.push(
        Decoration.inline(start, end, {
          class: `${opts.linkClass} ${exists ? opts.existsClass : opts.missingClass}`,
          "data-wiki-link": title,
          style: "cursor: pointer;",
        })
      );
    }
  });

  return DecorationSet.create(doc, decorations);
}
