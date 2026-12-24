import { useState, useMemo } from "react";
import {
  GitCompareArrows,
  Check,
  X,
  CheckCheck,
  XCircle,
  ToggleLeft,
  ToggleRight,
  Filter,
  Type,
  Trash2,
  Paintbrush,
} from "../lib/icons";

export interface TrackedChange {
  id: string;
  type: "insert" | "delete" | "format";
  author: string;
  timestamp: Date;
  contentPreview: string;
  from: number;
  to: number;
}

interface TrackChangesProps {
  changes: TrackedChange[];
  isTracking: boolean;
  onToggleTracking: () => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  onAcceptAll: () => void;
  onRejectAll: () => void;
}

const AUTHOR_COLORS: Record<string, { bg: string; text: string; border: string }> = {};
// Warm, earthy categorical palette for author attribution — terracotta, amber,
// sage, warm-plum and kin. Intentionally warm-only, no cool hues.
const COLOR_PALETTE = [
  { bg: "bg-orange-50", text: "text-orange-700", border: "border-orange-200" },   // terracotta
  { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },      // amber
  { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },// sage
  { bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },         // warm plum
  { bg: "bg-yellow-50", text: "text-yellow-700", border: "border-yellow-200" },   // gold
  { bg: "bg-lime-50", text: "text-lime-700", border: "border-lime-200" },         // moss
  { bg: "bg-stone-100", text: "text-stone-700", border: "border-stone-300" },     // clay
  { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" },            // brick
];

function getAuthorColor(author: string) {
  if (!AUTHOR_COLORS[author]) {
    const idx = Object.keys(AUTHOR_COLORS).length % COLOR_PALETTE.length;
    AUTHOR_COLORS[author] = COLOR_PALETTE[idx];
  }
  return AUTHOR_COLORS[author];
}

const TYPE_CONFIG = {
  insert: {
    label: "INSERT",
    icon: Type,
    badgeBg: "bg-green-100",
    badgeText: "text-green-700",
    stripeBg: "border-l-green-500",
  },
  delete: {
    label: "DELETE",
    icon: Trash2,
    badgeBg: "bg-red-100",
    badgeText: "text-red-700",
    stripeBg: "border-l-red-500",
  },
  format: {
    label: "FORMAT",
    icon: Paintbrush,
    badgeBg: "bg-yellow-100",
    badgeText: "text-yellow-700",
    stripeBg: "border-l-yellow-500",
  },
} as const;

export function TrackChanges({
  changes,
  isTracking,
  onToggleTracking,
  onAccept,
  onReject,
  onAcceptAll,
  onRejectAll,
}: TrackChangesProps) {
  const [filterAuthor, setFilterAuthor] = useState<string | null>(null);
  const [showFilterDropdown, setShowFilterDropdown] = useState(false);

  const authors = useMemo(() => {
    const set = new Set<string>();
    for (const c of changes) set.add(c.author);
    return Array.from(set);
  }, [changes]);

  const filteredChanges = useMemo(() => {
    if (!filterAuthor) return changes;
    return changes.filter((c) => c.author === filterAuthor);
  }, [changes, filterAuthor]);

  const formatTimestamp = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="w-72 h-full flex flex-col bg-white border-l border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <GitCompareArrows size={16} className="text-gray-600" />
          <h3 className="text-sm font-semibold text-gray-900">
            Track Changes
          </h3>
        </div>
        <span className="text-xs text-gray-400">
          {filteredChanges.length} change
          {filteredChanges.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Tracking toggle */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
        <span className="text-xs font-medium text-gray-700">
          Track changes
        </span>
        <button
          onClick={onToggleTracking}
          className="flex items-center gap-1.5 transition-colors"
          title={isTracking ? "Disable tracking" : "Enable tracking"}
        >
          {isTracking ? (
            <>
              <ToggleRight size={22} className="text-[var(--fp-accent)]" />
              <span className="text-xs font-medium text-[var(--fp-accent)]">On</span>
            </>
          ) : (
            <>
              <ToggleLeft size={22} className="text-gray-400" />
              <span className="text-xs text-gray-400">Off</span>
            </>
          )}
        </button>
      </div>

      {/* Bulk actions + filter */}
      {changes.length > 0 && (
        <div className="px-4 py-2 border-b border-gray-100 space-y-2">
          {/* Accept All / Reject All */}
          <div className="flex gap-2">
            <button
              onClick={onAcceptAll}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 bg-green-50 text-green-700 text-xs font-medium rounded-md border border-green-200 hover:bg-green-100 transition-colors"
            >
              <CheckCheck size={14} />
              Accept All
            </button>
            <button
              onClick={onRejectAll}
              className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 bg-red-50 text-red-700 text-xs font-medium rounded-md border border-red-200 hover:bg-red-100 transition-colors"
            >
              <XCircle size={14} />
              Reject All
            </button>
          </div>

          {/* Author filter */}
          {authors.length > 1 && (
            <div className="relative">
              <button
                onClick={() => setShowFilterDropdown(!showFilterDropdown)}
                className={`flex items-center gap-1.5 px-2 py-1 text-xs rounded-md border transition-colors w-full ${
                  filterAuthor
                    ? "border-[var(--fp-accent)] bg-[var(--fp-accent-soft)] text-[var(--fp-accent)]"
                    : "border-gray-200 text-gray-600 hover:bg-gray-50"
                }`}
              >
                <Filter size={12} />
                {filterAuthor ?? "Filter by author"}
                {filterAuthor && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setFilterAuthor(null);
                      setShowFilterDropdown(false);
                    }}
                    className="ml-auto p-0.5 hover:bg-[var(--fp-accent-soft)] rounded"
                  >
                    <X size={10} />
                  </button>
                )}
              </button>

              {showFilterDropdown && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-md shadow-lg z-10 py-1">
                  <button
                    onClick={() => {
                      setFilterAuthor(null);
                      setShowFilterDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 ${
                      !filterAuthor ? "text-[var(--fp-accent)] font-medium" : "text-gray-700"
                    }`}
                  >
                    All authors
                  </button>
                  {authors.map((author) => {
                    const color = getAuthorColor(author);
                    return (
                      <button
                        key={author}
                        onClick={() => {
                          setFilterAuthor(author);
                          setShowFilterDropdown(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 flex items-center gap-2 ${
                          filterAuthor === author
                            ? "text-[var(--fp-accent)] font-medium"
                            : "text-gray-700"
                        }`}
                      >
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${color.bg} border ${color.border}`}
                        />
                        {author}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Change list */}
      <div className="flex-1 overflow-y-auto">
        {filteredChanges.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400 px-6 text-center">
            <GitCompareArrows size={32} className="mb-3 opacity-40" />
            <p className="text-sm">
              {changes.length === 0
                ? "No changes tracked"
                : "No changes match filter"}
            </p>
            <p className="text-xs mt-1">
              {isTracking
                ? "Edits will appear here as you type"
                : "Enable tracking to start recording changes"}
            </p>
          </div>
        ) : (
          filteredChanges.map((change) => {
            const config = TYPE_CONFIG[change.type];
            const authorColor = getAuthorColor(change.author);

            return (
              <div
                key={change.id}
                className={`px-4 py-3 border-b border-gray-100 border-l-2 ${config.stripeBg} hover:bg-gray-50 transition-colors`}
              >
                {/* Type badge + author + time */}
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${config.badgeBg} ${config.badgeText}`}
                  >
                    <config.icon size={10} />
                    {config.label}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${authorColor.bg} ${authorColor.text} border ${authorColor.border}`}
                  >
                    {change.author}
                  </span>
                  <span className="text-[10px] text-gray-400 ml-auto">
                    {formatTimestamp(change.timestamp)}
                  </span>
                </div>

                {/* Content preview */}
                <p
                  className={`text-xs leading-relaxed break-words mb-2 ${
                    change.type === "delete"
                      ? "line-through text-red-500/80"
                      : change.type === "insert"
                      ? "text-green-700/80"
                      : "text-yellow-700/80"
                  }`}
                >
                  {change.contentPreview.length > 100
                    ? change.contentPreview.slice(0, 100) + "..."
                    : change.contentPreview}
                </p>

                {/* Accept / Reject buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onAccept(change.id)}
                    className="flex items-center gap-1 px-2.5 py-1 bg-green-50 text-green-700 text-[11px] font-medium rounded border border-green-200 hover:bg-green-100 transition-colors"
                  >
                    <Check size={12} />
                    Accept
                  </button>
                  <button
                    onClick={() => onReject(change.id)}
                    className="flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 text-[11px] font-medium rounded border border-red-200 hover:bg-red-100 transition-colors"
                  >
                    <X size={12} />
                    Reject
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Status bar */}
      <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
        <span className="text-[10px] text-gray-500">
          {isTracking ? "Tracking active" : "Tracking paused"}
        </span>
        {authors.length > 0 && (
          <div className="flex items-center gap-1">
            {authors.slice(0, 4).map((author) => {
              const color = getAuthorColor(author);
              return (
                <div
                  key={author}
                  title={author}
                  className={`w-5 h-5 rounded-full ${color.bg} border ${color.border} flex items-center justify-center text-[9px] font-bold ${color.text}`}
                >
                  {author.charAt(0).toUpperCase()}
                </div>
              );
            })}
            {authors.length > 4 && (
              <span className="text-[10px] text-gray-400 ml-0.5">
                +{authors.length - 4}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
