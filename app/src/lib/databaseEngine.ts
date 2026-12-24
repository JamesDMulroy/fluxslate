import type { Database, DatabaseRow, DatabaseFilter, DatabaseSort, DatabaseColumn, RollupConfig } from '../types/database';

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getCellValue(row: DatabaseRow, columnId: string): unknown {
  return row.cells[columnId] ?? null;
}

function coerceString(value: unknown): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

function coerceNumber(value: unknown): number {
  if (value == null) return 0;
  const n = Number(value);
  return isNaN(n) ? 0 : n;
}

function matchesFilter(row: DatabaseRow, filter: DatabaseFilter, columns: DatabaseColumn[]): boolean {
  const col = columns.find(c => c.id === filter.columnId);
  if (!col) return true;

  const raw = getCellValue(row, filter.columnId);
  const str = coerceString(raw);

  switch (filter.operator) {
    case 'equals':
      return str === filter.value;
    case 'not_equals':
      return str !== filter.value;
    case 'contains':
      return str.toLowerCase().includes(filter.value.toLowerCase());
    case 'not_contains':
      return !str.toLowerCase().includes(filter.value.toLowerCase());
    case 'is_empty':
      return raw == null || str === '' || (Array.isArray(raw) && raw.length === 0);
    case 'is_not_empty':
      return raw != null && str !== '' && !(Array.isArray(raw) && raw.length === 0);
    case 'gt': {
      if (col.type === 'number') return coerceNumber(raw) > coerceNumber(filter.value);
      if (col.type === 'date') return str > filter.value;
      return str > filter.value;
    }
    case 'lt': {
      if (col.type === 'number') return coerceNumber(raw) < coerceNumber(filter.value);
      if (col.type === 'date') return str < filter.value;
      return str < filter.value;
    }
    default:
      return true;
  }
}

export function applyFilters(rows: DatabaseRow[], filters: DatabaseFilter[], columns: DatabaseColumn[]): DatabaseRow[] {
  if (filters.length === 0) return rows;
  return rows.filter(row => filters.every(f => matchesFilter(row, f, columns)));
}

export function applySorts(rows: DatabaseRow[], sorts: DatabaseSort[], columns: DatabaseColumn[]): DatabaseRow[] {
  if (sorts.length === 0) return rows;
  return [...rows].sort((a, b) => {
    for (const sort of sorts) {
      const col = columns.find(c => c.id === sort.columnId);
      if (!col) continue;

      const aRaw = getCellValue(a, sort.columnId);
      const bRaw = getCellValue(b, sort.columnId);

      let cmp = 0;
      if (col.type === 'number') {
        cmp = coerceNumber(aRaw) - coerceNumber(bRaw);
      } else if (col.type === 'checkbox') {
        cmp = (aRaw ? 1 : 0) - (bRaw ? 1 : 0);
      } else {
        cmp = coerceString(aRaw).localeCompare(coerceString(bRaw));
      }

      if (cmp !== 0) return sort.direction === 'asc' ? cmp : -cmp;
    }
    return 0;
  });
}

export function groupByColumn(rows: DatabaseRow[], columnId: string, columns: DatabaseColumn[]): Map<string, DatabaseRow[]> {
  const col = columns.find(c => c.id === columnId);
  const groups = new Map<string, DatabaseRow[]>();

  if (!col) {
    groups.set('All', rows);
    return groups;
  }

  for (const row of rows) {
    const raw = getCellValue(row, columnId);
    let keys: string[];

    if (col.type === 'multi-select' && Array.isArray(raw)) {
      keys = raw.length > 0 ? raw.map(String) : ['(empty)'];
    } else {
      const str = coerceString(raw);
      keys = [str || '(empty)'];
    }

    for (const key of keys) {
      const existing = groups.get(key);
      if (existing) {
        existing.push(row);
      } else {
        groups.set(key, [row]);
      }
    }
  }

  // Sort groups by the column's options order if it's a select type
  if ((col.type === 'select' || col.type === 'multi-select') && col.options) {
    const sorted = new Map<string, DatabaseRow[]>();
    for (const opt of col.options) {
      const g = groups.get(opt);
      if (g) sorted.set(opt, g);
    }
    // Add any remaining groups not in options
    for (const [key, val] of groups) {
      if (!sorted.has(key)) sorted.set(key, val);
    }
    return sorted;
  }

  return groups;
}

// ── Relation Helpers ───────────────────────────────────────────

/** Get display text for a relation cell (array of row IDs) */
export function getRelationDisplayValues(
  rowIds: string[],
  targetDb: Database | undefined,
): { id: string; title: string }[] {
  if (!targetDb || rowIds.length === 0) return [];
  // Use the first column as the "title" column
  const titleCol = targetDb.columns[0];
  if (!titleCol) return rowIds.map(id => ({ id, title: id.slice(0, 6) }));

  return rowIds.map(id => {
    const row = targetDb.rows.find(r => r.id === id);
    const val = row ? getCellValue(row, titleCol.id) : null;
    return { id, title: coerceString(val) || id.slice(0, 6) };
  });
}

// ── Rollup Computation ─────────────────────────────────────────

