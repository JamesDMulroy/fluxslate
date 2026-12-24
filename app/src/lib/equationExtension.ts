import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { EquationBlock } from "../components/EquationBlock";

export interface EquationOptions {
  inline: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    equation: {
      /** Insert an equation block */
      insertEquation: (latex?: string) => ReturnType;
    };
  }
}

export const EquationExtension = Node.create<EquationOptions>({
  name: "equation",
  group: "block",
  atom: true,

  addOptions() {
    return { inline: false };
  },

  addAttributes() {
    return {
      latex: {
        default: "E = mc^2",
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="equation"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-type": "equation" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EquationBlock);
  },

  addCommands() {
    return {
      insertEquation:
        (latex?: string) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { latex: latex ?? "E = mc^2" },
          });
        },
    };
  },
});
