/**
 * Media Extensions — Video and Audio node extensions for TipTap.
 * Adds HTML5 video, iframe embeds, and HTML5 audio as block nodes.
 */

import { Node, mergeAttributes } from "@tiptap/core";

// ─── Video Extension ────────────────────────────────────────────────

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    video: {
      /** Insert a video (HTML5 or iframe embed) */
      setVideo: (options: { src: string; title?: string }) => ReturnType;
    };
    audio: {
      /** Insert an audio player */
      setAudio: (options: { src: string; title?: string }) => ReturnType;
    };
  }
}

/** Detect if a URL is an embeddable video (YouTube, Vimeo, etc.) */
function getEmbedUrl(url: string): string | null {
  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;

  return null;
}

export const VideoExtension = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      title: { default: null },
      width: { default: "100%" },
    };
  },

  parseHTML() {
    return [
      { tag: "video[src]" },
      { tag: 'div[data-type="video"]' },
      { tag: 'iframe[data-type="video"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const src = HTMLAttributes.src as string;
    const embedUrl = src ? getEmbedUrl(src) : null;

    if (embedUrl) {
      return [
        "div",
        mergeAttributes({ "data-type": "video", class: "media-embed-wrapper" }),
        [
          "iframe",
          {
            src: embedUrl,
            width: HTMLAttributes.width || "100%",
            height: "400",
            frameborder: "0",
            allow: "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture",
            allowfullscreen: "true",
            title: HTMLAttributes.title || "Embedded video",
            style: "border:none; border-radius: 8px; max-width: 100%;",
          },
        ],
      ];
    }

    return [
      "video",
      mergeAttributes(HTMLAttributes, {
        controls: "true",
        style: "max-width: 100%; border-radius: 8px;",
      }),
    ];
  },

  addCommands() {
    return {
      setVideo:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: options,
          });
        },
    };
  },
});

// ─── Audio Extension ────────────────────────────────────────────────

export const AudioExtension = Node.create({
  name: "audio",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: { default: null },
      title: { default: null },
    };
  },

  parseHTML() {
    return [
      { tag: "audio[src]" },
      { tag: 'div[data-type="audio"]' },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ "data-type": "audio", style: "margin: 8px 0;" }),
      ...(HTMLAttributes.title
        ? [
            [
              "div",
              {
                style:
                  "font-size: 11px; color: var(--fp-text-muted, #888); margin-bottom: 4px;",
              },
              HTMLAttributes.title,
            ] as const,
          ]
        : []),
      [
        "audio",
        mergeAttributes(
          { src: HTMLAttributes.src },
          {
            controls: "true",
            style: "width: 100%; max-width: 500px;",
          }
        ),
      ],
    ];
  },

  addCommands() {
    return {
      setAudio:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: options,
          });
        },
    };
  },
});
