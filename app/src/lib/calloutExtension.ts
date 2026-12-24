import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { CalloutBlock } from "../components/CalloutBlock";

export type CalloutType = "info" | "warning" | "success" | "error";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    callout: {
      insertCallout: (type?: CalloutType) => ReturnType;
    };
  }
}

export const CalloutExtension = Node.create({
  name: "callout",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      type: { default: "info" as CalloutType },
      text: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="callout"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, { "data-type": "callout" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutBlock);
  },

  addCommands() {
    return {
      insertCallout:
        (type?: CalloutType) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { type: type ?? "info", text: "" },
          });
        },
    };
  },
});
