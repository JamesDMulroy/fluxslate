import { useState, useMemo } from 'react';
import { useDatabaseStore } from '../store/databaseStore';
import { applyFilters, applySorts, groupByColumn } from '../lib/databaseEngine';
import type { DatabaseRow } from '../types/database';

export function BoardView({ dbId, viewId }: { dbId: string; viewId: string }) {
  const db = useDatabaseStore(s => s.databases.find(d => d.id === dbId));
  const { updateCell, addRow, updateView } = useDatabaseStore();

  if (!db) return null;

  const view = db.views.find(v => v.id === viewId);
  if (!view) return null;

  // Find select columns that can be used for grouping
  const selectColumns = useMemo(
    () => db.columns.filter(c => c.type === 'select' || c.type === 'multi-select'),
    [db.columns]
  );

  const groupByCol = view.groupBy ?? selectColumns[0]?.id;

  // Apply filters/sorts then group
  const processedRows = useMemo(() => {
    const filtered = applyFilters(db.rows, view.filters, db.columns);
    return applySorts(filtered, view.sorts, db.columns);
  }, [db.rows, db.columns, view]);

  const groups = useMemo(() => {
    if (!groupByCol) {
      const map = new Map<string, DatabaseRow[]>();
      map.set('All', processedRows);
      return map;
    }
    return groupByColumn(processedRows, groupByCol, db.columns);
  }, [processedRows, groupByCol, db.columns]);

  // First two text columns for card preview
  const previewColumns = useMemo(
    () => db.columns.filter(c => c.visible && c.type === 'text').slice(0, 3),
    [db.columns]
  );

  const [movingCard, setMovingCard] = useState<{ rowId: string; fromGroup: string } | null>(null);

  const handleMoveCard = (rowId: string, toGroup: string) => {
    if (!groupByCol) return;
    updateCell(dbId, rowId, groupByCol, toGroup === '(empty)' ? null : toGroup);
    setMovingCard(null);
  };

  const handleAddToGroup = (groupKey: string) => {
    const cells: Record<string, unknown> = {};
    if (groupByCol && groupKey !== '(empty)') {
      cells[groupByCol] = groupKey;
    }
    addRow(dbId, cells);
  };

  // Colors for board columns
  const boardColors = [
    'border-indigo-500/30',
    'border-emerald-500/30',
    'border-amber-500/30',
    'border-rose-500/30',
    'border-sky-500/30',
    'border-violet-500/30',
    'border-teal-500/30',
    'border-orange-500/30',
  ];

  const tagColors = [
    'bg-indigo-500/20 text-indigo-300',
    'bg-emerald-500/20 text-emerald-300',
    'bg-amber-500/20 text-amber-300',
    'bg-rose-500/20 text-rose-300',
    'bg-sky-500/20 text-sky-300',
    'bg-violet-500/20 text-violet-300',
    'bg-teal-500/20 text-teal-300',
    'bg-orange-500/20 text-orange-300',
  ];

  const groupKeys = Array.from(groups.keys());

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Group-by selector */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-fp-border">
        <span className="text-[11px] text-fp-text-muted">Group by:</span>
        {selectColumns.length > 0 ? (
          <select
            value={groupByCol ?? ''}
            onChange={(e) => updateView(dbId, viewId, { groupBy: e.target.value || undefined })}
            className="px-2 py-0.5 text-[11px] bg-fp-surface text-fp-text border border-fp-border rounded focus:outline-none"
          >
            {selectColumns.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        ) : (
          <span className="text-[11px] text-fp-text-muted italic">Add a Select column to enable grouping</span>
        )}
      </div>

      {/* Board lanes */}
      <div className="flex-1 flex gap-3 p-3 overflow-x-auto min-h-0">
        {groupKeys.map((groupKey, gi) => {
          const rows = groups.get(groupKey) ?? [];
          return (
            <div
              key={groupKey}
              className={`flex flex-col min-w-[240px] max-w-[300px] bg-fp-bg-secondary rounded-lg border-t-2 ${boardColors[gi % boardColors.length]}`}
            >
              {/* Lane header */}
              <div className="flex items-center justify-between px-3 py-2 border-b border-fp-border">
                <div className="flex items-center gap-2">
                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${tagColors[gi % tagColors.length]}`}>
                    {groupKey}
                  </span>
                  <span className="text-[10px] text-fp-text-muted">{rows.length}</span>
                </div>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {rows.map(row => (
                  <BoardCard
                    key={row.id}
                    row={row}
                    previewColumns={previewColumns}
                    isMoving={movingCard?.rowId === row.id}
                    onStartMove={() => setMovingCard({ rowId: row.id, fromGroup: groupKey })}
                    onCancelMove={() => setMovingCard(null)}
                  />
                ))}
              </div>

              {/* Move target indicator */}
              {movingCard && movingCard.fromGroup !== groupKey && (
                <button
                  onClick={() => handleMoveCard(movingCard.rowId, groupKey)}
                  className="mx-2 mb-2 px-2 py-1.5 text-xs text-fp-accent border border-dashed border-fp-accent/40 rounded hover:bg-fp-accent/10 transition-colors text-center"
                >
                  Move here
                </button>
              )}

              {/* Add card */}
              <button
                onClick={() => handleAddToGroup(groupKey)}
                className="mx-2 mb-2 px-2 py-1.5 text-xs text-fp-text-muted hover:text-fp-accent hover:bg-fp-surface rounded transition-colors text-center"
              >
                + Add Card
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Board Card ───────────────────────────────────────────────────
function BoardCard({
  row,
  previewColumns,
  isMoving,
  onStartMove,
  onCancelMove,
}: {
  row: DatabaseRow;
  previewColumns: { id: string; name: string }[];
  isMoving: boolean;
  onStartMove: () => void;
  onCancelMove: () => void;
}) {
  return (
    <div
      className={`bg-fp-bg rounded-lg border border-fp-border p-2.5 cursor-default transition-all ${
        isMoving ? 'ring-2 ring-fp-accent shadow-lg' : 'hover:border-fp-text-muted/30'
      }`}
    >
      {previewColumns.map((col, i) => {
        const val = row.cells[col.id];
        if (val == null || String(val) === '') return null;
        return (
          <div key={col.id} className={i === 0 ? 'text-xs font-medium text-fp-text mb-1' : 'text-[11px] text-fp-text-secondary'}>
            {String(val)}
          </div>
        );
      })}
      {previewColumns.every(col => row.cells[col.id] == null || String(row.cells[col.id]) === '') && (
        <div className="text-[11px] text-fp-text-muted italic">Empty card</div>
      )}
      <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-fp-border/50">
        <span className="text-[9px] text-fp-text-muted">
          {new Date(row.updatedAt).toLocaleDateString()}
        </span>
        {isMoving ? (
          <button
            onClick={onCancelMove}
            className="text-[10px] text-fp-text-muted hover:text-fp-text transition-colors"
          >
            Cancel
          </button>
        ) : (
          <button
            onClick={onStartMove}
            className="text-[10px] text-fp-text-muted hover:text-fp-accent transition-colors"
            title="Move to another column"
          >
            Move
          </button>
        )}
      </div>
    </div>
  );
}
