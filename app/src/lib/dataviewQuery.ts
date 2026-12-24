// src/lib/dataviewQuery.ts
//
// Design tool query DSL for notes/pages. Inspired by a style similar to Datalog 
// queries and Dataview-style queries — but pure logic, no UI bindings.

export interface PageRecord {
    /** Stable id (page id / file id). */
    id: string;
    /** Document title. */
    title: string;
    /** Tag set (e.g. ["#project", "#active"]). */
    tags: string[];
    /** Free-form fields keyed by name. Values can be string, number, boolean, null. */
    fields: Record<string, string | number | boolean | null>;
    /** Last modification timestamp ISO 8601. */
    modified?: string;
}

export type Comparator = "eq" | "neq" | "contains" | "gt" | "gte" | "lt" | "lte";

export interface WhereClause {
    field: string;
    op: Comparator;
    value: string | number | boolean | null;
}

export interface SortClause {
    field: string;
    direction: "asc" | "desc";
}

export interface DataviewQuery {
    /** Restrict to pages tagged with any of these (empty = no tag filter). */
    fromTags?: string[];
    /** AND-combined where clauses. */
    where?: WhereClause[];
    /** Sort by these fields in order. */
    sort?: SortClause[];
    /** Max rows. */
    limit?: number;
    /** Field projection — empty = whole record. */
    select?: string[];
}

export type QueryRow = Record<string, unknown>;

export function getFieldValue(page: PageRecord, field: string): string | number | boolean | null | undefined {
    if (field === "id") return page.id;
    if (field === "title") return page.title;
    if (field === "modified") return page.modified ?? null;
    if (field === "tags") return page.tags.join(",");
    return page.fields[field];
}

export function evaluateWhere(page: PageRecord, clause: WhereClause): boolean {
    const v = getFieldValue(page, clause.field);
    const w = clause.value;
    switch (clause.op) {
        case "eq":
            return v === w;
        case "neq":
            return v !== w;
        case "contains":
            if (typeof v === "string" && typeof w === "string") return v.toLowerCase().includes(w.toLowerCase());
            return false;
        case "gt":
            return typeof v === "number" && typeof w === "number" && v > w;
        case "gte":
            return typeof v === "number" && typeof w === "number" && v >= w;
        case "lt":
            return typeof v === "number" && typeof w === "number" && v < w;
        case "lte":
            return typeof v === "number" && typeof w === "number" && v <= w;
        default:
            return false;
    }
}

export function applySort(rows: PageRecord[], sort: SortClause[] | undefined): PageRecord[] {
    if (!sort || sort.length === 0) return rows;
    const sorted = [...rows];
    sorted.sort((a, b) => {
        for (const c of sort) {
            const av = getFieldValue(a, c.field);
            const bv = getFieldValue(b, c.field);
            if (av === bv) continue;
            if (av == null) return c.direction === "asc" ? -1 : 1;
            if (bv == null) return c.direction === "asc" ? 1 : -1;
            const cmp = av < bv ? -1 : 1;
            return c.direction === "asc" ? cmp : -cmp;
        }
        return 0;
    });
    return sorted;
}

export function runQuery(pages: PageRecord[], q: DataviewQuery): QueryRow[] {
    let filtered = pages;
    if (q.fromTags && q.fromTags.length > 0) {
        const want = new Set(q.fromTags.map((t) => t.toLowerCase()));
        filtered = filtered.filter((p) => p.tags.some((tag) => want.has(tag.toLowerCase())));
    }
    if (q.where && q.where.length > 0) {
        filtered = filtered.filter((p) => q.where!.every((c) => evaluateWhere(p, c)));
    }
    filtered = applySort(filtered, q.sort);
    if (typeof q.limit === "number") filtered = filtered.slice(0, q.limit);

    if (!q.select || q.select.length === 0) {
        // Return whole records (cast to QueryRow)
        return filtered.map((p) => ({ ...p })) as unknown as QueryRow[];
    }
    return filtered.map((p) => {
        const out: QueryRow = {};
        for (const f of q.select!) {
            out[f] = getFieldValue(p, f) ?? null;
        }
        return out;
    });
}
