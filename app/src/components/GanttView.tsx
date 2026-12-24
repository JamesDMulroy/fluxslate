/**
 * GanttView -- Horizontal Gantt chart for database rows.
 *
 * Renders rows as horizontal bars across a date timeline.
 * Requires two date columns: start date and end date.
 * Bars can be dragged to shift dates (mousedown on bar + mousemove).
 */

import { useRef, useMemo, useCallback } from "react";
import { useDatabaseStore } from "../store/databaseStore";
import { applyFilters, applySorts } from "../lib/databaseEngine";

// ── Constants ─────────────────────────────────────────────────────────
const ROW_HEIGHT = 36;
const HEADER_HEIGHT = 48;
const LEFT_LABEL_WIDTH = 180;
const DAY_WIDTH = 28; // pixels per day

// ── Helpers ───────────────────────────────────────────────────────────

function parseDate(val: unknown): Date | null {
  if (!val) return null;
  const d = new Date(val as string);
  return isNaN(d.getTime()) ? null : d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatMonth(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

// ── GanttView Component ───────────────────────────────────────────────

interface GanttViewProps {
  dbId: string;
  viewId: string;
}

export function GanttView({ dbId, viewId }: GanttViewProps) {
  const db = useDatabaseStore((s) => s.databases.find((d) => d.id === dbId));
  const { updateCell, updateView } = useDatabaseStore();
  const view = db?.views.find((v) => v.id === viewId);

  const dateCols = useMemo(
    () => (db?.columns ?? []).filter((c) => c.type === "date"),
    [db?.columns]
  );

  const startColId = view?.ganttStartColumn ?? dateCols[0]?.id ?? null;
  const endColId = view?.ganttEndColumn ?? dateCols[1]?.id ?? dateCols[0]?.id ?? null;

  const processedRows = useMemo(() => {
    if (!db || !view) return db?.rows ?? [];
    const filtered = applyFilters(db.rows, view.filters, db.columns);
    return applySorts(filtered, view.sorts, db.columns);
  }, [db, view]);

  // Compute visible date range from all rows
  const { minDate, totalDays } = useMemo(() => {
    const dates: Date[] = [];
    for (const row of processedRows) {
      const start = parseDate(startColId ? row.cells[startColId] : null);
      const end = parseDate(endColId ? row.cells[endColId] : null);
      if (start) dates.push(start);
      if (end) dates.push(end);
    }

    const now = new Date();
    if (dates.length === 0) {
      return { minDate: addDays(now, -7), totalDays: 60 };
    }

    const min = new Date(Math.min(...dates.map((d) => d.getTime())));
    const max = new Date(Math.max(...dates.map((d) => d.getTime())));
    const paddedMin = addDays(min, -3);
    const paddedMax = addDays(max, 3);
    const days = Math.max(30, Math.ceil((paddedMax.getTime() - paddedMin.getTime()) / 86_400_000));
    return { minDate: paddedMin, totalDays: days };
  }, [processedRows, startColId, endColId]);

  // Month header segments
  const monthSegments = useMemo(() => {
    const segs: { label: string; x: number; width: number }[] = [];
    let cur = new Date(minDate);
    cur.setDate(1);
    while (cur.getTime() < addDays(minDate, totalDays).getTime()) {
      const segStart = Math.max(0, Math.floor((cur.getTime() - minDate.getTime()) / 86_400_000));
      const nextMonth = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      const segEnd = Math.min(totalDays, Math.floor((nextMonth.getTime() - minDate.getTime()) / 86_400_000));
      segs.push({
        label: formatMonth(cur),
        x: segStart * DAY_WIDTH,
        width: (segEnd - segStart) * DAY_WIDTH,
      });
      cur = nextMonth;
    }
    return segs;
  }, [minDate, totalDays]);

  // Day header
  const dayHeaders = useMemo(() => {
    const headers: { label: string; x: number; isWeekend: boolean }[] = [];
    for (let i = 0; i < totalDays; i++) {
      const d = addDays(minDate, i);
      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      headers.push({ label: String(d.getDate()), x: i * DAY_WIDTH, isWeekend });
    }
    return headers;
  }, [minDate, totalDays]);

  // Today marker
  const todayX = useMemo(() => {
    const diff = Math.floor((new Date().getTime() - minDate.getTime()) / 86_400_000);
    return diff >= 0 && diff < totalDays ? diff * DAY_WIDTH + DAY_WIDTH / 2 : null;
  }, [minDate, totalDays]);

  const totalWidth = totalDays * DAY_WIDTH;

  // Drag state
  const dragRef = useRef<{ rowId: string; type: "move" | "resize-end"; startX: number; origStart: string; origEnd: string } | null>(null);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragRef.current || !startColId || !endColId) return;
      const dx = e.movementX;
      const daysDelta = dx / DAY_WIDTH;
      if (Math.abs(daysDelta) < 0.5) return;

      const row = processedRows.find((r) => r.id === dragRef.current!.rowId);
      if (!row) return;

      const startDate = parseDate(row.cells[startColId]);
      const endDate = parseDate(row.cells[endColId]);
      if (!startDate || !endDate) return;

      if (dragRef.current.type === "move") {
        const days = Math.round(daysDelta);
        if (days === 0) return;
        updateCell(dbId, row.id, startColId, addDays(startDate, days).toISOString().split("T")[0]);
        updateCell(dbId, row.id, endColId, addDays(endDate, days).toISOString().split("T")[0]);
      } else {
        const days = Math.round(daysDelta);
        if (days === 0) return;
        const newEnd = addDays(endDate, days);
        if (newEnd > startDate) {
          updateCell(dbId, row.id, endColId, newEnd.toISOString().split("T")[0]);
        }
      }
    },
    [processedRows, startColId, endColId, dbId, updateCell]
  );

  const handleMouseUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  const nameCol = db?.columns.find((c) => c.id === db.columns[0]?.id);

  if (!db || !view) return null;

  if (dateCols.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center flex-col gap-3 text-fp-text-muted p-8">
        <span className="text-2xl">📅</span>
        <div className="text-sm font-medium">No date columns</div>
        <div className="text-xs text-center max-w-xs">
          Gantt view requires at least one date column. Add a date column to your database to use Gantt view.
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 flex flex-col min-h-0 overflow-auto"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Column pickers */}
      <div className="flex items-center gap-4 px-3 py-1.5 border-b border-fp-border bg-fp-bg-secondary text-xs text-fp-text-muted flex-shrink-0">
        <span>Start:</span>
        <select
          value={startColId ?? ""}
          onChange={(e) => updateView(dbId, viewId, { ganttStartColumn: e.target.value })}
          className="bg-fp-bg border border-fp-border text-fp-text rounded px-1.5 py-0.5 text-xs"
        >
          {dateCols.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <span>End:</span>
        <select
          value={endColId ?? ""}
          onChange={(e) => updateView(dbId, viewId, { ganttEndColumn: e.target.value })}
          className="bg-fp-bg border border-fp-border text-fp-text rounded px-1.5 py-0.5 text-xs"
        >
          {dateCols.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* Gantt chart */}
      <div className="flex-1 overflow-auto">
        <div style={{ display: "flex", minWidth: LEFT_LABEL_WIDTH + totalWidth }}>
          {/* Left frozen label column */}
          <div style={{ width: LEFT_LABEL_WIDTH, flexShrink: 0, borderRight: "1px solid var(--fp-border, #2e2e2e)" }}>
            {/* Header */}
            <div
              style={{
                height: HEADER_HEIGHT,
                borderBottom: "1px solid var(--fp-border, #2e2e2e)",
                display: "flex", alignItems: "center",
                padding: "0 12px", fontWeight: 600, fontSize: 11,
                color: "var(--fp-text-muted, #888)",
                background: "var(--fp-bg-secondary, #1a1a1a)",
              }}
            >
              {nameCol?.name ?? "Name"}
            </div>
            {processedRows.map((row) => (
              <div
                key={row.id}
                style={{
                  height: ROW_HEIGHT,
                  borderBottom: "1px solid var(--fp-border, #2e2e2e)",
                  display: "flex", alignItems: "center",
                  padding: "0 12px", fontSize: 12,
                  color: "var(--fp-text, #e0e0e0)",
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}
                title={String(row.cells[db.columns[0]?.id] ?? "")}
              >
                {String(row.cells[db.columns[0]?.id] ?? "(unnamed)")}
              </div>
            ))}
          </div>

          {/* Timeline */}
          <div style={{ flex: 1, position: "relative", overflowX: "auto" }}>
            {/* Month header */}
            <div
              style={{
                height: 24,
                position: "relative",
                borderBottom: "1px solid var(--fp-border, #2e2e2e)",
                background: "var(--fp-bg-secondary, #1a1a1a)",
                width: totalWidth,
              }}
            >
              {monthSegments.map((seg, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute", left: seg.x, width: seg.width,
                    height: "100%", display: "flex", alignItems: "center",
                    paddingLeft: 6, fontSize: 10, fontWeight: 600,
                    color: "var(--fp-text-muted, #888)",
                    borderRight: "1px solid var(--fp-border, #2e2e2e)",
                    overflow: "hidden",
                  }}
                >
                  {seg.label}
                </div>
              ))}
            </div>

            {/* Day header */}
            <div
              style={{
                height: 24,
                position: "relative",
                borderBottom: "1px solid var(--fp-border, #2e2e2e)",
                background: "var(--fp-bg-secondary, #1a1a1a)",
                width: totalWidth,
              }}
            >
              {dayHeaders.map((dh, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute", left: dh.x, width: DAY_WIDTH,
                    height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 9,
                    color: dh.isWeekend ? "var(--fp-accent, #7c6ef2)" : "var(--fp-text-muted, #888)",
                    borderRight: "1px solid rgba(128,128,128,0.1)",
                  }}
                >
                  {dh.label}
                </div>
              ))}
            </div>

            {/* Today marker */}
            {todayX != null && (
              <div
                style={{
                  position: "absolute",
                  left: todayX,
                  top: HEADER_HEIGHT,
                  bottom: 0,
                  width: 2,
                  background: "var(--fp-accent, #7c6ef2)",
                  opacity: 0.7,
                  pointerEvents: "none",
                  zIndex: 5,
                }}
              />
            )}

            {/* Rows */}
            {processedRows.map((row) => {
              const startDate = startColId ? parseDate(row.cells[startColId]) : null;
              const endDate = endColId ? parseDate(row.cells[endColId]) : null;
              let barX: number | null = null;
              let barWidth: number | null = null;

              if (startDate && endDate) {
                const startDays = (startDate.getTime() - minDate.getTime()) / 86_400_000;
                const endDays = (endDate.getTime() - minDate.getTime()) / 86_400_000;
                barX = startDays * DAY_WIDTH;
                barWidth = Math.max(DAY_WIDTH, (endDays - startDays + 1) * DAY_WIDTH);
              } else if (startDate) {
                const startDays = (startDate.getTime() - minDate.getTime()) / 86_400_000;
                barX = startDays * DAY_WIDTH;
                barWidth = DAY_WIDTH;
              }

              return (
                <div
                  key={row.id}
                  style={{
                    height: ROW_HEIGHT,
                    width: totalWidth,
                    position: "relative",
                    borderBottom: "1px solid var(--fp-border, #2e2e2e)",
                    background: "var(--fp-bg, #0e0e0e)",
                  }}
                >
                  {/* Weekend column shading */}
                  {dayHeaders.filter((d) => d.isWeekend).map((dh, i) => (
                    <div
                      key={i}
                      style={{
                        position: "absolute", left: dh.x, width: DAY_WIDTH,
                        top: 0, bottom: 0,
                        background: "rgba(255,255,255,0.02)",
                        pointerEvents: "none",
                      }}
                    />
                  ))}

                  {barX != null && barWidth != null && (
                    <div
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          rowId: row.id,
                          type: "move",
                          startX: e.clientX,
                          origStart: String(row.cells[startColId!] ?? ""),
                          origEnd: String(row.cells[endColId!] ?? ""),
                        };
                      }}
                      style={{
                        position: "absolute",
                        left: barX,
                        top: 6,
                        width: barWidth,
                        height: ROW_HEIGHT - 12,
                        borderRadius: 4,
                        background: "var(--fp-accent, #7c6ef2)",
                        opacity: 0.85,
                        cursor: "grab",
                        display: "flex",
                        alignItems: "center",
                        paddingLeft: 6,
                        overflow: "hidden",
                        userSelect: "none",
                      }}
                    >
                      <span style={{ fontSize: 10, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flex: 1 }}>
                        {startDate ? formatDate(startDate) : ""}
                        {endDate && endDate.getTime() !== startDate?.getTime() ? ` – ${formatDate(endDate)}` : ""}
                      </span>
                      {/* Resize handle */}
                      <div
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            rowId: row.id,
                            type: "resize-end",
                            startX: e.clientX,
                            origStart: String(row.cells[startColId!] ?? ""),
                            origEnd: String(row.cells[endColId!] ?? ""),
                          };
                        }}
                        style={{
                          width: 8, flexShrink: 0, cursor: "ew-resize",
                          height: "100%", background: "rgba(0,0,0,0.2)",
                          borderRadius: "0 4px 4px 0",
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
