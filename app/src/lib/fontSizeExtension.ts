import { Extension } from "@tiptap/core";

export interface FontSizeOptions {
  types: string[];
}

const FONT_SIZE_PATTERN = /^\d+(\.\d+)?(px|pt|em|rem|%)$/;

export function sanitizeFontSize(size: unknown): string | null {
  return typeof size === "string" && FONT_SIZE_PATTERN.test(size) ? size : null;
}

export function renderFontSizeStyle(size: unknown): { style?: string } {
  const safeSize = sanitizeFontSize(size);
  return safeSize ? { style: `font-size: ${safeSize}` } : {};
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    fontSize: {
      setFontSize: (size: string) => ReturnType;
      unsetFontSize: () => ReturnType;
    };
  }
}

export const FontSize = Extension.create<FontSizeOptions>({
  name: "fontSize",

  addOptions() {
    return { types: ["textStyle"] };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => sanitizeFontSize(element.style.fontSize),
            renderHTML: (attributes) => renderFontSizeStyle(attributes.fontSize),
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setFontSize:
        (size: string) =>
        ({ chain }) => {
          return chain()
            .setMark("textStyle", { fontSize: sanitizeFontSize(size) })
            .run();
        },
      unsetFontSize:
        () =>
        ({ chain }) => {
          return chain()
            .setMark("textStyle", { fontSize: null })
            .removeEmptyTextStyle()
            .run();
        },
    };
  },
});
