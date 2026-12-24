import { useState, useEffect, useRef, useCallback } from "react";
import type { Editor } from "@tiptap/react";
import {
  Heading1, Heading2, Heading3, List, ListOrdered, Quote,
  Code2, Minus, Calculator, Columns2, Columns3, Type,
  Info, AlertTriangle, CheckCircle, AlertCircle, ChevronRight,
  Table2, ImageIcon, BookOpen, GraduationCap, Library,
  Video, Music, Bold, Italic, Underline, Strikethrough,
  AlignLeft, AlignCenter, AlignRight, ListChecks, Upload,
  Globe, Bookmark, Paperclip, Mic,
} from "../lib/icons";

interface SlashCommand {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  action: (editor: Editor) => void;
}

interface SlashCommandMenuProps {
  editor: Editor;
  query: string;
  position: { top: number; left: number };
  onClose: () => void;
  onExecute: () => void;
}

const iconCls = "w-4 h-4 flex-shrink-0";

const COMMANDS: SlashCommand[] = [
  {
    id: "h1", label: "Heading 1", description: "Large section heading",
    icon: <Heading1 className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: "h2", label: "Heading 2", description: "Medium section heading",
    icon: <Heading2 className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: "h3", label: "Heading 3", description: "Small section heading",
    icon: <Heading3 className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: "bullet", label: "Bullet List", description: "Unordered list",
    icon: <List className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleBulletList().run(),
  },
  {
    id: "numbered", label: "Numbered List", description: "Ordered list",
    icon: <ListOrdered className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleOrderedList().run(),
  },
  {
    id: "quote", label: "Quote", description: "Block quotation",
    icon: <Quote className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleBlockquote().run(),
  },
  {
    id: "code", label: "Code Block", description: "Syntax-highlighted code",
    icon: <Code2 className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: "divider", label: "Divider", description: "Horizontal rule",
    icon: <Minus className={iconCls} />,
    action: (ed) => ed.chain().focus().setHorizontalRule().run(),
  },
  {
    id: "equation", label: "Equation", description: "LaTeX math equation",
    icon: <Calculator className={iconCls} />,
    action: (ed) => (ed.commands as any).insertEquation(),
  },
  {
    id: "cols2", label: "2 Columns", description: "Two-column layout",
    icon: <Columns2 className={iconCls} />,
    action: (ed) => (ed.commands as any).insertColumns(2),
  },
  {
    id: "cols3", label: "3 Columns", description: "Three-column layout",
    icon: <Columns3 className={iconCls} />,
    action: (ed) => (ed.commands as any).insertColumns(3),
  },
  {
    id: "callout-info", label: "Info Callout", description: "Blue info box",
    icon: <Info className={iconCls} />,
    action: (ed) => (ed.commands as any).insertCallout("info"),
  },
  {
    id: "callout-warning", label: "Warning Callout", description: "Yellow warning box",
    icon: <AlertTriangle className={iconCls} />,
    action: (ed) => (ed.commands as any).insertCallout("warning"),
  },
  {
    id: "callout-success", label: "Success Callout", description: "Green success box",
    icon: <CheckCircle className={iconCls} />,
    action: (ed) => (ed.commands as any).insertCallout("success"),
  },
  {
    id: "callout-error", label: "Error Callout", description: "Red error box",
    icon: <AlertCircle className={iconCls} />,
    action: (ed) => (ed.commands as any).insertCallout("error"),
  },
  {
    id: "toggle", label: "Toggle Block", description: "Collapsible content section",
    icon: <ChevronRight className={iconCls} />,
    action: (ed) => (ed.commands as any).insertToggle(),
  },
  {
    id: "table", label: "Table", description: "Insert a table with rows and columns",
    icon: <Table2 className={iconCls} />,
    action: (ed) => ed.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
  },
  {
    id: "image", label: "Image (URL)", description: "Embed an image from URL",
    icon: <ImageIcon className={iconCls} />,
    action: (ed) => {
      const url = prompt("Image URL:");
      if (url) ed.chain().focus().setImage({ src: url }).run();
    },
  },
  {
    id: "image-upload", label: "Image (Upload)", description: "Insert image from local file",
    icon: <Upload className={iconCls} />,
    action: (ed) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          ed.chain().focus().setImage({ src: reader.result as string }).run();
        };
        reader.readAsDataURL(file);
      };
      input.click();
    },
  },
  {
    id: "checklist", label: "Checklist", description: "Interactive checkbox list",
    icon: <ListChecks className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleTaskList().run(),
  },
  {
    id: "video", label: "Video", description: "Embed a video (URL, YouTube, Vimeo)",
    icon: <Video className={iconCls} />,
    action: (ed) => {
      const url = prompt("Video URL (YouTube, Vimeo, or direct link):");
      if (url) (ed.commands as any).setVideo({ src: url });
    },
  },
  {
    id: "audio", label: "Audio", description: "Embed an audio player",
    icon: <Music className={iconCls} />,
    action: (ed) => {
      const url = prompt("Audio URL:");
      if (url) {
        const title = prompt("Audio title (optional):") || undefined;
        (ed.commands as any).setAudio({ src: url, title });
      }
    },
  },
  {
    id: "embed", label: "Embed", description: "Embed YouTube, Figma, CodePen, or Maps",
    icon: <Globe className={iconCls} />,
    action: (ed) => (ed.commands as any).setEmbedBlock({ url: null }),
  },
  {
    id: "bookmark", label: "Bookmark", description: "Link card with title and preview",
    icon: <Bookmark className={iconCls} />,
    action: (ed) => (ed.commands as any).setBookmarkBlock({ url: null }),
  },
  {
    id: "file-attachment", label: "File Attachment", description: "Attach a file to this document",
    icon: <Paperclip className={iconCls} />,
    action: (ed) => (ed.commands as any).setFileAttachmentBlock({ name: null, size: null, mimeType: null }),
  },
  {
    id: "audio-record", label: "Audio Recording", description: "Record audio with waveform",
    icon: <Mic className={iconCls} />,
    action: (ed) => (ed.commands as any).setAudioRecordingBlock({}),
  },
  {
    id: "toc", label: "Table of Contents", description: "Auto-generated heading list",
    icon: <BookOpen className={iconCls} />,
    action: (ed) => (ed.commands as any).insertTableOfContents(),
  },
  {
    id: "citation", label: "Citation", description: "Insert a reference citation",
    icon: <GraduationCap className={iconCls} />,
    action: (ed) => {
      const author = prompt("Author (e.g. Smith et al.):");
      if (!author) return;
      const year = prompt("Year:") || new Date().getFullYear().toString();
      const title = prompt("Title:") || "";
      const source = prompt("Source (journal, publisher):") || "";
      const citeKey = `${author.split(/\s/)[0].toLowerCase()}_${year}`;
      (ed.commands as any).insertCitation({ citeKey, author, year, title, source });
    },
  },
  {
    id: "bibliography", label: "Bibliography", description: "Auto-generated reference list",
    icon: <Library className={iconCls} />,
    action: (ed) => (ed.commands as any).insertBibliography(),
  },
  {
    id: "text", label: "Plain Text", description: "Regular paragraph",
    icon: <Type className={iconCls} />,
    action: (ed) => ed.chain().focus().setParagraph().run(),
  },
  // Quick formatting shortcuts
  {
    id: "fmt-bold", label: "Bold", description: "Make text bold (Ctrl+B)",
    icon: <Bold className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleBold().run(),
  },
  {
    id: "fmt-italic", label: "Italic", description: "Make text italic (Ctrl+I)",
    icon: <Italic className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleItalic().run(),
  },
  {
    id: "fmt-underline", label: "Underline", description: "Underline text (Ctrl+U)",
    icon: <Underline className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleUnderline().run(),
  },
  {
    id: "fmt-strikethrough", label: "Strikethrough", description: "Strike through text",
    icon: <Strikethrough className={iconCls} />,
    action: (ed) => ed.chain().focus().toggleStrike().run(),
  },
  {
    id: "fmt-left", label: "Align Left", description: "Align text left",
    icon: <AlignLeft className={iconCls} />,
    action: (ed) => ed.chain().focus().setTextAlign("left").run(),
  },
  {
    id: "fmt-center", label: "Align Center", description: "Center text",
    icon: <AlignCenter className={iconCls} />,
    action: (ed) => ed.chain().focus().setTextAlign("center").run(),
  },
  {
    id: "fmt-right", label: "Align Right", description: "Align text right",
    icon: <AlignRight className={iconCls} />,
    action: (ed) => ed.chain().focus().setTextAlign("right").run(),
  },
  {
    id: "footnote", label: "Footnote", description: "Insert footnote with reference",
    icon: <BookOpen className={iconCls} />,
    action: (ed) => (ed.commands as any).insertFootnote?.(),
  },
  // Slash aliases for quick filtering
  {
    id: "slash-toc", label: "/toc", description: "Insert table of contents",
    icon: <BookOpen className={iconCls} />,
    action: (ed) => (ed.commands as any).insertTableOfContents?.(),
  },
  {
    id: "slash-cite", label: "/cite", description: "Insert citation",
    icon: <GraduationCap className={iconCls} />,
    action: (ed) => {
      const author = prompt("Author (e.g. Smith et al.):");
      if (!author) return;
      const year = prompt("Year:") || new Date().getFullYear().toString();
      const title = prompt("Title:") || "";
      const source = prompt("Source (journal, publisher):") || "";
      const citeKey = `${author.split(/\s/)[0].toLowerCase()}_${year}`;
      (ed.commands as any).insertCitation?.({ citeKey, author, year, title, source });
    },
  },
  {
    id: "slash-bibliography", label: "/bibliography", description: "Insert bibliography block",
    icon: <Library className={iconCls} />,
    action: (ed) => (ed.commands as any).insertBibliography?.(),
  },
  {
    id: "slash-merge", label: "/merge", description: "Insert merge field",
    icon: <Type className={iconCls} />,
    action: (ed) => {
      const name = prompt("Merge field name:", "recipient_name") || "merge_field";
      (ed.commands as any).insertMergeField?.(name);
    },
  },
];

