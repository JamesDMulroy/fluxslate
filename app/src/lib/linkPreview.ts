import { invoke } from "@tauri-apps/api/core";

export interface LinkPreview {
  title: string;
  description: string;
  icon: string | null;
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    if (code[0] !== "#") return named[code.toLowerCase()] ?? entity;
    const numeric = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return Number.isInteger(numeric) && numeric >= 1 && numeric <= 0x10ffff && !(numeric >= 0xd800 && numeric <= 0xdfff)
      ? String.fromCodePoint(numeric)
      : entity;
  });
}

function plainText(value: string): string {
  // Strip tags, decode, then strip again: an encoded tag (&lt;b&gt;) must not come back as markup.
  const stripTags = (text: string) => {
    let previous: string;
    let current = text;
    do {
      previous = current;
      current = current.replace(/<[^>]*>/g, "");
    } while (current !== previous);
    return current;
  };
  return stripTags(decodeEntities(stripTags(value))).trim().slice(0, 200);
}

function metaContent(html: string, key: string): string {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tag = new RegExp(`<meta\\b(?=[^>]*(?:property|name)\\s*=\\s*(["'])${escaped}\\1)[^>]*>`, "i").exec(html)?.[0];
  if (!tag) return "";
  return /content\s*=\s*(["'])(.*?)\1/i.exec(tag)?.[2] ?? "";
}

export function extractPreview(html: string): Pick<LinkPreview, "title" | "description"> {
  const ogTitle = metaContent(html, "og:title");
  const ogDescription = metaContent(html, "og:description");
  const metaDescription = metaContent(html, "description");
  const titleTag = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html)?.[1] ?? "";
  return { title: plainText(ogTitle || titleTag), description: plainText(ogDescription || metaDescription) };
}

export async function loadLinkPreview(url: string): Promise<LinkPreview> {
  const html = await invoke<string>("fetch_url", { url });
  const { title, description } = extractPreview(html);
  let icon: string | null = null;
  try {
    icon = await invoke<string>("fetch_image", { url: new URL("/favicon.ico", url).href });
  } catch {
    icon = null;
  }
  return { title, description, icon };
}
