/**
 * GalleryView — Card/Gallery view for databases.
 * Displays each row as a visual card with an optional cover image column.
 * Parity with common database features: gallery/card layouts per row.
 */

import { useState, useMemo } from 'react';
import { useDatabaseStore } from '../store/databaseStore';
import { applyFilters, applySorts } from '../lib/databaseEngine';
import type { DatabaseRow, DatabaseColumn } from '../types/database';

function getCellDisplay(row: DatabaseRow, col: DatabaseColumn): string {
  const val = row.cells[col.id];
  if (val == null || val === '') return '';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'boolean') return val ? '✓' : '';
  return String(val);
}

function isImageUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return /^(https?:\/\/|data:image\/)/.test(val.trim());
}

interface GalleryCardProps {
  row: DatabaseRow;
  columns: DatabaseColumn[];
  coverColumnId?: string;
  onEdit: (rowId: string) => void;
  onDelete: (rowId: string) => void;
}

function GalleryCard({ row, columns, coverColumnId, onEdit, onDelete }: GalleryCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const coverUrl = coverColumnId
    ? (() => {
        const val = row.cells[coverColumnId];
        return isImageUrl(val) ? val : null;
      })()
    : null;

  // Title = first visible text column
  const titleCol = columns.find((c) => c.visible && c.type === 'text');
  const title = titleCol ? getCellDisplay(row, titleCol) : '';

  // Secondary fields: up to 4 visible non-title columns
  const secondaryFields = columns
    .filter((c) => c.visible && c.id !== titleCol?.id && c.id !== coverColumnId)
    .slice(0, 4);

  return (
    <div className="relative bg-fp-bg-secondary border border-fp-border rounded-lg overflow-hidden flex flex-col hover:border-fp-accent/40 transition-colors group">
      {/* Cover */}
      {coverUrl ? (
        <div className="w-full h-32 bg-fp-surface overflow-hidden flex-shrink-0">
          <img src={coverUrl} alt="" className="w-full h-full object-cover" />
        </div>
      ) : (
        <div className="w-full h-24 bg-fp-surface/50 flex items-center justify-center flex-shrink-0">
          <span className="text-3xl text-fp-text-muted/40">🖼</span>
        </div>
      )}

      {/* Body */}
      <div className="p-3 flex flex-col gap-1.5 flex-1">
        {title && (
          <p className="text-sm font-medium text-fp-text leading-tight truncate">{title}</p>
        )}
        {secondaryFields.map((col) => {
          const display = getCellDisplay(row, col);
          if (!display) return null;
          return (
            <div key={col.id} className="flex items-center gap-1.5 min-w-0">
              <span className="text-[10px] text-fp-text-muted uppercase tracking-wide shrink-0">
                {col.name}
              </span>
              <span className="text-xs text-fp-text-secondary truncate">{display}</span>
            </div>
          );
        })}
      </div>

      {/* Card menu */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={() => setMenuOpen((o) => !o)}
          className="w-6 h-6 flex items-center justify-center rounded bg-fp-bg-secondary/80 text-fp-text-secondary hover:text-fp-text text-xs"
        >
          ⋯
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute right-0 top-7 z-50 bg-fp-bg-secondary border border-fp-border rounded-lg shadow-xl py-1 min-w-[120px]">
              <button
                onClick={() => { onEdit(row.id); setMenuOpen(false); }}
                className="w-full text-left px-3 py-1.5 text-xs text-fp-text hover:bg-fp-surface"
              >
                Edit row
              </button>
              <button
                onClick={() => { onDelete(row.id); setMenuOpen(false); }}
                className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-fp-surface"
              >
                Delete
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface RowEditModalProps {
  row: DatabaseRow;
  columns: DatabaseColumn[];
  dbId: string;
  onClose: () => void;
}

function RowEditModal({ row, columns, dbId, onClose }: RowEditModalProps) {
  const updateCell = useDatabaseStore((s) => s.updateCell);
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    columns.forEach((c) => {
      const v = row.cells[c.id];
      init[c.id] = v != null ? String(v) : '';
    });
    return init;
  });

  const handleSave = () => {
    columns.forEach((col) => {
      const orig = row.cells[col.id] != null ? String(row.cells[col.id]) : '';
      if (draft[col.id] !== orig) {
        updateCell(dbId, row.id, col.id, draft[col.id]);
      }
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-fp-bg-secondary border border-fp-border rounded-xl shadow-2xl w-[480px] max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-fp-border">
          <span className="text-sm font-semibold text-fp-text">Edit Row</span>
          <button onClick={onClose} className="text-fp-text-muted hover:text-fp-text text-lg leading-none">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-3">
          {columns.filter((c) => c.visible).map((col) => (
            <div key={col.id}>
              <label className="block text-xs font-medium text-fp-text-muted mb-1">{col.name}</label>
              {col.type === 'checkbox' ? (
                <input
                  type="checkbox"
                  checked={draft[col.id] === 'true'}
                  onChange={(e) => setDraft((d) => ({ ...d, [col.id]: String(e.target.checked) }))}
                  className="w-4 h-4 accent-fp-accent"
                />
              ) : (
                <input
                  type={col.type === 'number' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                  value={draft[col.id]}
                  onChange={(e) => setDraft((d) => ({ ...d, [col.id]: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-sm bg-fp-bg border border-fp-border rounded text-fp-text focus:outline-none focus:border-fp-accent"
                />
              )}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-fp-border">
          <button onClick={onClose} className="px-3 py-1.5 text-xs text-fp-text-secondary hover:text-fp-text">Cancel</button>
          <button onClick={handleSave} className="px-3 py-1.5 text-xs bg-fp-accent text-white rounded hover:bg-fp-accent/80">Save</button>
        </div>
      </div>
    </div>
  );
}

export function GalleryView({ dbId, viewId }: { dbId: string; viewId: string }) {
  const db = useDatabaseStore((s) => s.databases.find((d) => d.id === dbId));
  const { addRow, removeRow, updateView } = useDatabaseStore();
  const [editingRowId, setEditingRowId] = useState<string | null>(null);

  if (!db) return null;
  const view = db.views.find((v) => v.id === viewId);
  if (!view) return null;

  // Determine cover column: prefer first url/text column or user selection
  const imageColumns = db.columns.filter((c) => c.type === 'url' || c.type === 'text');
  const coverColumnId = view.galleryCoverColumn ?? imageColumns[0]?.id;

  const processedRows = useMemo(() => {
    const filtered = applyFilters(db.rows, view.filters, db.columns);
    return applySorts(filtered, view.sorts, db.columns);
  }, [db.rows, db.columns, view]);

  const editingRow = editingRowId ? db.rows.find((r) => r.id === editingRowId) ?? null : null;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-fp-border bg-fp-bg-secondary">
        <span className="text-xs text-fp-text-muted">Cover:</span>
        <select
          value={coverColumnId ?? ''}
          onChange={(e) => updateView(dbId, viewId, { galleryCoverColumn: e.target.value || undefined })}
          className="text-xs bg-fp-bg border border-fp-border rounded px-2 py-1 text-fp-text focus:outline-none"
        >
          <option value="">None</option>
          {imageColumns.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <span className="ml-auto text-xs text-fp-text-muted">{processedRows.length} items</span>
        <button
          onClick={() => addRow(dbId)}
          className="px-2.5 py-1 text-xs bg-fp-accent/15 text-fp-accent hover:bg-fp-accent/25 rounded transition-colors"
        >
          + New
        </button>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {processedRows.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-fp-text-muted gap-2">
            <span className="text-2xl">🖼</span>
            <span className="text-sm">No items. Click + New to add one.</span>
          </div>
        ) : (
          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            {processedRows.map((row) => (
              <GalleryCard
                key={row.id}
                row={row}
                columns={db.columns}
                coverColumnId={coverColumnId}
                onEdit={setEditingRowId}
                onDelete={(id) => removeRow(dbId, id)}
              />
            ))}
          </div>
        )}
      </div>

      {editingRow && (
        <RowEditModal
          row={editingRow}
          columns={db.columns}
          dbId={dbId}
          onClose={() => setEditingRowId(null)}
        />
      )}
    </div>
  );
}
