import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { SmartChip } from "../components/SmartChip";
import type { SmartChipType } from "../types";

export interface SmartChipOptions {
  suggestion: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    smartChip: {
      /** Insert a smart chip */
      insertSmartChip: (
        type: SmartChipType,
        value: string,
        display: string
      ) => ReturnType;
    };
  }
}

export const SmartChipExtension = Node.create<SmartChipOptions>({
  name: "smartChip",
  group: "inline",
  inline: true,
  atom: true,

  addOptions() {
    return { suggestion: true };
  },

  addAttributes() {
    return {
      chipType: { default: "mention" },
      value: { default: "" },
      display: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="smart-chip"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { "data-type": "smart-chip" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(SmartChip);
  },

  addCommands() {
    return {
      insertSmartChip:
        (type: SmartChipType, value: string, display: string) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: { chipType: type, value, display },
          });
        },
    };
  },
});
