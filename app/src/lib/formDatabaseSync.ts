// src/lib/formDatabaseSync.ts
//
// Two-way binding between a "form" (rendered input fields) and a "row" in a
// dataview-style database, similar to form/detail views in document
// databases. Pure logic —
// the consumer wires it into a UI later.

export interface SyncBinding {
    /** Field name in the form. */
    formField: string;
    /** Field name in the database row. */
    dbField: string;
    /** Optional transform when copying row → form. */
    rowToForm?: (value: unknown) => unknown;
    /** Optional transform when copying form → row. */
    formToRow?: (value: unknown) => unknown;
    /** True if this field is required to submit. */
    required?: boolean;
}

export type FormState = Record<string, unknown>;
export type RowState = Record<string, unknown>;

/** Apply a row's field values into the form (read direction). */
export function applyRowToForm(row: RowState, bindings: SyncBinding[]): FormState {
    const form: FormState = {};
    for (const b of bindings) {
        const v = row[b.dbField];
        form[b.formField] = b.rowToForm ? b.rowToForm(v) : v;
    }
    return form;
}

/** Apply a form's submission into a row (write direction). Mutates a copy. */
export function applySubmissionToRow(row: RowState, form: FormState, bindings: SyncBinding[]): RowState {
    const out: RowState = { ...row };
    for (const b of bindings) {
        if (!(b.formField in form)) continue;
        const v = form[b.formField];
        out[b.dbField] = b.formToRow ? b.formToRow(v) : v;
    }
    return out;
}

export interface FieldDiff {
    formField: string;
    dbField: string;
    formValue: unknown;
    rowValue: unknown;
}

/** Show divergence between a form and the underlying row. */
export function diffFields(form: FormState, row: RowState, bindings: SyncBinding[]): FieldDiff[] {
    const out: FieldDiff[] = [];
    for (const b of bindings) {
        const f = form[b.formField];
        const r = b.rowToForm ? b.rowToForm(row[b.dbField]) : row[b.dbField];
        if (f !== r) {
            out.push({
                formField: b.formField,
                dbField: b.dbField,
                formValue: f,
                rowValue: r,
            });
        }
    }
    return out;
}

export interface BindingValidationIssue {
    binding: SyncBinding;
    issue: string;
}

/** Sanity-check a list of bindings — duplicate form/db fields, missing names. */
export function validateBinding(bindings: SyncBinding[]): BindingValidationIssue[] {
    const issues: BindingValidationIssue[] = [];
    const formSeen = new Set<string>();
    const dbSeen = new Set<string>();
    for (const b of bindings) {
        if (!b.formField) issues.push({ binding: b, issue: "missing formField" });
        if (!b.dbField) issues.push({ binding: b, issue: "missing dbField" });
        if (b.formField && formSeen.has(b.formField)) {
            issues.push({ binding: b, issue: `duplicate formField '${b.formField}'` });
        } else if (b.formField) {
            formSeen.add(b.formField);
        }
        if (b.dbField && dbSeen.has(b.dbField)) {
            issues.push({ binding: b, issue: `duplicate dbField '${b.dbField}'` });
        } else if (b.dbField) {
            dbSeen.add(b.dbField);
        }
    }
    return issues;
}

/** Check that all `required` bindings have a non-empty value in the form. */
export function findMissingRequired(form: FormState, bindings: SyncBinding[]): string[] {
    const missing: string[] = [];
    for (const b of bindings) {
        if (!b.required) continue;
        const v = form[b.formField];
        if (v === undefined || v === null || v === "") missing.push(b.formField);
    }
    return missing;
}