/** Compute a rollup value by traversing a relation and aggregating a target column */
export function computeRollup(
  config: RollupConfig,
  currentRow: DatabaseRow,
  currentDb: Database,
  allDatabases: Database[],
): unknown {
  // Find the relation column
  const relCol = currentDb.columns.find(c => c.id === config.relationColumnId);
  if (!relCol || relCol.type !== 'relation' || !relCol.relationConfig) return null;

  // Get linked row IDs
  const linkedIds = currentRow.cells[relCol.id];
  if (!Array.isArray(linkedIds) || linkedIds.length === 0) {
    return config.operation === 'count' ? 0 : null;
  }

  // Find the target database
  const targetDb = allDatabases.find(db => db.id === relCol.relationConfig!.targetDatabaseId);
  if (!targetDb) return null;

  // Gather values from target rows
  const values: unknown[] = [];
  for (const rowId of linkedIds) {
    const targetRow = targetDb.rows.find(r => r.id === rowId);
    if (targetRow) {
      values.push(getCellValue(targetRow, config.targetColumnId));
    }
  }

  return aggregateValues(values, config.operation);
}

function aggregateValues(values: unknown[], operation: RollupConfig['operation']): unknown {
  switch (operation) {
    case 'count':
      return values.length;
    case 'count_values':
      return values.filter(v => v != null && v !== '').length;
    case 'sum': {
      let total = 0;
      for (const v of values) total += coerceNumber(v);
      return total;
    }
    case 'avg': {
      if (values.length === 0) return null;
      let total = 0;
      for (const v of values) total += coerceNumber(v);
      return total / values.length;
    }
    case 'min': {
      const nums = values.map(coerceNumber).filter(n => !isNaN(n));
      return nums.length > 0 ? Math.min(...nums) : null;
    }
    case 'max': {
      const nums = values.map(coerceNumber).filter(n => !isNaN(n));
      return nums.length > 0 ? Math.max(...nums) : null;
    }
    case 'percent_empty': {
      if (values.length === 0) return 0;
      const empty = values.filter(v => v == null || v === '').length;
      return Math.round((empty / values.length) * 100);
    }
    case 'percent_filled': {
      if (values.length === 0) return 0;
      const filled = values.filter(v => v != null && v !== '').length;
      return Math.round((filled / values.length) * 100);
    }
    case 'show_original':
      return values.map(v => coerceString(v)).join(', ');
    default:
      return null;
  }
}

// ── Formula Evaluation ─────────────────────────────────────────

/** Evaluate a simple formula that references column values via prop("ColumnName") */
export function evaluateFormula(
  expression: string,
  row: DatabaseRow,
  columns: DatabaseColumn[],
): unknown {
  // Replace prop("ColumnName") with actual values
  const resolved = expression.replace(/prop\("([^"]+)"\)/g, (_match, colName: string) => {
    const col = columns.find(c => c.name === colName);
    if (!col) return '0';
    const val = getCellValue(row, col.id);
    if (typeof val === 'number') return String(val);
    if (typeof val === 'boolean') return val ? '1' : '0';
    if (typeof val === 'string') return JSON.stringify(val);
    return '0';
  });

  try {
    // Safe evaluation — only allow numbers and basic math
    if (!/^[\d\s+\-*/().<>=!&|,"']+$/.test(resolved)) return resolved;
    // eslint-disable-next-line no-eval
    const result = Function(`"use strict"; return (${resolved})`)();
    if (typeof result === 'number' && isFinite(result)) return result;
    if (typeof result === 'boolean') return result;
    return String(result);
  } catch {
    return '#ERROR!';
  }
}

// ── Conditional Coloring ──

import type { ConditionalColorRule } from '../types/database';

/** Evaluate color rules for a given cell, returning the first matching rule's colors. */
export function evaluateColorRules(
  row: DatabaseRow,
  columnId: string,
  rules: ConditionalColorRule[],
  columns: DatabaseColumn[],
): { bgColor?: string; textColor?: string } | null {
  for (const rule of rules) {
    if (rule.targetColumnId !== columnId) continue;
    const col = columns.find(c => c.id === rule.columnId);
    if (!col) continue;

    const raw = getCellValue(row, rule.columnId);
    const str = coerceString(raw);

    let match = false;
    if (rule.expression?.trim()) {
      const result = evaluateFormula(rule.expression, row, columns);
      match = result === true || result === 1 || String(result).toLowerCase() === 'true';
    } else {
      switch (rule.operator) {
        case 'equals': match = str === rule.value; break;
        case 'not_equals': match = str !== rule.value; break;
        case 'contains': match = str.toLowerCase().includes(rule.value.toLowerCase()); break;
        case 'is_empty': match = raw == null || str === ''; break;
        case 'is_not_empty': match = raw != null && str !== ''; break;
        case 'gt':
          if (col.type === 'number') match = coerceNumber(raw) > coerceNumber(rule.value);
          else match = str > rule.value;
          break;
        case 'lt':
          if (col.type === 'number') match = coerceNumber(raw) < coerceNumber(rule.value);
          else match = str < rule.value;
          break;
      }
    }

    if (match) {
      return { bgColor: rule.bgColor, textColor: rule.textColor };
    }
  }
  return null;
}
