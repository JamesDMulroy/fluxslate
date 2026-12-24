/**
 * Transclusion engine — embed content from one note inside another.
 * Supports block-level and section-level transclusion.
 */

interface TransclusionRef {
  sourceId: string;
  blockId?: string;       // Specific block within the note
  sectionHeading?: string; // Include everything under this heading
  range?: { start: number; end: number }; // Line range
}

/**
 * Parse transclusion syntax from markdown.
 * Supports: ![[NoteName]] ![[NoteName#heading]] ![[NoteName^blockId]]
 */
export function parseTransclusions(content: string): Array<{ match: string; ref: TransclusionRef }> {
  const results: Array<{ match: string; ref: TransclusionRef }> = [];
  const regex = /!\[\[([^\]#^]+)(?:#([^\]]+))?(?:\^([^\]]+))?\]\]/g;

  let match;
  while ((match = regex.exec(content)) !== null) {
    const ref: TransclusionRef = { sourceId: match[1].trim() };
    if (match[2]) ref.sectionHeading = match[2].trim();
    if (match[3]) ref.blockId = match[3].trim();
    results.push({ match: match[0], ref });
  }

  return results;
}

/**
 * Extract a section from markdown content by heading.
 */
export function extractSection(content: string, heading: string): string {
  const lines = content.split('\n');
  let inSection = false;
  let sectionLevel = 0;
  const result: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^(#{1,6})\s+(.+)/);

    if (headingMatch) {
      if (headingMatch[2].trim().toLowerCase() === heading.toLowerCase()) {
        inSection = true;
        sectionLevel = headingMatch[1].length;
        result.push(line);
        continue;
      }

      if (inSection && headingMatch[1].length <= sectionLevel) {
        break; // End of section
      }
    }

    if (inSection) {
      result.push(line);
    }
  }

  return result.join('\n');
}

/**
 * Extract a block by block ID (^blockId at end of paragraph).
 */
export function extractBlock(content: string, blockId: string): string {
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(`^${blockId}`)) {
      // Find the paragraph containing this block reference
      let start = i;
      let end = i;

      // Walk backwards to find paragraph start
      while (start > 0 && lines[start - 1].trim() !== '') {
        start--;
      }

      // Walk forwards to find paragraph end
      while (end < lines.length - 1 && lines[end + 1].trim() !== '') {
        end++;
      }

      return lines.slice(start, end + 1)
        .map(l => l.replace(new RegExp(`\\s*\\^${blockId}$`), ''))
        .join('\n');
    }
  }

  return '';
}

/**
 * Extract a line range from content (1-indexed, inclusive).
 */
export function extractRange(content: string, start: number, end: number): string {
  const lines = content.split('\n');
  const s = Math.max(1, Math.floor(start));
  const e = Math.min(lines.length, Math.floor(end));
  if (e < s) return '';
  return lines.slice(s - 1, e).join('\n');
}

/**
 * Parse a blockId of the form 'L<start>-<end>' or 'L<start>-L<end>' into a [start,end] range.
 * Returns null if not a line-range blockId.
 */
export function parseLineRangeBlockId(blockId: string): [number, number] | null {
  const m = blockId.match(/^L(\d+)-L?(\d+)$/);
  if (!m) return null;
  return [parseInt(m[1], 10), parseInt(m[2], 10)];
}


/**
 * Resolve all transclusions in a document, replacing references with content.
 */
export function resolveTransclusions(
  content: string,
  noteResolver: (name: string) => string | null,
  maxDepth: number = 5,
  currentDepth: number = 0
): string {
  if (currentDepth >= maxDepth) return content;

  const refs = parseTransclusions(content);
  let resolved = content;

  for (const { match, ref } of refs) {
    const sourceContent = noteResolver(ref.sourceId);
    if (!sourceContent) {
      resolved = resolved.replace(match, `> [!warning] Could not find note: ${ref.sourceId}`);
      continue;
    }

    let embedded: string;
    if (ref.sectionHeading) {
      embedded = extractSection(sourceContent, ref.sectionHeading);
    } else if (ref.blockId) {
      const range = parseLineRangeBlockId(ref.blockId);
      embedded = range
        ? extractRange(sourceContent, range[0], range[1])
        : extractBlock(sourceContent, ref.blockId);
    } else {
      embedded = sourceContent;
    }

    // Recursively resolve nested transclusions
    embedded = resolveTransclusions(embedded, noteResolver, maxDepth, currentDepth + 1);

    // Wrap in a blockquote-style container for visual distinction
    const indented = embedded.split('\n').map(l => `> ${l}`).join('\n');
    resolved = resolved.replace(match, indented);
  }

  return resolved;
}

export type { TransclusionRef };
