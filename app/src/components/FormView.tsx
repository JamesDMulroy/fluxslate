/**
 * FormView -- Auto-generated fillable form for a Database.
 *
 * Generates one input field per visible column based on column type.
 * Submitting creates a new row in the database.
 */

import { useState, useCallback } from "react";
import { useDatabaseStore } from "../store/databaseStore";
import type { DatabaseColumn } from "../types/database";

interface FormViewProps {
  dbId: string;
  viewId: string;
}

type FormValues = Record<string, unknown>;

function defaultValue(col: DatabaseColumn): unknown {
  switch (col.type) {
    case "checkbox": return false;
    case "number": return "";
    case "multi-select": return [];
    default: return "";
  }
}

function initFormValues(columns: DatabaseColumn[]): FormValues {
  const vals: FormValues = {};
  for (const col of columns.filter((c) => c.visible)) {
    vals[col.id] = defaultValue(col);
  }
  return vals;
}

export function FormView({ dbId }: FormViewProps) {
  const db = useDatabaseStore((s) => s.databases.find((d) => d.id === dbId));
  const { addRow } = useDatabaseStore();

  const visibleCols = (db?.columns ?? []).filter((c) => c.visible);
  const [values, setValues] = useState<FormValues>(() => initFormValues(visibleCols));
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setValue = useCallback((colId: string, val: unknown) => {
    setValues((v) => ({ ...v, [colId]: val }));
    setErrors((e) => { const { [colId]: _, ...rest } = e; return rest; });
  }, []);

  const handleSubmit = useCallback(() => {
    if (!db) return;
    const newErrors: Record<string, string> = {};
    // Basic required validation for the first (name) column
    const nameCol = visibleCols[0];
    if (nameCol && !values[nameCol.id]) {
      newErrors[nameCol.id] = "This field is required.";
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    addRow(dbId, values as Record<string, unknown>);
    setValues(initFormValues(visibleCols));
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  }, [db, values, visibleCols, addRow, dbId]);

  if (!db) return null;

  return (
    <div className="flex-1 overflow-y-auto flex justify-center p-8 bg-fp-bg">
      <div className="w-full max-w-lg">
        {/* Form header */}
        <div className="mb-6">
          <h2 className="text-lg font-semibold text-fp-text">{db.name}</h2>
          <p className="text-xs text-fp-text-muted mt-1">Fill in the fields below to add a new record.</p>
        </div>

        {/* Success banner */}
        {submitted && (
          <div className="mb-4 px-4 py-3 rounded-lg bg-green-500/15 border border-green-500/30 text-green-400 text-sm font-medium">
            Record created successfully!
          </div>
        )}

        {/* Fields */}
        <div className="space-y-4">
          {visibleCols.map((col) => (
            <FormField
              key={col.id}
              column={col}
              value={values[col.id]}
              onChange={(v) => setValue(col.id, v)}
              error={errors[col.id]}
            />
          ))}
        </div>

        {/* Submit */}
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={handleSubmit}
            className="px-5 py-2 text-sm rounded-lg bg-fp-accent text-white hover:opacity-90 font-medium transition-opacity"
          >
            Submit
          </button>
          <button
            onClick={() => setValues(initFormValues(visibleCols))}
            className="px-4 py-2 text-sm rounded-lg border border-fp-border text-fp-text-secondary hover:bg-fp-bg-secondary transition-colors"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

function FormField({
  column,
  value,
  onChange,
  error,
}: {
  column: DatabaseColumn;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
}) {
  const baseInputCls = "w-full px-3 py-2 text-sm rounded-lg border border-fp-border bg-fp-bg text-fp-text placeholder:text-fp-text-muted focus:outline-none focus:ring-2 focus:ring-fp-accent/40 transition-shadow";

  return (
    <div>
      <label className="block text-xs font-medium text-fp-text mb-1.5">
        {column.name}
        {column.id === column.id && <span className="ml-1 text-[10px] text-fp-text-muted font-normal">({column.type})</span>}
      </label>

      {column.type === "text" || column.type === "url" || column.type === "email" ? (
        <input
          type={column.type === "email" ? "email" : column.type === "url" ? "url" : "text"}
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={baseInputCls}
          placeholder={`Enter ${column.name.toLowerCase()}...`}
        />
      ) : column.type === "number" ? (
        <input
          type="number"
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          className={baseInputCls}
          placeholder="0"
        />
      ) : column.type === "date" ? (
        <input
          type="date"
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={baseInputCls}
        />
      ) : column.type === "checkbox" ? (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            className="w-4 h-4 accent-fp-accent cursor-pointer"
          />
          <span className="text-xs text-fp-text-secondary">{column.name}</span>
        </div>
      ) : column.type === "select" ? (
        <select
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={baseInputCls}
        >
          <option value="">-- Select --</option>
          {(column.options ?? []).map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      ) : column.type === "multi-select" ? (
        <div className="space-y-1.5">
          {(column.options ?? []).map((opt) => {
            const selected = Array.isArray(value) && (value as string[]).includes(opt);
            return (
              <label key={opt} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={(e) => {
                    const current = Array.isArray(value) ? (value as string[]) : [];
                    if (e.target.checked) {
                      onChange([...current, opt]);
                    } else {
                      onChange(current.filter((v) => v !== opt));
                    }
                  }}
                  className="w-4 h-4 accent-fp-accent"
                />
                <span className="text-sm text-fp-text-secondary">{opt}</span>
              </label>
            );
          })}
          {(column.options ?? []).length === 0 && (
            <p className="text-xs text-fp-text-muted">No options defined for this column.</p>
          )}
        </div>
      ) : (
        <input
          type="text"
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className={baseInputCls}
          placeholder={`Enter ${column.name.toLowerCase()}...`}
        />
      )}

      {error && (
        <p className="mt-1 text-[11px] text-red-400">{error}</p>
      )}
    </div>
  );
}
