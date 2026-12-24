/**
 * Advanced Block Extensions for FluxSlate.
 *
 * Implements four new TipTap block node types:
 * - EmbedBlock: iframe with URL input, domain whitelist
 * - BookmarkBlock: URL metadata card (title, description, favicon)
 * - FileAttachmentBlock: file picker, stores reference + metadata
 * - AudioRecordingBlock: MediaRecorder API, waveform visualization, playback
 */

import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { NodeViewWrapper } from "@tiptap/react";
import React, { useState, useRef, useEffect, useCallback } from "react";
import { loadLinkPreview } from "./linkPreview";

// ── Embed Block ──────────────────────────────────────────────────────

const EMBED_WHITELIST: { domain: string; label: string }[] = [
  { domain: "youtube.com", label: "YouTube" },
  { domain: "youtu.be", label: "YouTube" },
  { domain: "figma.com", label: "Figma" },
  { domain: "codepen.io", label: "CodePen" },
  { domain: "maps.google.com", label: "Google Maps" },
  { domain: "google.com/maps", label: "Google Maps" },
  { domain: "vimeo.com", label: "Vimeo" },
];

function isWhitelisted(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, "");
    return EMBED_WHITELIST.some(
      (e) => hostname === e.domain.replace(/^www\./, "") || hostname.endsWith("." + e.domain.replace(/^www\./, ""))
    );
  } catch {
    return false;
  }
}

/** An embed address from a document is used only when it is https and on the allow-list. */
export function safeEmbedUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).protocol === "https:" && isWhitelisted(url) ? url : null;
  } catch {
    return null;
  }
}

/** A link address from a document is used only when it is http or https. */
export function safeLinkUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    const protocol = new URL(url).protocol;
    return protocol === "https:" || protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

function toEmbedUrl(url: string): string {
  try {
    const u = new URL(url);
    const hostname = u.hostname.replace(/^www\./, "");
    // YouTube
    if (hostname === "youtube.com" || hostname === "youtu.be") {
      let videoId = u.searchParams.get("v");
      if (!videoId) videoId = u.pathname.split("/").filter(Boolean).pop() ?? null;
      if (videoId) return `https://www.youtube.com/embed/${videoId}`;
    }
    // Vimeo
    if (hostname === "vimeo.com") {
      const id = u.pathname.split("/").filter(Boolean).pop();
      if (id) return `https://player.vimeo.com/video/${id}`;
    }
    // Figma (convert share URL to embed)
    if (hostname === "figma.com") {
      return `https://www.figma.com/embed?embed_host=fluxslate&url=${encodeURIComponent(url)}`;
    }
    // CodePen: convert /pen/ to /embed/
    if (hostname === "codepen.io") {
      return url.replace("/pen/", "/embed/");
    }
    // Google Maps: already embeddable or convert
    if (hostname === "maps.google.com" || (hostname === "google.com" && u.pathname.startsWith("/maps"))) {
      return `https://maps.google.com/maps?q=${encodeURIComponent(url)}&output=embed`;
    }
  } catch {
    // pass through
  }
  return url;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    embedBlock: {
      setEmbedBlock: (options: { url: string; caption?: string }) => ReturnType;
    };
    bookmarkBlock: {
      setBookmarkBlock: (options: { url: string }) => ReturnType;
    };
    fileAttachmentBlock: {
      setFileAttachmentBlock: (options: { name: string; size: number; mimeType: string; dataUrl?: string; path?: string }) => ReturnType;
    };
    audioRecordingBlock: {
      setAudioRecordingBlock: (options: { dataUrl?: string; title?: string; duration?: number }) => ReturnType;
    };
  }
}

// ── Embed React NodeView ─────────────────────────────────────────────