export function SlashCommandMenu({ editor, query, position, onClose, onExecute }: SlashCommandMenuProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  const filtered = query
    ? COMMANDS.filter((c) =>
        c.label.toLowerCase().includes(query.toLowerCase()) ||
        c.description.toLowerCase().includes(query.toLowerCase())
      )
    : COMMANDS;

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const execute = useCallback((cmd: SlashCommand) => {
    cmd.action(editor);
    onExecute();
  }, [editor, onExecute]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        if (filtered[selectedIndex]) {
          execute(filtered[selectedIndex]);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    // Capture phase to beat TipTap's own handlers
    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [filtered, selectedIndex, execute, onClose]);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  if (filtered.length === 0) {
    return (
      <div
        ref={menuRef}
        className="fixed z-[300] bg-[var(--fp-bg,#1e1e2e)] border border-[var(--fp-border,#333)] rounded-lg shadow-xl py-2 px-3"
        style={{ top: position.top, left: position.left }}
      >
        <p className="text-xs text-[var(--fp-text-muted,#888)]">No matching commands</p>
      </div>
    );
  }

  return (
    <div
      ref={menuRef}
      className="fixed z-[300] bg-[var(--fp-bg,#1e1e2e)] border border-[var(--fp-border,#333)] rounded-lg shadow-xl py-1 w-[260px] max-h-[320px] overflow-y-auto"
      style={{ top: position.top, left: position.left }}
    >
      {filtered.map((cmd, i) => (
        <button
          key={cmd.id}
          className={`w-full flex items-center gap-3 px-3 py-1.5 text-left text-xs transition-colors ${
            i === selectedIndex
              ? "bg-[var(--fp-accent,#c0865a)]/15 text-[var(--fp-accent,#c0865a)]"
              : "text-[var(--fp-text-primary,#eee)] hover:bg-[var(--fp-bg-secondary,#2a2a3a)]"
          }`}
          onMouseEnter={() => setSelectedIndex(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            execute(cmd);
          }}
        >
          {cmd.icon}
          <div className="flex-1 min-w-0">
            <div className="truncate font-medium">{cmd.label}</div>
            <div className="truncate text-[10px] text-[var(--fp-text-muted,#888)]">{cmd.description}</div>
          </div>
        </button>
      ))}
    </div>
  );
}
