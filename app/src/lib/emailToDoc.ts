// src/lib/emailToDoc.ts
//
// Email-to-FluxSlate document adapter. Parses an inbound email payload (the
// shape produced by mailparser in a forwarder/edge-function pipeline) and
// converts it to a FluxSlate DocBlock[] tree consumable by the editor.
//
// We do NOT bundle mailparser into the Tauri app. The forwarder runs on a
// separate process/edge worker, hands us the parsed object, and this module
// turns it into doc blocks. The IncomingEmail interface is a minimal subset
// of the mailparser ParsedMail object so callers can swap parsers later.

export interface EmailAddress {
    name?: string;
    address: string;
}

export interface EmailAttachment {
    /** Original filename from the Content-Disposition header. */
    filename: string;
    /** MIME type, e.g. "image/png", "application/pdf". */
    contentType: string;
    /** Decoded byte size. */
    size: number;
    /** Optional CID for inline images referenced in HTML body. */
    contentId?: string;
    /** Base64-encoded payload — kept opaque so the adapter does not have
     *  to decide how attachments are stored (sidecar file vs embedded). */
    contentBase64?: string;
}

export interface IncomingEmail {
    from: EmailAddress;
    to: EmailAddress[];
    subject: string;
    /** Plain-text body. Preferred when both text and html are present. */
    text?: string;
    /** HTML body — used as a fallback when no text body exists. */
    html?: string;
    receivedAtMs: number;
    messageId?: string;
    attachments?: EmailAttachment[];
}

export type DocBlockKind =
    | "heading"
    | "paragraph"
    | "quote"
    | "list"
    | "attachment"
    | "meta";

export interface DocBlock {
    kind: DocBlockKind;
    text?: string;
    /** Heading depth (1-6). Only meaningful for kind="heading". */
    level?: number;
    /** Bullet items. Only meaningful for kind="list". */
    items?: string[];
    /** Attachment metadata. Only meaningful for kind="attachment". */
    attachment?: {
        filename: string;
        contentType: string;
        size: number;
    };
    /** Provenance for kind="meta" — from/to/date header rendering. */
    meta?: Record<string, string>;
}

/** Strip basic HTML tags + decode the most common entities. */
export function htmlToPlainText(html: string): string {
    // Repeat each removal until nothing changes, so a removal cannot leave a new tag behind.
    const untilStable = (text: string, pattern: RegExp, replacement: string): string => {
        let previous: string;
        let current = text;
        do {
            previous = current;
            current = current.replace(pattern, replacement);
        } while (current !== previous);
        return current;
    };
    const noScripts = untilStable(
        untilStable(html, /<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, ""),
        /<style\b[^>]*>[\s\S]*?<\/style\b[^>]*>/gi,
        "",
    );
    const withBreaks = noScripts
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p\s*>/gi, "\n\n")
        .replace(/<\/div\s*>/gi, "\n")
        .replace(/<\/li\s*>/gi, "\n");
    const stripped = untilStable(withBreaks, /<[^>]+>/g, "");
    // Decode the ampersand last so "&amp;lt;" stays the text "&lt;".
    return stripped
        .replace(/&nbsp;/g, " ")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function formatAddress(a: EmailAddress): string {
    if (a.name && a.name.trim()) return `${a.name} <${a.address}>`;
    return a.address;
}

function isQuotedLine(line: string): boolean {
    return /^\s*>/.test(line);
}

function bulletItem(line: string): string | null {
    const m = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    return m ? m[1].trim() : null;
}

