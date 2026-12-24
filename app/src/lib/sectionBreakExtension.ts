import { Node, mergeAttributes } from "@tiptap/core";

export const SECTION_BREAK_STYLE =
  "border: none; border-top: 2px dashed var(--fp-border); margin: 16px 0; break-after: page; page-break-after: always;";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    sectionBreak: {
      insertSectionBreak: () => ReturnType;
    };
  }
}

export const SectionBreakExtension = Node.create({
  name: "sectionBreak",
  group: "block",
  atom: true,
  selectable: true,

  parseHTML() {
    return [{ tag: 'hr[data-type="section-break"]', priority: 60 }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "hr",
      mergeAttributes(HTMLAttributes, {
        class: "page-break",
        "data-type": "section-break",
        style: SECTION_BREAK_STYLE,
      }),
    ];
  },

  addCommands() {
    return {
      insertSectionBreak:
        () =>
        ({ commands }) =>
          commands.insertContent([
            { type: this.name },
            { type: "paragraph" },
          ]),
    };
  },
});
