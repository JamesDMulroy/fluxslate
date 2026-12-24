// app/src/lib/documentTemplates.ts
//
// Template-driven records — define a document template (notes-app style)
// with a typed schema and a body skeleton, then instantiate to create
// a new document with required fields prefilled. Storage is in the
// workspace store; this module owns the data model + helpers.

export type TemplateFieldType = "text" | "number" | "date" | "checkbox" | "select" | "url";

export interface TemplateField {
    /** Stable id (used as the property key on the instantiated record). */
    id: string;
    /** Human label shown in the new-record form. */
    label: string;
    type: TemplateFieldType;
    /** For select fields. */
    options?: string[];
    /** Default value when instantiated. */
    defaultValue?: string | number | boolean;
    required?: boolean;
}

export interface DocumentTemplate {
    id: string;
    name: string;
    /** Optional category for the template-picker UI. */
    category?: string;
    /** Markdown / HTML / JSON skeleton for the new doc body. */
    bodySkeleton: string;
    /** Property fields whose initial values come from the new-record form. */
    fields: TemplateField[];
    /** Optional icon emoji for the picker. */
    icon?: string;
}

export interface DocumentInstance {
    id: string;
    templateId: string;
    title: string;
    body: string;
    properties: Record<string, string | number | boolean>;
    createdAt: string;
}

export const BUILTIN_TEMPLATES: DocumentTemplate[] = [
    {
        id: "meeting-notes",
        name: "Meeting Notes",
        category: "Work",
        icon: "📝",
        bodySkeleton: "# {{title}}\n\n## Attendees\n- \n\n## Agenda\n1. \n\n## Notes\n\n## Action Items\n- [ ] ",
        fields: [
            { id: "date",     label: "Date",     type: "date",   required: true },
            { id: "project",  label: "Project",  type: "text" },
        ],
    },
    {
        id: "project-brief",
        name: "Project Brief",
        category: "Work",
        icon: "🎯",
        bodySkeleton: "# {{title}}\n\n## Goal\n\n## Success Criteria\n\n## Timeline\n\n## Owners\n",
        fields: [
            { id: "deadline",  label: "Deadline", type: "date" },
            { id: "priority",  label: "Priority", type: "select", options: ["P0", "P1", "P2", "P3"], defaultValue: "P2" },
            { id: "budget",    label: "Budget",   type: "number" },
        ],
    },
    {
        id: "weekly-review",
        name: "Weekly Review",
        category: "Personal",
        icon: "📅",
        bodySkeleton: "# Week of {{title}}\n\n## What went well\n\n## What didn't\n\n## Next week\n",
        fields: [
            { id: "weekStart", label: "Week Start", type: "date", required: true },
            { id: "satisfaction", label: "Satisfaction (1-10)", type: "number", defaultValue: 7 },
        ],
    },
    {
        id: "blog-post",
        name: "Blog Post Draft",
        category: "Writing",
        icon: "✍️",
        bodySkeleton: "# {{title}}\n\n_Draft_\n\n## TL;DR\n\n## Body\n",
        fields: [
            { id: "tags",       label: "Tags (comma sep)", type: "text" },
            { id: "published",  label: "Published",        type: "checkbox", defaultValue: false },
            { id: "url",        label: "Live URL",         type: "url" },
        ],
    },
];

/** Validate that all required fields are populated. Returns missing field labels (empty if OK). */
export function validateTemplateFields(
    template: DocumentTemplate,
    values: Record<string, unknown>,
): string[] {
    const missing: string[] = [];
    for (const f of template.fields) {
        if (!f.required) continue;
        const v = values[f.id];
        if (v === undefined || v === null || v === "") missing.push(f.label);
    }
    return missing;
}

/** Render the body skeleton with `{{title}}` and `{{field.id}}` substitutions. */
export function renderBodySkeleton(
    skeleton: string,
    title: string,
    values: Record<string, unknown>,
): string {
    let out = skeleton.replace(/\{\{title\}\}/g, title);
    for (const [k, v] of Object.entries(values)) {
        const re = new RegExp(`\\{\\{${k}\\}\\}`, "g");
        out = out.replace(re, String(v ?? ""));
    }
    return out;
}

/** Instantiate a new document from a template. Throws on missing required fields. */
export function instantiateTemplate(
    template: DocumentTemplate,
    title: string,
    values: Record<string, string | number | boolean>,
    now: () => Date = () => new Date(),
): DocumentInstance {
    const missing = validateTemplateFields(template, values);
    if (missing.length > 0) {
        throw new Error(`Template "${template.name}" missing required fields: ${missing.join(", ")}`);
    }
    // Apply defaults for any field not provided.
    const merged: Record<string, string | number | boolean> = {};
    for (const f of template.fields) {
        if (values[f.id] !== undefined) {
            merged[f.id] = values[f.id]!;
        } else if (f.defaultValue !== undefined) {
            merged[f.id] = f.defaultValue;
        }
    }
    return {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        templateId: template.id,
        title,
        body: renderBodySkeleton(template.bodySkeleton, title, merged),
        properties: merged,
        createdAt: now().toISOString(),
    };
}

/** Find a builtin template by id, undefined if unknown. */
export function findBuiltinTemplate(id: string): DocumentTemplate | undefined {
    return BUILTIN_TEMPLATES.find((t) => t.id === id);
}