function headingLevel(line: string): { level: number; text: string } | null {
    const md = line.match(/^(#{1,6})\s+(.+)$/);
    if (md) return { level: md[1].length, text: md[2].trim() };
    // ALL-CAPS short standalone lines treated as h2 (common in plaintext emails)
    if (line.length > 1 && line.length <= 80 && line === line.toUpperCase() && /[A-Z]/.test(line)) {
        return { level: 2, text: line.trim() };
    }
    return null;
}

/** Parse a plaintext body into structured DocBlocks. */
export function parseBody(text: string): DocBlock[] {
    const lines = text.replace(/\r\n/g, "\n").split("\n");
    const blocks: DocBlock[] = [];

    let paraBuf: string[] = [];
    let quoteBuf: string[] = [];
    let listBuf: string[] = [];

    const flushPara = () => {
        if (paraBuf.length) {
            blocks.push({ kind: "paragraph", text: paraBuf.join(" ").trim() });
            paraBuf = [];
        }
    };
    const flushQuote = () => {
        if (quoteBuf.length) {
            blocks.push({ kind: "quote", text: quoteBuf.join("\n").trim() });
            quoteBuf = [];
        }
    };
    const flushList = () => {
        if (listBuf.length) {
            blocks.push({ kind: "list", items: [...listBuf] });
            listBuf = [];
        }
    };
    const flushAll = () => {
        flushPara();
        flushQuote();
        flushList();
    };

    for (const raw of lines) {
        const line = raw.replace(/\s+$/, "");
        if (!line.trim()) {
            flushAll();
            continue;
        }
        const heading = headingLevel(line);
        if (heading) {
            flushAll();
            blocks.push({ kind: "heading", text: heading.text, level: heading.level });
            continue;
        }
        if (isQuotedLine(line)) {
            flushPara();
            flushList();
            quoteBuf.push(line.replace(/^\s*>\s?/, ""));
            continue;
        }
        const bullet = bulletItem(line);
        if (bullet !== null) {
            flushPara();
            flushQuote();
            listBuf.push(bullet);
            continue;
        }
        flushQuote();
        flushList();
        paraBuf.push(line.trim());
    }
    flushAll();
    return blocks;
}

/**
 * Convert an inbound email into a FluxSlate document representation.
 * The first block is always a heading derived from the subject; the second
 * is a meta block so the editor can render From/To/Date provenance.
 */
export function emailToDoc(email: IncomingEmail): DocBlock[] {
    const subject = email.subject?.trim() || "(no subject)";
    const blocks: DocBlock[] = [];

    blocks.push({ kind: "heading", level: 1, text: subject });

    blocks.push({
        kind: "meta",
        meta: {
            from: formatAddress(email.from),
            to: email.to.map(formatAddress).join(", "),
            date: new Date(email.receivedAtMs).toISOString(),
            ...(email.messageId ? { messageId: email.messageId } : {}),
        },
    });

    const body = email.text ?? (email.html ? htmlToPlainText(email.html) : "");
    if (body) blocks.push(...parseBody(body));

    for (const att of email.attachments ?? []) {
        blocks.push({
            kind: "attachment",
            attachment: {
                filename: att.filename,
                contentType: att.contentType,
                size: att.size,
            },
        });
    }
    return blocks;
}

/** Render a DocBlock[] back to plain markdown for downstream debugging/QA. */
export function blocksToMarkdown(blocks: DocBlock[]): string {
    const out: string[] = [];
    for (const b of blocks) {
        switch (b.kind) {
            case "heading":
                out.push(`${"#".repeat(Math.max(1, Math.min(6, b.level ?? 1)))} ${b.text ?? ""}`);
                break;
            case "paragraph":
                out.push(b.text ?? "");
                break;
            case "quote":
                out.push((b.text ?? "").split("\n").map(l => `> ${l}`).join("\n"));
                break;
            case "list":
                out.push((b.items ?? []).map(i => `- ${i}`).join("\n"));
                break;
            case "attachment":
                out.push(`*[attachment: ${b.attachment?.filename} (${b.attachment?.contentType}, ${b.attachment?.size}B)]*`);
                break;
            case "meta":
                out.push(Object.entries(b.meta ?? {}).map(([k, v]) => `*${k}*: ${v}`).join("  \n"));
                break;
        }
    }
    return out.join("\n\n");
}
