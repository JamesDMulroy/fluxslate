import type { ImportedFont } from "../types";

const INJECTED_STYLE_ID = "fluxslate-imported-fonts";

function getOrCreateStyleElement(): HTMLStyleElement {
  let el = document.getElementById(INJECTED_STYLE_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = INJECTED_STYLE_ID;
    document.head.appendChild(el);
  }
  return el;
}

export function injectImportedFonts(fonts: ImportedFont[]) {
  const el = getOrCreateStyleElement();
  const rules = fonts.map(
    (f) =>
      `@font-face { font-family: "${f.name}"; src: url("${f.dataUrl}") format("${f.format}"); font-display: swap; }`
  );
  el.textContent = rules.join("\n");
}

export function fontFileToDataUrl(bytes: Uint8Array, format: string): string {
  const mimeMap: Record<string, string> = {
    truetype: "font/ttf",
    opentype: "font/otf",
    woff: "font/woff",
    woff2: "font/woff2",
  };
  const mime = mimeMap[format] ?? "font/ttf";
  let binary = "";
  const len = bytes.length;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

export function detectFontFormat(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".otf")) return "opentype";
  if (lower.endsWith(".woff2")) return "woff2";
  if (lower.endsWith(".woff")) return "woff";
  return "truetype";
}

export function fontNameFromFilename(filename: string): string {
  const sep = filename.includes("\\") ? "\\" : "/";
  const base = filename.split(sep).pop() ?? filename;
  return base.replace(/\.(ttf|otf|woff2?|TTF|OTF|WOFF2?)$/, "").replace(/[-_]/g, " ");
}
