import type { Node } from "@tiptap/core";
import Image, { type ImageOptions } from "@tiptap/extension-image";

const POLICY_KEY = "fluxslate-remote-images";
type Policy = { always: boolean; docs: string[] };

function readPolicy(): Policy {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(POLICY_KEY) ?? "null");
    if (!value || typeof value !== "object") return { always: false, docs: [] };
    const p = value as Partial<Policy>;
    return { always: p.always === true, docs: Array.isArray(p.docs) ? p.docs.filter((x): x is string => typeof x === "string") : [] };
  } catch { return { always: false, docs: [] }; }
}

function writePolicy(policy: Policy): void {
  try { localStorage.setItem(POLICY_KEY, JSON.stringify(policy)); } catch { /* storage may be unavailable */ }
}

type SrcResolution = { kind: "local" | "remote" | "neither"; url?: URL };

/** How the WebView would treat this image src: local (data:, blob:, same origin), remote http(s), or neither. */
export function classifyImageSrc(src: string): SrcResolution["kind"] { return resolveSrc(src).kind; }

function resolveSrc(src: string): SrcResolution {
  try {
    const base = typeof window !== "undefined" && window.location?.href ? window.location.href : "http://app.invalid/";
    const url = new URL(src.trim(), base);
    if (url.protocol === "data:" || url.protocol === "blob:") return { kind: "local", url };
    if (url.origin === new URL(base).origin) return { kind: "local", url };
    if (url.protocol === "http:" || url.protocol === "https:") return { kind: "remote", url };
    return { kind: "neither", url };
  } catch { return { kind: "neither" }; }
}

export function isRemoteSrc(src: string): boolean {
  return resolveSrc(src).kind === "remote";
}

export function getAlwaysLoadRemote(): boolean { return readPolicy().always; }
export function setAlwaysLoadRemote(on: boolean): void { const p = readPolicy(); p.always = on; writePolicy(p); }
export function isRemoteAllowedFor(docKey: string): boolean { const p = readPolicy(); return p.always || p.docs.includes(docKey); }
export function allowRemoteFor(docKey: string): void { const p = readPolicy(); if (!p.docs.includes(docKey)) p.docs.push(docKey); p.docs = p.docs.slice(-500); writePolicy(p); }

export function remoteImagePlaceholder(src: string): { text: string; showButton: boolean; host?: string } {
  const resolved = resolveSrc(src);
  if (resolved.kind === "remote" && resolved.url!.protocol === "http:") return { text: `Image from ${resolved.url!.host} uses http and cannot be shown`, showButton: false, host: resolved.url!.host };
  if (resolved.kind === "remote") return { text: `Image from ${resolved.url!.host} not loaded`, showButton: true, host: resolved.url!.host };
  return { text: "Image cannot be shown", showButton: false };
}
export function readRemoteDocKey(getter: () => string): string { return getter(); }

export function imageViewAttrs(src: string, allowed: boolean, extra: Record<string, unknown> = {}): Record<string, string> {
  const resolved = resolveSrc(src);
  const preserved = Object.fromEntries(["title", "width", "height"].filter((key) => extra[key] != null).map((key) => [key, String(extra[key])]));
  // PV2: an allowed remote image renders only over https; http (including //host, which resolves to
  // http from the app origin) stays blocked and shows the "uses http" placeholder.
  if (resolved.kind === "local" || (resolved.kind === "remote" && allowed && resolved.url!.protocol === "https:")) return { src: src.trim(), ...preserved };
  if (resolved.kind === "remote") return { "data-remote-host": resolved.url!.host, "data-remote-blocked": "true" };
  return { "data-remote-blocked": "true" };
}

export interface RemoteAwareImageOptions extends ImageOptions {
  /** Returns the key (file path or tab id) whose remote-image permission applies. */
  docKey: () => string;
}

// Image.extend keeps ImageOptions as its option type, so the extra docKey option is
// declared through RemoteAwareImageOptions and the node is exported with that type.
const remoteAwareImage = Image.extend({
  addOptions() {
    const options: RemoteAwareImageOptions = { ...(this.parent?.() as ImageOptions), inline: false, allowBase64: true, docKey: () => "" };
    return options;
  },
  addNodeView() {
    const getDocKey = (this.options as RemoteAwareImageOptions).docKey;
    return ({ node }) => {
      const wrapper = document.createElement("span");
      wrapper.style.display = "inline-block";
      let currentNode = node;
      const render = () => {
        wrapper.replaceChildren();
        const src = String(currentNode.attrs.src ?? "");
        const docKey = readRemoteDocKey(getDocKey);
        const attrs = imageViewAttrs(src, isRemoteAllowedFor(docKey), currentNode.attrs);
        if (attrs.src) {
          const img = document.createElement("img"); img.src = attrs.src;
          if (currentNode.attrs.alt) img.alt = String(currentNode.attrs.alt);
          for (const name of ["title", "width", "height"] as const) if (currentNode.attrs[name] != null) img.setAttribute(name, String(currentNode.attrs[name]));
          const align = currentNode.attrs.align;
          if (align) img.style.display = "block", img.style.marginLeft = align === "center" ? "auto" : align === "right" ? "auto" : "0", img.style.marginRight = align === "center" ? "auto" : align === "left" ? "auto" : "0";
          wrapper.append(img); return;
        }
        const placeholder = document.createElement("span");
        const model = remoteImagePlaceholder(src);
        if (model.host) placeholder.dataset.remoteHost = model.host;
        placeholder.append(document.createTextNode(model.text));
        if (model.showButton) {
        const button = document.createElement("button"); button.type = "button";
        button.textContent = "Load remote images in this document";
        button.addEventListener("click", () => { allowRemoteFor(readRemoteDocKey(getDocKey)); window.dispatchEvent(new Event("fluxslate:remote-images-allowed")); });
        placeholder.append(button);
        }
        wrapper.append(placeholder);
      };
      const refresh = () => render();
      window.addEventListener("fluxslate:remote-images-allowed", refresh);
      render();
      return { dom: wrapper, update(updated) { if (updated.type !== currentNode.type) return false; currentNode = updated; render(); return true; }, selectNode() { wrapper.classList.add("ProseMirror-selectednode"); }, deselectNode() { wrapper.classList.remove("ProseMirror-selectednode"); }, destroy() { window.removeEventListener("fluxslate:remote-images-allowed", refresh); } };
    };
  },
});

export const RemoteAwareImage = remoteAwareImage as unknown as Node<RemoteAwareImageOptions>;
