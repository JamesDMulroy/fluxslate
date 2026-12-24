import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ToggleBlock } from "../components/ToggleBlock";

export type ToggleState = "expanded" | "collapsed";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    toggle: {
      insertToggle: (title?: string) => ReturnType;
    };
  }
}

export const ToggleExtension = Node.create({
  name: "toggle",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      title: { default: "" },
      content: { default: "" },
      expanded: { default: true },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="toggle"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "toggle" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ToggleBlock);
  },

  addCommands() {
    return {
      insertToggle:
        (title?: string) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { title: title ?? "", content: "", expanded: true },
          });
        },
    };
  },
});
