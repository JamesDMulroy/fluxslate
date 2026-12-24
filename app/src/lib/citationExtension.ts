import { Node, mergeAttributes } from "@tiptap/core";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    citation: {
      insertCitation: (attrs: { citeKey: string; author: string; year: string; title: string; source?: string }) => ReturnType;
      insertBibliography: () => ReturnType;
    };
  }
}

/**
 * Inline citation reference — renders as (Author, Year) with hover tooltip.
 */
export const CitationExtension = Node.create({
  name: "citation",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      citeKey: { default: "" },
      author: { default: "" },
      year: { default: "" },
      title: { default: "" },
      source: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="citation"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-type": "citation",
        style: "color:var(--fp-accent,#c0865a);cursor:pointer;font-size:inherit;",
        title: `${HTMLAttributes.title} — ${HTMLAttributes.source || ""}`,
      }),
      `(${HTMLAttributes.author}, ${HTMLAttributes.year})`,
    ];
  },

  addCommands() {
    return {
      insertCitation:
        (attrs) =>
        ({ chain }) =>
          chain()
            .insertContent({ type: this.name, attrs })
            .run(),
      insertBibliography:
        () =>
        ({ chain }) =>
          chain()
            .insertContent({ type: "bibliography" })
            .run(),
    };
  },
});

/**
 * Bibliography block — auto-collects all citations in the document
 * and renders a formatted reference list.
 */
export const BibliographyExtension = Node.create({
  name: "bibliography",
  group: "block",
  atom: true,

  parseHTML() {
    return [{ tag: 'div[data-type="bibliography"]' }];
  },

  renderHTML() {
    return ["div", { "data-type": "bibliography", class: "bibliography-block" }, 0];
  },

  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement("div");
      dom.setAttribute("data-type", "bibliography");
      dom.className = "bibliography-block";
      dom.contentEditable = "false";

      const render = () => {
        const refs = new Map<string, { author: string; year: string; title: string; source: string }>();
        editor.state.doc.descendants((node) => {
          if (node.type.name === "citation") {
            const { citeKey, author, year, title, source } = node.attrs;
            if (citeKey && !refs.has(citeKey)) {
              refs.set(citeKey, { author, year, title, source: source || "" });
            }
          }
        });

        if (refs.size === 0) {
          dom.innerHTML = `<div style="padding:12px 16px;border:1px dashed var(--border,#555);border-radius:6px;color:var(--text-muted,#888);font-size:13px;">
            <strong>Bibliography</strong><br/>Add citations to generate entries.
          </div>`;
          return;
        }

        // Sort by author, then year
        const sorted = [...refs.entries()].sort((a, b) => {
          const cmp = a[1].author.localeCompare(b[1].author);
          return cmp !== 0 ? cmp : a[1].year.localeCompare(b[1].year);
        });

        const items = sorted
          .map(
            ([, ref]) =>
              `<div style="padding:3px 0;font-size:13px;color:var(--text-primary,#e0e0e0);text-indent:-24px;padding-left:24px;">
                ${escapeHtml(ref.author)} (${escapeHtml(ref.year)}). <em>${escapeHtml(ref.title)}</em>${ref.source ? `. ${escapeHtml(ref.source)}` : ""}.
              </div>`
          )
          .join("");

        dom.innerHTML = `<div style="padding:12px 16px;border-top:2px solid var(--border,#444);margin:16px 0 8px;">
          <div style="font-size:18px;font-weight:600;color:var(--text-primary,#e0e0e0);margin-bottom:8px;">References</div>
          ${items}
        </div>`;
      };

      render();

      return {
        dom,
        update: () => {
          render();
          return true;
        },
      };
    };
  },
});
