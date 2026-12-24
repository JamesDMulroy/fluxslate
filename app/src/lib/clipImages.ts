import { invoke } from "@tauri-apps/api/core";

export const PASTE_IMAGE_CAP_BYTES = 20 * 1024 * 1024;
export const MAX_PASTE_IMAGES = 50;
const FETCH_CONCURRENCY = 4;

type ImageEntry = { tag: string; src: string; dataUrl?: string; attempted: boolean };

/**
 * PV1 (privacy): pasted web content fetches its remote images only when the receiving document allows
 * remote images (`allowRemote`), and only over https. Otherwise nothing is fetched: the img tags keep
 * their remote src and the editor's remote-image gate shows its placeholder (https) or the "uses http"
 * notice (http).
 */
export async function inlineClipImages(
  html: string,
  opts?: { maxTotalBytes?: number; allowRemote?: boolean },
): Promise<{ html: string; failed: number }> {
  const cap = opts?.maxTotalBytes ?? PASTE_IMAGE_CAP_BYTES;
  const allowRemote = opts?.allowRemote === true;
  const images: ImageEntry[] = [];
  const stripped = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const src = (srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? "").trim();
    const cleaned = tag
      .replace(/\s+srcset\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .replace(/\s+sizes\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    images.push({ tag: cleaned, src, attempted: false });
    return `\u0000CLIP_IMAGE_${images.length - 1}\u0000`;
  }).replace(/(<picture\b[^>]*>[\s\S]*?<\/picture>)/gi, (picture) =>
    picture.replace(/<source\b[^>]*\/?>/gi, ""),
  );

  const remoteIndexes = allowRemote
    ? images.map((image, index) => /^https:\/\//i.test(image.src) ? index : -1).filter((index) => index >= 0)
    : [];
  for (const index of remoteIndexes.slice(MAX_PASTE_IMAGES)) {
    images[index].attempted = true;
  }
  let total = 0;
  let stopped = false;
  for (let offset = 0; offset < remoteIndexes.length && offset < MAX_PASTE_IMAGES && !stopped; offset += FETCH_CONCURRENCY) {
    const batch = remoteIndexes.slice(offset, Math.min(offset + FETCH_CONCURRENCY, MAX_PASTE_IMAGES));
    const results = await Promise.all(batch.map(async (index) => {
      const image = images[index];
      image.attempted = true;
      try {
        return await invoke<string>("fetch_image", { url: image.src });
      } catch {
        return undefined;
      }
    }));
    for (let i = 0; i < batch.length; i += 1) {
      const dataUrl = results[i];
      if (dataUrl && total + dataUrl.length <= cap) {
        images[batch[i]].dataUrl = dataUrl;
        total += dataUrl.length;
      } else if (dataUrl) {
        stopped = true;
        break;
      }
    }
    if (total >= cap) stopped = true;
  }

  let failed = 0;
  const rendered = stripped.replace(/\u0000CLIP_IMAGE_(\d+)\u0000/g, (_placeholder, value: string) => {
    const image = images[Number(value)];
    if (image.dataUrl) {
      const srcMatch = image.tag.match(/\bsrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i);
      return image.tag.replace(srcMatch?.[0] ?? "", `src="${image.dataUrl}"`);
    }
    if (!/^https?:\/\//i.test(image.src)) return image.tag;
    // Not fetched on purpose (document not allowed, or http): leave the remote tag to the image gate.
    if (!image.attempted) return image.tag;
    failed += 1;
    const marked = /\sdata-not-saved(?:\s*=(?:\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)?/i.test(image.tag)
      ? image.tag
      : image.tag.replace(/\s*\/?\s*>$/, ' data-not-saved="true">');
    return `${marked}<span class="clip-image-note">Image not saved in the document</span>`;
  });
  return { html: rendered, failed };
}
