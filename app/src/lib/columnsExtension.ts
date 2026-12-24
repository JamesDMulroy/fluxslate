import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ColumnsLayout } from "../components/ColumnsLayout";

export interface ColumnsOptions {
  maxColumns: number;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    columns: {
      /** Insert a column layout block */
      insertColumns: (count?: number) => ReturnType;
    };
  }
}

export const ColumnsExtension = Node.create<ColumnsOptions>({
  name: "columns",
  group: "block",
  atom: true,

  addOptions() {
    return { maxColumns: 4 };
  },

  addAttributes() {
    return {
      count: { default: 2 },
      /** JSON string of column widths as percentages */
      widths: { default: "[]" },
      /** JSON string of column content strings */
      contents: { default: "[]" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="columns"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-type": "columns" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ColumnsLayout);
  },

  addCommands() {
    return {
      insertColumns:
        (count?: number) =>
        ({ commands }) => {
          const n = count ?? 2;
          const defaultWidth = 100 / n;
          const widths = Array(n).fill(defaultWidth);
          const contents = Array(n).fill("");
          return commands.insertContent({
            type: this.name,
            attrs: {
              count: n,
              widths: JSON.stringify(widths),
              contents: JSON.stringify(contents),
            },
          });
        },
    };
  },
});
