import { Node, mergeAttributes } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    footnote: {
      insertFootnote: () => ReturnType;
    };
  }
}

/**
 * Footnote reference (inline superscript number).
 * Stores a unique footnoteId and the note text.
 */
export const FootnoteExtension = Node.create({
  name: "footnote",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return {
      footnoteId: { default: "" },
      noteText: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="footnote"]' }];
  },

  renderHTML({ HTMLAttributes, node }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        "data-type": "footnote",
        "data-footnote-id": node.attrs.footnoteId,
        "data-note-text": node.attrs.noteText,
        style:
          "vertical-align: super; font-size: 0.7em; color: var(--fp-accent, #c0865a); cursor: pointer; font-weight: 600;",
        title: node.attrs.noteText || "Empty footnote",
      }),
      "",
    ];
  },

  addCommands() {
    return {
      insertFootnote:
        () =>
        ({ commands }) => {
          const id = `fn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const noteText = prompt("Footnote text:") || "";
          if (noteText === null) return false;
          return commands.insertContent({
            type: this.name,
            attrs: { footnoteId: id, noteText },
          });
        },
    };
  },

  addProseMirrorPlugins() {
    const extensionName = this.name;
    return [
      new Plugin({
        key: new PluginKey("footnoteNumbering"),
        props: {
          decorations: undefined,
          nodeViews: {
            [extensionName]: (node: ProseMirrorNode, view, getPos) => {
              const dom = document.createElement("span");
              dom.setAttribute("data-type", "footnote");
              dom.setAttribute("data-footnote-id", node.attrs.footnoteId);
              dom.style.verticalAlign = "super";
              dom.style.fontSize = "0.7em";
              dom.style.color = "var(--fp-accent, #c0865a)";
              dom.style.cursor = "pointer";
              dom.style.fontWeight = "600";
              dom.title = node.attrs.noteText || "Empty footnote";

              // Count position of this footnote in document order
              const pos = typeof getPos === "function" ? getPos() : 0;
              let index = 0;
              if (pos !== undefined) {
                view.state.doc.descendants((n, p) => {
                  if (n.type.name === extensionName && p < pos) index++;
                });
              }
              dom.textContent = String(index + 1);

              dom.addEventListener("click", () => {
                const newText = prompt("Edit footnote:", node.attrs.noteText);
                if (newText !== null && typeof getPos === "function") {
                  const p = getPos();
                  if (p !== undefined) {
                    view.dispatch(
                      view.state.tr.setNodeMarkup(p, undefined, {
                        ...node.attrs,
                        noteText: newText,
                      })
                    );
                  }
                }
              });

              return { dom };
            },
          },
        },
      }),
    ];
  },
});