function EmbedNodeView({ node, updateAttributes, selected }: NodeViewProps) {
  const [editing, setEditing] = useState(!node.attrs.url);
  const [urlInput, setUrlInput] = useState(node.attrs.url ?? "");
  const [error, setError] = useState<string | null>(null);

  const applyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!isWhitelisted(trimmed)) {
      setError("Domain not in whitelist. Allowed: YouTube, Figma, CodePen, Google Maps, Vimeo.");
      return;
    }
    setError(null);
    updateAttributes({ url: toEmbedUrl(trimmed), originalUrl: trimmed });
    setEditing(false);
  };

  const embedUrl = safeEmbedUrl(node.attrs.url);
  const caption = node.attrs.caption;

  return (
    <NodeViewWrapper>
      <div
        style={{
          border: `2px solid ${selected ? "var(--fp-accent, #7c6ef2)" : "var(--fp-border, #2e2e2e)"}`,
          borderRadius: 10,
          overflow: "hidden",
          margin: "8px 0",
          background: "var(--fp-bg-secondary, #1a1a1a)",
        }}
      >
        {editing || !embedUrl ? (
          <div style={{ padding: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--fp-text-muted, #888)", marginBottom: 8 }}>
              Embed URL
            </div>
            <div style={{ fontSize: 11, color: "var(--fp-text-muted, #888)", marginBottom: 6 }}>
              Supported: YouTube, Vimeo, Figma, CodePen, Google Maps
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") applyUrl(); if (e.key === "Escape") setEditing(false); }}
                placeholder="https://www.youtube.com/watch?v=..."
                autoFocus
                style={{
                  flex: 1, padding: "6px 10px", borderRadius: 6,
                  border: "1px solid var(--fp-border, #333)",
                  background: "transparent", color: "inherit", fontSize: 12,
                }}
              />
              <button
                onClick={applyUrl}
                style={{
                  padding: "6px 12px", borderRadius: 6, fontSize: 12,
                  background: "var(--fp-accent, #7c6ef2)", color: "#fff", border: "none", cursor: "pointer",
                }}
              >
                Embed
              </button>
              {embedUrl && (
                <button onClick={() => setEditing(false)} style={{ padding: "6px 10px", borderRadius: 6, fontSize: 12, background: "transparent", color: "inherit", border: "1px solid var(--fp-border, #333)", cursor: "pointer" }}>
                  Cancel
                </button>
              )}
            </div>
            {error && <div style={{ marginTop: 6, fontSize: 11, color: "#f87171" }}>{error}</div>}
          </div>
        ) : (
          <div>
            <iframe
              src={embedUrl}
              style={{ width: "100%", height: 400, border: "none", display: "block" }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              title={caption ?? "Embedded content"}
            />
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", background: "var(--fp-bg, #0e0e0e)" }}>
              <input
                value={caption ?? ""}
                onChange={(e) => updateAttributes({ caption: e.target.value })}
                placeholder="Caption (optional)"
                style={{
                  flex: 1, background: "transparent", border: "none", color: "var(--fp-text-muted, #888)",
                  fontSize: 11, outline: "none",
                }}
              />
              <button onClick={() => { setUrlInput(node.attrs.originalUrl ?? embedUrl ?? ""); setEditing(true); }} style={{ fontSize: 11, color: "var(--fp-text-muted, #888)", background: "transparent", border: "none", cursor: "pointer", padding: "2px 6px", borderRadius: 4 }}>
                Change URL
              </button>
            </div>
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}

export const EmbedBlockExtension = Node.create({
  name: "embedBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: null },
      originalUrl: { default: null },
      caption: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="embed-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const url = safeEmbedUrl(HTMLAttributes.url);
    if (!url) return ["div", mergeAttributes({ "data-type": "embed-block" })];
    return [
      "div",
      mergeAttributes({ "data-type": "embed-block", style: "margin: 8px 0;" }),
      [
        "iframe",
        {
          src: url,
          style: "width: 100%; height: 400px; border: none; border-radius: 8px;",
          allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen",
          title: HTMLAttributes.caption ?? "Embedded content",
        },
      ],
      ...(HTMLAttributes.caption
        ? [["p", { style: "font-size: 12px; color: #888; text-align: center; margin: 4px 0;" }, HTMLAttributes.caption]]
        : []),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(EmbedNodeView);
  },

  addCommands() {
    return {
      setEmbedBlock:
        (options) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: options }),
    };
  },
});

// ── Bookmark Card NodeView ───────────────────────────────────────────

interface BookmarkMeta {
  title: string;
  description: string;
  favicon: string;
  loading: boolean;
  error: string | null;
}

function BookmarkNodeView({ node, updateAttributes, selected }: NodeViewProps) {
  const [editing, setEditing] = useState(!node.attrs.url);
  const [urlInput, setUrlInput] = useState(node.attrs.url ?? "");
  const [meta, setMeta] = useState<BookmarkMeta>({
    title: node.attrs.title ?? "",
    description: node.attrs.description ?? "",
    favicon: node.attrs.favicon ?? "",
    loading: false,
    error: null,
  });

  const fetchMeta = useCallback(async (url: string) => {
    setMeta((m) => ({ ...m, loading: true, error: null }));
    try {
      const preview = await loadLinkPreview(url);
      updateAttributes({ title: preview.title || url, description: preview.description, favicon: preview.icon ?? "", url });
      setMeta({ title: preview.title || url, description: preview.description, favicon: preview.icon ?? "", loading: false, error: null });
    } catch {
      updateAttributes({ title: url, description: "", favicon: "", url });
      setMeta({ title: url, description: "", favicon: "", loading: false, error: "could not load preview" });
    }
    setEditing(false);
  }, [updateAttributes]);

  const applyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    fetchMeta(trimmed);
  };

  const url = safeLinkUrl(node.attrs.url);
  const title = meta.title || node.attrs.title || url;
  const description = meta.description || node.attrs.description || "";
  const favicon = faviconSrc(meta.favicon || node.attrs.favicon);

  return (
    <NodeViewWrapper>
      <div
        style={{
          border: `2px solid ${selected ? "var(--fp-accent, #7c6ef2)" : "var(--fp-border, #2e2e2e)"}`,
          borderRadius: 10,
          overflow: "hidden",
          margin: "8px 0",
          background: "var(--fp-bg-secondary, #1a1a1a)",
        }}
      >
        {editing || !url ? (
          <div style={{ padding: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "var(--fp-text-muted, #888)", marginBottom: 8 }}>Bookmark URL</div>
            <div style={{ display: "flex", gap: 6 }}>
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") applyUrl(); if (e.key === "Escape") setEditing(false); }}
                placeholder="https://example.com"
                autoFocus
                style={{ flex: 1, padding: "6px 10px", borderRadius: 6, border: "1px solid var(--fp-border, #333)", background: "transparent", color: "inherit", fontSize: 12 }}
              />
              <button
                onClick={applyUrl}
                disabled={meta.loading}
                style={{ padding: "6px 12px", borderRadius: 6, fontSize: 12, background: "var(--fp-accent, #7c6ef2)", color: "#fff", border: "none", cursor: "pointer" }}
              >
                {meta.loading ? "Loading..." : "Bookmark"}
              </button>
            </div>
          </div>
        ) : (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: "flex", gap: 12, padding: 12, textDecoration: "none", color: "inherit", cursor: "pointer" }}
            onClick={(e) => { if (selected) e.preventDefault(); }}
          >
            {favicon && (
              <img src={favicon} alt="" style={{ width: 32, height: 32, borderRadius: 4, flexShrink: 0, alignSelf: "flex-start" }} />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--fp-text, #e0e0e0)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {title}
              </div>
              {description && (
                <div style={{ fontSize: 11, color: "var(--fp-text-muted, #888)", marginTop: 2, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {description}
                </div>
              )}
              <div style={{ fontSize: 10, color: "var(--fp-text-muted, #555)", marginTop: 4 }}>
                {(() => { try { return new URL(url).hostname; } catch { return url; } })()}
              </div>
              {meta.error && <div style={{ fontSize: 11, color: '#f87171', marginTop: 4 }}>{meta.error}</div>}
            </div>
            <button
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setUrlInput(url); setEditing(true); }}
              style={{ alignSelf: "flex-start", padding: "2px 6px", borderRadius: 4, fontSize: 10, background: "transparent", border: "1px solid var(--fp-border, #333)", color: "var(--fp-text-muted, #888)", cursor: "pointer" }}
            >
              Edit
            </button>
          </a>
        )}
      </div>
    </NodeViewWrapper>
  );
}

/**
 * A bookmark favicon is shown only when it is an inlined image (data:image/...), which the app
 * fetches itself through the guarded Rust image fetch. Older documents stored remote favicon URLs
 * (including a third-party favicon service); those are kept in the file but never loaded.
 */
export function faviconSrc(value: unknown): string | null {
  return typeof value === "string" && /^data:image\//i.test(value.trim()) ? value.trim() : null;
}

export const BookmarkBlockExtension = Node.create({
  name: "bookmarkBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: null },
      title: { default: null },
      description: { default: null },
      favicon: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="bookmark-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const { title, favicon, description } = HTMLAttributes;
    const url = safeLinkUrl(HTMLAttributes.url);
    return [
      "div",
      mergeAttributes({ "data-type": "bookmark-block", style: "border: 1px solid #333; border-radius: 8px; padding: 12px; margin: 8px 0; display: flex; gap: 10px;" }),
      ...(faviconSrc(favicon) ? [["img", { src: faviconSrc(favicon), style: "width: 20px; height: 20px;", alt: "" }]] : []),
      [
        "div",
        { style: "flex: 1; min-width: 0;" },
        ["a", { href: url ?? "#", target: "_blank", style: "font-weight: 600; font-size: 13px; text-decoration: none;" }, title ?? url ?? "Bookmark"],
        ...(description ? [["p", { style: "font-size: 11px; color: #888; margin: 2px 0 0;" }, description]] : []),
      ],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(BookmarkNodeView);
  },

  addCommands() {
    return {
      setBookmarkBlock:
        (options) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: options }),
    };
  },
});

// ── File Attachment NodeView ─────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(mimeType: string): string {
  if (mimeType.startsWith("image/")) return "🖼";
  if (mimeType.startsWith("video/")) return "🎬";
  if (mimeType.startsWith("audio/")) return "🎵";
  if (mimeType.includes("pdf")) return "📄";
  if (mimeType.includes("zip") || mimeType.includes("archive")) return "🗜";
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) return "📊";
  if (mimeType.includes("word") || mimeType.includes("document")) return "📝";
  return "📎";
}

