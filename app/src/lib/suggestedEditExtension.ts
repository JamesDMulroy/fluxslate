import { Mark, mergeAttributes } from "@tiptap/core";

export interface SuggestedEditMarkOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    suggestedEditMark: {
      /** Mark selection as a suggested insertion */
      setSuggestedInsert: (editId: string) => ReturnType;
      /** Mark selection as a suggested deletion */
      setSuggestedDelete: (editId: string) => ReturnType;
      /** Remove a suggested edit mark by ID */
      unsetSuggestedEdit: (editId: string) => ReturnType;
      /** Accept a suggested edit (remove mark, keep or remove text) */
      acceptSuggestedEdit: (editId: string) => ReturnType;
      /** Reject a suggested edit (remove mark, undo the change) */
      rejectSuggestedEdit: (editId: string) => ReturnType;
    };
  }
}

export const SuggestedEditExtension = Mark.create<SuggestedEditMarkOptions>({
  name: "suggestedEditMark",

  addOptions() {
    return {
      HTMLAttributes: {},
    };
  },

  addAttributes() {
    return {
      editId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-edit-id"),
        renderHTML: (attributes) => {
          if (!attributes.editId) return {};
          return { "data-edit-id": attributes.editId };
        },
      },
      editType: {
        default: "insert",
        parseHTML: (element) => element.getAttribute("data-edit-type") || "insert",
        renderHTML: (attributes) => {
          return { "data-edit-type": attributes.editType };
        },
      },
      editAuthor: {
        default: "You",
        parseHTML: (element) => element.getAttribute("data-edit-author") || "You",
        renderHTML: (attributes) => {
          return { "data-edit-author": attributes.editAuthor };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-edit-id]" }];
  },

  renderHTML({ HTMLAttributes }) {
    const isDelete = HTMLAttributes["data-edit-type"] === "delete";
    return [
      "span",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: isDelete ? "suggested-delete" : "suggested-insert",
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setSuggestedInsert:
        (editId: string) =>
        ({ commands }) => {
          return commands.setMark(this.name, { editId, editType: "insert", editAuthor: "You" });
        },
      setSuggestedDelete:
        (editId: string) =>
        ({ commands }) => {
          return commands.setMark(this.name, { editId, editType: "delete", editAuthor: "You" });
        },
      unsetSuggestedEdit:
        (editId: string) =>
        ({ tr, state, dispatch }) => {
          state.doc.descendants((node, pos) => {
            if (!node.isText) return;
            const mark = node.marks.find(
              (m) => m.type.name === "suggestedEditMark" && m.attrs.editId === editId
            );
            if (mark) {
              tr.removeMark(pos, pos + node.nodeSize, mark);
            }
          });
          if (dispatch) dispatch(tr);
          return true;
        },
      acceptSuggestedEdit:
        (editId: string) =>
        ({ tr, state, dispatch }) => {
          // Accept: for insertions, remove the mark (keep text). For deletions, remove the text.
          const ranges: { from: number; to: number; type: string }[] = [];
          state.doc.descendants((node, pos) => {
            if (!node.isText) return;
            const mark = node.marks.find(
              (m) => m.type.name === "suggestedEditMark" && m.attrs.editId === editId
            );
            if (mark) {
              ranges.push({ from: pos, to: pos + node.nodeSize, type: mark.attrs.editType });
            }
          });
          // Process in reverse to preserve positions
          for (const range of ranges.reverse()) {
            const mark = state.schema.marks.suggestedEditMark.create({ editId });
            if (range.type === "delete") {
              tr.delete(range.from, range.to);
            } else {
              tr.removeMark(range.from, range.to, mark);
            }
          }
          if (dispatch) dispatch(tr);
          return true;
        },
      rejectSuggestedEdit:
        (editId: string) =>
        ({ tr, state, dispatch }) => {
          // Reject: for insertions, remove the text. For deletions, remove the mark (keep text).
          const ranges: { from: number; to: number; type: string }[] = [];
          state.doc.descendants((node, pos) => {
            if (!node.isText) return;
            const mark = node.marks.find(
              (m) => m.type.name === "suggestedEditMark" && m.attrs.editId === editId
            );
            if (mark) {
              ranges.push({ from: pos, to: pos + node.nodeSize, type: mark.attrs.editType });
            }
          });
          for (const range of ranges.reverse()) {
            const mark = state.schema.marks.suggestedEditMark.create({ editId });
            if (range.type === "insert") {
              tr.delete(range.from, range.to);
            } else {
              tr.removeMark(range.from, range.to, mark);
            }
          }
          if (dispatch) dispatch(tr);
          return true;
        },
    };
  },
});
