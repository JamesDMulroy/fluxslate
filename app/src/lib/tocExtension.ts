import { Node } from "@tiptap/core";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    tableOfContents: {
      insertTableOfContents: () => ReturnType;
    };
  }
}

/**
 * Table of Contents node.
 * Renders an auto-generated list of headings from the document.
 * Re-renders on every transaction so it stays up-to-date.
 */
export const TableOfContentsExtension = Node.create({
  name: "tableOfContents",
  group: "block",
  atom: true,

  parseHTML() {
    return [{ tag: 'div[data-type="table-of-contents"]' }];
  },

  renderHTML() {
    return ["div", { "data-type": "table-of-contents", class: "toc-block" }, 0];
  },

  addCommands() {
    return {
      insertTableOfContents:
        () =>
        ({ chain }) =>
          chain()
            .insertContent({ type: this.name })
            .run(),
    };
  },

  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement("div");
      dom.setAttribute("data-type", "table-of-contents");
      dom.className = "toc-block";
      dom.contentEditable = "false";

      const render = () => {
        const headings: { level: number; text: string; pos: number }[] = [];
        editor.state.doc.descendants((node, pos) => {
          if (node.type.name === "heading") {
            const text = node.textContent;
            if (text.trim()) {
              headings.push({ level: node.attrs.level ?? 1, text: text.trim(), pos });
            }
          }
        });

        if (headings.length === 0) {
          dom.innerHTML = `<div style="padding:12px 16px;border:1px dashed var(--border,#555);border-radius:6px;color:var(--text-muted,#888);font-size:13px;">
            <strong>Table of Contents</strong><br/>Add headings to generate entries.
          </div>`;
          return;
        }

        const items = headings
          .map((h) => {
            const indent = (h.level - 1) * 16;
            const fontSize = h.level === 1 ? 14 : h.level === 2 ? 13 : 12;
            const weight = h.level === 1 ? 600 : 400;
            return `<div style="padding:2px 0 2px ${indent}px;font-size:${fontSize}px;font-weight:${weight};cursor:pointer;color:var(--text-primary,#e0e0e0);" data-toc-pos="${h.pos}" class="toc-entry">${escapeHtml(h.text)}</div>`;
          })
          .join("");

        dom.innerHTML = `<div style="padding:12px 16px;border:1px solid var(--border,#444);border-radius:6px;margin:8px 0;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-muted,#888);margin-bottom:6px;font-weight:600;">Table of Contents</div>
          ${items}
        </div>`;

        // Click handler — scroll to heading
        dom.querySelectorAll(".toc-entry").forEach((el) => {
          el.addEventListener("click", () => {
            const pos = parseInt((el as HTMLElement).dataset.tocPos || "0", 10);
            editor.commands.focus();
            editor.commands.setTextSelection(pos + 1);
            const domAtPos = editor.view.domAtPos(pos);
            if (domAtPos?.node) {
              const target = domAtPos.node instanceof HTMLElement ? domAtPos.node : domAtPos.node.parentElement;
              target?.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          });
        });
      };

      // Initial render
      render();

      return {
        dom,
        update: () => {
          render();
          return true;
        },
        destroy: () => {
          // cleanup
        },
      };
    };
  },
});
