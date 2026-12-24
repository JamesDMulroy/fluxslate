import { Node, mergeAttributes, InputRule } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { MergeField } from "../components/MergeField";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    mergeField: {
      insertMergeField: (name: string) => ReturnType;
    };
  }
}

export const MergeFieldExtension = Node.create({
  name: "mergeField",
  group: "inline",
  inline: true,
  atom: true,

  addAttributes() {
    return { name: { default: "" } };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="merge-field"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-type": "merge-field" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MergeField);
  },

  addCommands() {
    return {
      insertMergeField:
        (name: string) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { name } }),
    };
  },

  addInputRules() {
    // Transform typed or pasted {{field}} into mergeField node
    const pattern = /\{\{([a-zA-Z0-9_\.\-]+)\}\}$/;
    return [
      new InputRule({
        find: pattern,
        handler: ({ chain, range, match }) => {
          const name = match[1];
          // Replace matched text with a merge field node
          chain()
            .deleteRange(range)
            .insertContent({ type: this.name, attrs: { name } })
            .run();
        },
      }),
    ];
  },
});
