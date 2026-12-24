import { useState, useMemo } from 'react';
import { useDatabaseStore } from '../store/databaseStore';
import { applyFilters, applySorts } from '../lib/databaseEngine';
import type { DatabaseRow } from '../types/database';

interface Props {
  dbId: string;
  viewId: string;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView({ dbId, viewId }: Props) {
  const db = useDatabaseStore((s) => s.databases.find((d) => d.id === dbId));
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth());

  const view = db?.views.find((v) => v.id === viewId);

  // Find first date column for calendar placement
  const dateCol = useMemo(() => {
    if (!db) return null;
    return db.columns.find((c) => c.type === 'date') ?? null;
  }, [db]);

  // Filter + sort rows
  const filteredRows = useMemo(() => {
    if (!db || !view) return [];
    let rows = db.rows;
    if (view.filters.length) rows = applyFilters(rows, view.filters, db.columns);
    if (view.sorts.length) rows = applySorts(rows, view.sorts, db.columns);
    return rows;
  }, [db, view]);

  // Group rows by date
  const grouped = useMemo(() => {
    const map = new Map<string, DatabaseRow[]>();
    if (!dateCol) return map;
    for (const row of filteredRows) {
      const val = row.cells[dateCol.id];
      if (typeof val !== 'string' || !val) continue;
      // Normalize to YYYY-MM-DD
      const dateKey = val.slice(0, 10);
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(row);
    }
    return map;
  }, [filteredRows, dateCol]);

  if (!db) return null;

  if (!dateCol) {
    return (
      <div className="flex-1 flex items-center justify-center text-fp-text-muted text-sm">
        Add a Date column to use Calendar view
      </div>
    );
  }

  // Calendar grid
  const firstDay = new Date(year, month, 1);
  const startDow = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = firstDay.toLocaleString('default', { month: 'long' });

  // Build cells: pad before + days + pad after
  const cells: (number | null)[] = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  // Title column for row display
  const titleCol = db.columns.find((c) => c.type === 'text') ?? db.columns[0];

  const prev = () => {
    if (month === 0) { setMonth(11); setYear(year - 1); }
    else setMonth(month - 1);
  };
  const next = () => {
    if (month === 11) { setMonth(0); setYear(year + 1); }
    else setMonth(month + 1);
  };
  const today = () => {
    const now = new Date();
    setYear(now.getFullYear());
    setMonth(now.getMonth());
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-2 border-b border-fp-border shrink-0">
        <button onClick={prev} className="px-2 py-1 text-xs rounded hover:bg-fp-surface transition-colors">&lt;</button>
        <button onClick={today} className="px-2 py-1 text-xs rounded hover:bg-fp-surface transition-colors">Today</button>
        <button onClick={next} className="px-2 py-1 text-xs rounded hover:bg-fp-surface transition-colors">&gt;</button>
        <span className="text-sm font-semibold ml-2">{monthName} {year}</span>
        <span className="text-[10px] text-fp-text-muted ml-auto">Date column: {dateCol.name}</span>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 border-b border-fp-border shrink-0">
        {DAYS.map((d) => (
          <div key={d} className="text-center text-[10px] font-medium text-fp-text-muted py-1 border-r border-fp-border last:border-r-0">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="flex-1 grid grid-cols-7 auto-rows-fr overflow-y-auto">
        {cells.map((day, i) => {
          if (day === null) {
            return <div key={`empty-${i}`} className="border-r border-b border-fp-border/50 bg-fp-surface/30" />;
          }
          const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const events = grouped.get(dateKey) ?? [];
          const isToday = dateKey === todayStr;

          return (
            <div
              key={dateKey}
              className={`border-r border-b border-fp-border/50 p-1 overflow-hidden ${
                isToday ? 'bg-fp-accent/5' : ''
              }`}
            >
              <div className={`text-[10px] mb-0.5 ${
                isToday ? 'text-fp-accent font-bold' : 'text-fp-text-muted'
              }`}>
                {day}
              </div>
              {events.slice(0, 3).map((row) => {
                const label = titleCol ? String(row.cells[titleCol.id] ?? '') : row.id.slice(0, 6);
                return (
                  <div
                    key={row.id}
                    className="text-[9px] truncate px-1 py-0.5 mb-0.5 rounded bg-fp-accent/15 text-fp-accent"
                    title={label}
                  >
                    {label || 'Untitled'}
                  </div>
                );
              })}
              {events.length > 3 && (
                <div className="text-[8px] text-fp-text-muted px-1">+{events.length - 3} more</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
