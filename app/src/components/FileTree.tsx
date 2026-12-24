import { useMemo, useState } from "react";
import type { WorkspaceTreeNode } from "../store/workspaceSlice";

interface FileTreeProps {
  activePath: string | null;
  onCreateFile: (parentPath: string, name: string) => void;
  onCreateFolder: (parentPath: string, name: string) => void;
  onDeleteEntry: (path: string) => void;
  onOpenFile: (path: string) => void;
  onRenameEntry: (path: string, nextName: string) => void;
  onMoveEntry: (sourcePath: string, targetDirectoryPath: string) => void;
  rootPath: string | null;
  tree: WorkspaceTreeNode[];
}

export function FileTree({
  activePath,
  onCreateFile,
  onCreateFolder,
  onDeleteEntry,
  onMoveEntry,
  onOpenFile,
  onRenameEntry,
  rootPath,
  tree,
}: FileTreeProps) {
  const [draggedPath, setDraggedPath] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const expandedState = useMemo(
    () => ({
      ...Object.fromEntries(tree.filter((node) => node.isDirectory).map((node) => [node.path, true])),
      ...expanded,
    }),
    [expanded, tree],
  );

  const toggleExpanded = (path: string) =>
    setExpanded((state) => ({
      ...state,
      [path]: !(state[path] ?? true),
    }));

  const askName = (label: string, fallback: string) => {
    const next = window.prompt(label, fallback)?.trim();
    return next || null;
  };

  const renderNode = (node: WorkspaceTreeNode, depth = 0) => {
    const isExpanded = expandedState[node.path] ?? true;
    const dropTarget = node.isDirectory ? node.path : node.path.split("/").slice(0, -1).join("/");
    const childCount = node.children?.length ?? 0;

    return (
      <div key={node.path}>
        <button
          className={`fs-tree-row${node.isDirectory ? " fs-tree-dir" : ""}${activePath === node.path ? " is-active" : ""}`}
          draggable
          onClick={() => {
            if (node.isDirectory) {
              toggleExpanded(node.path);
              return;
            }
            onOpenFile(node.path);
          }}
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDragStart={() => setDraggedPath(node.path)}
          onDrop={(event) => {
            event.preventDefault();
            if (!draggedPath || draggedPath === node.path) return;
            onMoveEntry(draggedPath, dropTarget || rootPath || "");
            setDraggedPath(null);
          }}
          onDragEnd={() => setDraggedPath(null)}
          style={{ paddingLeft: `${depth * 15 + 12}px` }}
          title={node.path}
        >
          <span className="fs-tree-glyph" aria-hidden>{node.isDirectory ? (isExpanded ? "–" : "+") : "·"}</span>
          <span className="fs-tree-name">{node.name}</span>
          {node.isDirectory && childCount > 0 ? (
            <span className="fs-tree-count">{childCount}</span>
          ) : null}
          <span className="fs-tree-actions">
            <span
              className="fs-tree-action"
              onClick={(event) => {
                event.stopPropagation();
                const nextName = askName("Rename entry", node.name);
                if (nextName) onRenameEntry(node.path, nextName);
              }}
            >
              rename
            </span>
            {node.isDirectory ? (
              <span
                className="fs-tree-action"
                onClick={(event) => {
                  event.stopPropagation();
                  const nextName = askName("New file name", "Untitled.md");
                  if (nextName) onCreateFile(node.path, nextName);
                }}
              >
                +file
              </span>
            ) : null}
            {node.isDirectory ? (
              <span
                className="fs-tree-action"
                onClick={(event) => {
                  event.stopPropagation();
                  const nextName = askName("New folder name", "New Folder");
                  if (nextName) onCreateFolder(node.path, nextName);
                }}
              >
                +dir
              </span>
            ) : null}
            <span
              className="fs-tree-action fs-tree-action--danger"
              onClick={(event) => {
                event.stopPropagation();
                if (window.confirm(`Delete ${node.name}?`)) {
                  onDeleteEntry(node.path);
                }
              }}
            >
              del
            </span>
          </span>
        </button>
        {node.isDirectory && isExpanded ? (
          <div>{(node.children ?? []).map((child) => renderNode(child, depth + 1))}</div>
        ) : null}
      </div>
    );
  };

  return (
    <aside className="flex h-full w-72 flex-col border-r border-fp-border bg-fp-bg-secondary">
      <div className="border-b border-fp-border px-4 py-4">
        <div className="fs-shelf-head">Shelf</div>
        <div className="fs-shelf-sub mt-1 truncate">{rootPath ? rootPath.split("/").pop() : "Open a folder"}</div>
        {rootPath ? (
          <div className="mt-3 flex gap-2 text-xs">
            <button
              className="rounded-lg border border-fp-border px-2.5 py-1 text-fp-text-secondary transition-colors hover:border-fp-accent hover:bg-fp-surface hover:text-fp-text"
              onClick={() => {
                const nextName = askName("New file name", "Untitled.md");
                if (nextName) onCreateFile(rootPath, nextName);
              }}
            >
              New file
            </button>
            <button
              className="rounded-lg border border-fp-border px-2.5 py-1 text-fp-text-secondary transition-colors hover:border-fp-accent hover:bg-fp-surface hover:text-fp-text"
              onClick={() => {
                const nextName = askName("New folder name", "New Folder");
                if (nextName) onCreateFolder(rootPath, nextName);
              }}
            >
              New folder
            </button>
          </div>
        ) : null}
      </div>
      <div className="flex-1 overflow-auto px-2 py-3">
        {tree.length === 0 ? (
          <div className="px-2 text-sm text-fp-text-muted">
            {rootPath ? "This folder is empty." : "No folder open — choose one to begin."}
          </div>
        ) : null}
        {tree.map((node) => renderNode(node))}
      </div>
    </aside>
  );
}