function FileAttachmentNodeView({ node, updateAttributes, selected }: NodeViewProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { name, size, mimeType, dataUrl } = node.attrs;

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      updateAttributes({
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        dataUrl: file.size < 5 * 1024 * 1024 ? reader.result as string : null,
        path: null,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  if (!name) {
    return (
      <NodeViewWrapper>
        <div
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? "var(--fp-accent, #7c6ef2)" : "var(--fp-border, #333)"}`,
            borderRadius: 10,
            padding: "20px 16px",
            textAlign: "center",
            cursor: "pointer",
            margin: "8px 0",
            background: dragging ? "var(--fp-accent-glow, rgba(124,110,242,0.08))" : "transparent",
            transition: "all 0.15s",
          }}
        >
          <div style={{ fontSize: 24, marginBottom: 6 }}>📎</div>
          <div style={{ fontSize: 13, color: "var(--fp-text, #e0e0e0)", fontWeight: 600 }}>Attach a file</div>
          <div style={{ fontSize: 11, color: "var(--fp-text-muted, #888)", marginTop: 2 }}>Click to browse or drag and drop</div>
          <input ref={inputRef} type="file" style={{ display: "none" }} onChange={handleInputChange} />
        </div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper>
      <div
        style={{
          border: `2px solid ${selected ? "var(--fp-accent, #7c6ef2)" : "var(--fp-border, #2e2e2e)"}`,
          borderRadius: 10,
          padding: "10px 14px",
          margin: "8px 0",
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "var(--fp-bg-secondary, #1a1a1a)",
        }}
      >
        <span style={{ fontSize: 22, flexShrink: 0 }}>{fileIcon(mimeType ?? "")}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--fp-text, #e0e0e0)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {name}
          </div>
          <div style={{ fontSize: 11, color: "var(--fp-text-muted, #888)" }}>
            {mimeType} · {formatBytes(size ?? 0)}
          </div>
        </div>
        {dataUrl && (
          <a
            href={dataUrl}
            download={name}
            style={{ padding: "4px 10px", borderRadius: 6, fontSize: 11, background: "var(--fp-bg-tertiary, #2a2a2a)", color: "var(--fp-text-secondary, #bbb)", textDecoration: "none", border: "1px solid var(--fp-border, #333)" }}
          >
            Download
          </a>
        )}
        <button
          onClick={() => updateAttributes({ name: null, size: null, mimeType: null, dataUrl: null, path: null })}
          style={{ padding: "4px 8px", borderRadius: 6, fontSize: 11, background: "transparent", color: "var(--fp-text-muted, #888)", border: "1px solid var(--fp-border, #333)", cursor: "pointer" }}
        >
          Remove
        </button>
      </div>
    </NodeViewWrapper>
  );
}

export const FileAttachmentExtension = Node.create({
  name: "fileAttachmentBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      name: { default: null },
      size: { default: null },
      mimeType: { default: null },
      dataUrl: { default: null },
      path: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="file-attachment"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const { name, size, mimeType } = HTMLAttributes;
    return [
      "div",
      mergeAttributes({ "data-type": "file-attachment", style: "border: 1px solid #333; border-radius: 8px; padding: 10px; margin: 8px 0; display: flex; align-items: center; gap: 10px;" }),
      ["span", {}, fileIcon(mimeType ?? "")],
      ["div", {}, ["strong", {}, name ?? "Attachment"], ...(size ? [["small", { style: "color:#888;" }, ` · ${formatBytes(size)}`]] : [])],
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(FileAttachmentNodeView);
  },

  addCommands() {
    return {
      setFileAttachmentBlock:
        (options) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: options }),
    };
  },
});

export function cleanupRecordingResources(
  streamRef: { current: MediaStream | null },
  audioCtxRef: { current: AudioContext | null },
) {
  streamRef.current?.getTracks().forEach((track) => track.stop());
  audioCtxRef.current?.close();
  streamRef.current = null;
  audioCtxRef.current = null;
}

// ── Audio Recording NodeView ─────────────────────────────────────────

function AudioRecordingNodeView({ node, updateAttributes, selected }: NodeViewProps) {
  const [recording, setRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const { dataUrl, title, duration } = node.attrs;

  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteTimeDomainData(dataArray);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "var(--fp-accent, #7c6ef2)";
    ctx.lineWidth = 2;
    ctx.beginPath();

    const sliceWidth = canvas.width / bufferLength;
    let x = 0;
    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * canvas.height) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceWidth;
    }
    ctx.stroke();
    animFrameRef.current = requestAnimationFrame(drawWaveform);
  }, []);

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Set up analyser for waveform
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const mr = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/ogg" });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType });
        const reader = new FileReader();
        reader.onload = () => {
          updateAttributes({ dataUrl: reader.result as string, duration: recordingTime });
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
        audioCtx.close();
        analyserRef.current = null;
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      };

      mr.start(100);
      setRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => setRecordingTime((t) => t + 1), 1000);
      animFrameRef.current = requestAnimationFrame(drawWaveform);
    } catch (e) {
      cleanupRecordingResources(streamRef, audioCtxRef);
      setError("Microphone access denied or not available.");
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioCtxRef.current?.close();
    };
  }, []);

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <NodeViewWrapper>
      <div
        style={{
          border: `2px solid ${selected ? "var(--fp-accent, #7c6ef2)" : "var(--fp-border, #2e2e2e)"}`,
          borderRadius: 10,
          padding: 12,
          margin: "8px 0",
          background: "var(--fp-bg-secondary, #1a1a1a)",
        }}
      >
        {/* Title input */}
        <input
          value={title ?? ""}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Recording title (optional)"
          style={{
            width: "100%", background: "transparent", border: "none",
            borderBottom: "1px solid var(--fp-border, #333)", padding: "4px 0",
            color: "var(--fp-text, #e0e0e0)", fontSize: 12, marginBottom: 10, outline: "none",
          }}
        />

        {/* Waveform canvas */}
        <canvas
          ref={canvasRef}
          width={400}
          height={48}
          style={{
            width: "100%", height: 48, display: "block",
            background: "var(--fp-bg, #0e0e0e)", borderRadius: 6, marginBottom: 10,
            opacity: recording ? 1 : 0.4,
          }}
        />

        {error && <div style={{ fontSize: 11, color: "#f87171", marginBottom: 8 }}>{error}</div>}

        {/* Controls */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {!dataUrl && !recording && (
            <button
              onClick={startRecording}
              style={{
                display: "flex", alignItems: "center", gap: 6, padding: "6px 14px",
                borderRadius: 999, fontSize: 12, background: "#ef4444", color: "#fff", border: "none", cursor: "pointer", fontWeight: 600,
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff", display: "inline-block" }} />
              Record
            </button>
          )}
          {recording && (
            <>
              <button
                onClick={stopRecording}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 999, fontSize: 12, background: "var(--fp-bg-tertiary, #2a2a2a)", color: "var(--fp-text, #e0e0e0)", border: "1px solid var(--fp-border, #333)", cursor: "pointer" }}
              >
                <span style={{ width: 8, height: 8, borderRadius: 2, background: "#f87171", display: "inline-block" }} />
                Stop
              </button>
              <span style={{ fontSize: 12, color: "#f87171", fontVariantNumeric: "tabular-nums" }}>
                {formatTime(recordingTime)}
              </span>
            </>
          )}
          {dataUrl && (
            <>
              <audio controls src={dataUrl} style={{ flex: 1, height: 32 }} />
              {duration != null && (
                <span style={{ fontSize: 11, color: "var(--fp-text-muted, #888)" }}>
                  {formatTime(duration)}
                </span>
              )}
              <button
                onClick={() => {
                  updateAttributes({ dataUrl: null, duration: null });
                  setRecordingTime(0);
                }}
                style={{ padding: "4px 8px", borderRadius: 6, fontSize: 11, background: "transparent", border: "1px solid var(--fp-border, #333)", color: "var(--fp-text-muted, #888)", cursor: "pointer" }}
              >
                Re-record
              </button>
            </>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  );
}

export const AudioRecordingExtension = Node.create({
  name: "audioRecordingBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      dataUrl: { default: null },
      title: { default: null },
      duration: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="audio-recording"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    const { dataUrl, title, duration } = HTMLAttributes;
    return [
      "div",
      mergeAttributes({ "data-type": "audio-recording", style: "border: 1px solid #333; border-radius: 8px; padding: 10px; margin: 8px 0;" }),
      ...(title ? [["p", { style: "font-weight: 600; font-size: 12px; margin: 0 0 6px;" }, title]] : []),
      ...(dataUrl
        ? [["audio", { src: dataUrl, controls: "true", style: "width: 100%;" }]]
        : [["p", { style: "color: #888; font-size: 11px;" }, "No recording yet"]]),
      ...(duration != null ? [["small", { style: "color: #888; font-size: 10px;" }, ` ${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, "0")}`]] : []),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(AudioRecordingNodeView);
  },

  addCommands() {
    return {
      setAudioRecordingBlock:
        (options) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { ...options } }),
    };
  },
});


