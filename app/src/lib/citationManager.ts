/**
 * Citation Manager — Academic citation and bibliography management.
 *
 * Manages references, generates formatted citations in multiple styles
 * (APA, MLA, Chicago, IEEE, Harvard), and produces bibliographies.
 * Supports BibTeX import/export and DOI lookup.
 * Competitor: Zotero, Mendeley, EndNote, Word's citation manager.
 */

export interface Citation {
  id: string;
  type: CitationType;
  /** Core fields */
  title: string;
  authors: Author[];
  year: number;
  /** Publication fields */
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  edition?: string;
  /** Digital identifiers */
  doi?: string;
  isbn?: string;
  url?: string;
  /** Access info */
  accessedDate?: string;
  /** Additional */
  abstract?: string;
  keywords?: string[];
  notes?: string;
  /** Custom cite key (e.g. "Smith2024") */
  citeKey: string;
  /** When added to library */
  addedAt: number;
}

export type CitationType =
  | 'article'       // Journal article
  | 'book'          // Book
  | 'chapter'       // Book chapter
  | 'conference'    // Conference paper
  | 'thesis'        // Thesis/dissertation
  | 'report'        // Technical report
  | 'website'       // Web page
  | 'patent'        // Patent
  | 'software'      // Software/code
  | 'dataset'       // Dataset
  ;

export interface Author {
  lastName: string;
  firstName: string;
  middleName?: string;
}

export type CitationStyle = 'apa7' | 'mla9' | 'chicago' | 'ieee' | 'harvard' | 'vancouver';

// ── Citation Library ──

let library: Citation[] = [];

/** Generate a cite key from authors and year */
function generateCiteKey(authors: Author[], year: number): string {
  const authorPart = authors.length > 0
    ? authors[0].lastName.replace(/\s+/g, '')
    : 'Unknown';
  return `${authorPart}${year}`;
}

/** Add a citation to the library */
export function addCitation(data: Omit<Citation, 'id' | 'citeKey' | 'addedAt'>): Citation {
  const citation: Citation = {
    ...data,
    id: `cite-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    citeKey: generateCiteKey(data.authors, data.year),
    addedAt: Date.now(),
  };

  // Ensure unique citeKey
  let key = citation.citeKey;
  let suffix = 'a';
  while (library.some(c => c.citeKey === key)) {
    key = `${citation.citeKey}${suffix}`;
    suffix = String.fromCharCode(suffix.charCodeAt(0) + 1);
  }
  citation.citeKey = key;

  library.push(citation);
  return citation;
}

/** Remove a citation */
export function removeCitation(id: string): void {
  library = library.filter(c => c.id !== id);
}

/** Get all citations */
export function getCitations(): Citation[] {
  return [...library];
}

/** Get a citation by ID */
export function getCitation(id: string): Citation | undefined {
  return library.find(c => c.id === id);
}

/** Get a citation by cite key */
export function getCitationByKey(citeKey: string): Citation | undefined {
  return library.find(c => c.citeKey === citeKey);
}

/** Search citations */
export function searchCitations(query: string): Citation[] {
  const q = query.toLowerCase();
  return library.filter(c =>
    c.title.toLowerCase().includes(q) ||
    c.authors.some(a => a.lastName.toLowerCase().includes(q) || a.firstName.toLowerCase().includes(q)) ||
    c.citeKey.toLowerCase().includes(q) ||
    (c.keywords && c.keywords.some(k => k.toLowerCase().includes(q))),
  );
}

// ── Formatting ──

function formatAuthorAPA(a: Author): string {
  const initials = a.firstName.charAt(0).toUpperCase() + '.' +
    (a.middleName ? ' ' + a.middleName.charAt(0).toUpperCase() + '.' : '');
  return `${a.lastName}, ${initials}`;
}

function formatAuthorMLA(a: Author): string {
  return `${a.lastName}, ${a.firstName}${a.middleName ? ' ' + a.middleName : ''}`;
}

function formatAuthorsAPA(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return formatAuthorAPA(authors[0]);
  if (authors.length === 2) return `${formatAuthorAPA(authors[0])}, & ${formatAuthorAPA(authors[1])}`;
  if (authors.length <= 20) {
    const init = authors.slice(0, -1).map(formatAuthorAPA).join(', ');
    return `${init}, & ${formatAuthorAPA(authors[authors.length - 1])}`;
  }
  return authors.slice(0, 19).map(formatAuthorAPA).join(', ') + ', ... ' + formatAuthorAPA(authors[authors.length - 1]);
}

function formatAuthorsMLA(authors: Author[]): string {
  if (authors.length === 0) return '';
  if (authors.length === 1) return formatAuthorMLA(authors[0]);
  if (authors.length === 2) return `${formatAuthorMLA(authors[0])}, and ${authors[1].firstName} ${authors[1].lastName}`;
  return `${formatAuthorMLA(authors[0])}, et al.`;
}

function formatAuthorsIEEE(authors: Author[]): string {
  if (authors.length === 0) return '';
  return authors.map(a => {
    const initials = a.firstName.charAt(0).toUpperCase() + '.' +
      (a.middleName ? ' ' + a.middleName.charAt(0).toUpperCase() + '.' : '');
    return `${initials} ${a.lastName}`;
  }).join(authors.length <= 3 ? ', ' : ', ').replace(/, ([^,]*)$/, ' and $1');
}

/** Format a citation in the specified style */
export function formatCitation(citation: Citation, style: CitationStyle): string {
  switch (style) {
    case 'apa7': return formatAPA7(citation);
    case 'mla9': return formatMLA9(citation);
    case 'chicago': return formatChicago(citation);
    case 'ieee': return formatIEEE(citation);
    case 'harvard': return formatHarvard(citation);
    case 'vancouver': return formatVancouver(citation);
  }
}

function formatAPA7(c: Citation): string {
  const authors = formatAuthorsAPA(c.authors);
  const year = `(${c.year})`;
  const title = c.type === 'article' ? c.title : `*${c.title}*`;
  let ref = `${authors} ${year}. ${title}.`;

  if (c.journal) ref += ` *${c.journal}*`;
  if (c.volume) ref += `, *${c.volume}*`;
  if (c.issue) ref += `(${c.issue})`;
  if (c.pages) ref += `, ${c.pages}`;
  ref += '.';
  if (c.doi) ref += ` https://doi.org/${c.doi}`;

  return ref;
}

function formatMLA9(c: Citation): string {
  const authors = formatAuthorsMLA(c.authors);
  let ref = `${authors}. "${c.title}."`;

  if (c.journal) ref += ` *${c.journal}*`;
  if (c.volume) ref += `, vol. ${c.volume}`;
  if (c.issue) ref += `, no. ${c.issue}`;
  ref += `, ${c.year}`;
  if (c.pages) ref += `, pp. ${c.pages}`;
  ref += '.';

  return ref;
}

function formatChicago(c: Citation): string {
  const authors = formatAuthorsMLA(c.authors);
  let ref = `${authors}. "${c.title}."`;

  if (c.journal) ref += ` *${c.journal}*`;
  if (c.volume) ref += ` ${c.volume}`;
  if (c.issue) ref += `, no. ${c.issue}`;
  ref += ` (${c.year})`;
  if (c.pages) ref += `: ${c.pages}`;
  ref += '.';

  return ref;
}

function formatIEEE(c: Citation): string {
  const authors = formatAuthorsIEEE(c.authors);
  let ref = `${authors}, "${c.title},"`;

  if (c.journal) ref += ` *${c.journal}*`;
  if (c.volume) ref += `, vol. ${c.volume}`;
  if (c.issue) ref += `, no. ${c.issue}`;
  if (c.pages) ref += `, pp. ${c.pages}`;
  ref += `, ${c.year}`;
  ref += '.';

  return ref;
}

function formatHarvard(c: Citation): string {
  const authorStr = c.authors.map(a => `${a.lastName}, ${a.firstName.charAt(0)}.`).join(', ');
  let ref = `${authorStr} (${c.year}) '${c.title}',`;

  if (c.journal) ref += ` *${c.journal}*`;
  if (c.volume) ref += `, ${c.volume}`;
  if (c.issue) ref += `(${c.issue})`;
  if (c.pages) ref += `, pp. ${c.pages}`;
  ref += '.';

  return ref;
}

function formatVancouver(c: Citation): string {
  const authors = c.authors.map(a =>
    `${a.lastName} ${a.firstName.charAt(0)}${a.middleName ? a.middleName.charAt(0) : ''}`,
  ).join(', ');
  let ref = `${authors}. ${c.title}.`;

  if (c.journal) ref += ` ${c.journal}`;
  ref += `. ${c.year}`;
  if (c.volume) ref += `;${c.volume}`;
  if (c.issue) ref += `(${c.issue})`;
  if (c.pages) ref += `:${c.pages}`;
  ref += '.';

  return ref;
}

/** Format an inline citation (e.g. "(Smith, 2024)" for APA) */
export function formatInlineCitation(citation: Citation, style: CitationStyle): string {
  const firstAuthor = citation.authors[0]?.lastName ?? 'Unknown';
  const etAl = citation.authors.length > 2 ? ' et al.' : '';
  const secondAuthor = citation.authors.length === 2 ? ` & ${citation.authors[1].lastName}` : '';

  switch (style) {
    case 'apa7':
    case 'harvard':
      return `(${firstAuthor}${secondAuthor}${etAl}, ${citation.year})`;
    case 'mla9':
      return `(${firstAuthor}${etAl} ${citation.pages ?? ''})`;
    case 'chicago':
      return `(${firstAuthor}${etAl} ${citation.year}, ${citation.pages ?? ''})`;
    case 'ieee':
    case 'vancouver':
      return `[${citation.citeKey}]`;
  }
}

// ── Bibliography Generation ──

/** Generate a formatted bibliography from the library */
export function generateBibliography(style: CitationStyle, citations?: Citation[]): string {
  const cites = citations ?? library;
  const sorted = [...cites].sort((a, b) => {
    const lastA = a.authors[0]?.lastName ?? '';
    const lastB = b.authors[0]?.lastName ?? '';
    return lastA.localeCompare(lastB) || a.year - b.year;
  });

  return sorted.map(c => formatCitation(c, style)).join('\n\n');
}

// ── BibTeX Import/Export ──

/** Export a citation as BibTeX */
export function toBibTeX(citation: Citation): string {
  const typeMap: Record<CitationType, string> = {
    article: 'article',
    book: 'book',
    chapter: 'inbook',
    conference: 'inproceedings',
    thesis: 'phdthesis',
    report: 'techreport',
    website: 'misc',
    patent: 'misc',
    software: 'software',
    dataset: 'misc',
  };

  const lines: string[] = [`@${typeMap[citation.type]}{${citation.citeKey},`];
  lines.push(`  title = {${citation.title}},`);
  lines.push(`  author = {${citation.authors.map(a => `${a.lastName}, ${a.firstName}`).join(' and ')}},`);
  lines.push(`  year = {${citation.year}},`);
  if (citation.journal) lines.push(`  journal = {${citation.journal}},`);
  if (citation.volume) lines.push(`  volume = {${citation.volume}},`);
  if (citation.issue) lines.push(`  number = {${citation.issue}},`);
  if (citation.pages) lines.push(`  pages = {${citation.pages}},`);
  if (citation.publisher) lines.push(`  publisher = {${citation.publisher}},`);
  if (citation.doi) lines.push(`  doi = {${citation.doi}},`);
  if (citation.isbn) lines.push(`  isbn = {${citation.isbn}},`);
  if (citation.url) lines.push(`  url = {${citation.url}},`);
  lines.push('}');

  return lines.join('\n');
}

/** Export entire library as BibTeX */
export function exportBibTeX(citations?: Citation[]): string {
  return (citations ?? library).map(toBibTeX).join('\n\n');
}

/** Parse a simple BibTeX entry (basic parser) */
export function parseBibTeX(bibtex: string): Omit<Citation, 'id' | 'citeKey' | 'addedAt'>[] {
  const entries: Omit<Citation, 'id' | 'citeKey' | 'addedAt'>[] = [];
  const entryRegex = /@(\w+)\s*\{([^,]*),\s*([\s\S]*?)\n\}/g;

  let match;
  while ((match = entryRegex.exec(bibtex)) !== null) {
    const [, type, , body] = match;
    const fields: Record<string, string> = {};
    const fieldRegex = /(\w+)\s*=\s*\{([^}]*)\}/g;
    let fieldMatch;
    while ((fieldMatch = fieldRegex.exec(body)) !== null) {
      fields[fieldMatch[1].toLowerCase()] = fieldMatch[2];
    }

    const authorStr = fields['author'] ?? '';
    const authors: Author[] = authorStr.split(' and ').map(a => {
      const parts = a.trim().split(',');
      return {
        lastName: (parts[0] ?? '').trim(),
        firstName: (parts[1] ?? '').trim(),
      };
    }).filter(a => a.lastName);

    const typeMap: Record<string, CitationType> = {
      article: 'article', book: 'book', inbook: 'chapter',
      inproceedings: 'conference', phdthesis: 'thesis',
      techreport: 'report', misc: 'website', software: 'software',
    };

    entries.push({
      type: typeMap[type.toLowerCase()] ?? 'article',
      title: fields['title'] ?? 'Untitled',
      authors,
      year: parseInt(fields['year'] ?? '0', 10),
      journal: fields['journal'],
      volume: fields['volume'],
      issue: fields['number'],
      pages: fields['pages'],
      publisher: fields['publisher'],
      doi: fields['doi'],
      isbn: fields['isbn'],
      url: fields['url'],
    });
  }

  return entries;
}

/** Import BibTeX into library */
export function importBibTeX(bibtex: string): number {
  const entries = parseBibTeX(bibtex);
  let count = 0;
  for (const entry of entries) {
    addCitation(entry);
    count++;
  }
  return count;
}

// ── RIS Import ──

/** RIS type tag to CitationType mapping */
const RIS_TYPE_MAP: Record<string, CitationType> = {
  JOUR: 'article', BOOK: 'book', CHAP: 'chapter', CONF: 'conference',
  THES: 'thesis', RPRT: 'report', ELEC: 'website', PAT: 'patent',
  COMP: 'software', DATA: 'dataset', GEN: 'article', MGZN: 'article',
  NEWS: 'article', ABST: 'article',
};

/** Parse RIS format entries */
export function parseRIS(ris: string): Omit<Citation, 'id' | 'citeKey' | 'addedAt'>[] {
  const results: Omit<Citation, 'id' | 'citeKey' | 'addedAt'>[] = [];
  const entries = ris.split(/^ER\s*-/m).filter(e => e.trim());

  for (const entry of entries) {
    const fields = new Map<string, string[]>();
    const lines = entry.split('\n');
    for (const line of lines) {
      const match = line.match(/^([A-Z][A-Z0-9])\s+-\s+(.*)/);
      if (match) {
        const [, tag, value] = match;
        if (!fields.has(tag)) fields.set(tag, []);
        fields.get(tag)!.push(value.trim());
      }
    }

    if (fields.size === 0) continue;

    const typeTag = fields.get('TY')?.[0] ?? 'GEN';
    const type = RIS_TYPE_MAP[typeTag] ?? 'article';
    const title = fields.get('TI')?.[0] ?? fields.get('T1')?.[0] ?? 'Untitled';
    const authors: Author[] = (fields.get('AU') ?? fields.get('A1') ?? []).map(a => {
      const parts = a.split(',').map(s => s.trim());
      return { lastName: parts[0] ?? '', firstName: parts[1] ?? '' };
    });
    const year = parseInt(fields.get('PY')?.[0] ?? fields.get('Y1')?.[0]?.slice(0, 4) ?? '0', 10);

    results.push({
      type,
      title,
      authors,
      year,
      journal: fields.get('JO')?.[0] ?? fields.get('T2')?.[0],
      volume: fields.get('VL')?.[0],
      issue: fields.get('IS')?.[0],
      pages: fields.get('SP') ? `${fields.get('SP')![0]}${fields.get('EP') ? '-' + fields.get('EP')![0] : ''}` : undefined,
      publisher: fields.get('PB')?.[0],
      doi: fields.get('DO')?.[0],
      url: fields.get('UR')?.[0],
      abstract: fields.get('AB')?.[0],
      keywords: fields.get('KW'),
    });
  }

  return results;
}

/** Import RIS into library */
export function importRIS(ris: string): number {
  const entries = parseRIS(ris);
  let count = 0;
  for (const entry of entries) {
    addCitation(entry);
    count++;
  }
  return count;
}

// ── De-duplication ──

/** Find duplicate citations based on title + year + first author last name */
export function findDuplicates(): Array<[Citation, Citation]> {
  const pairs: Array<[Citation, Citation]> = [];
  for (let i = 0; i < library.length; i++) {
    for (let j = i + 1; j < library.length; j++) {
      const a = library[i];
      const b = library[j];
      const titleMatch = a.title.toLowerCase().trim() === b.title.toLowerCase().trim();
      const yearMatch = a.year === b.year;
      const authorMatch = a.authors[0]?.lastName?.toLowerCase() === b.authors[0]?.lastName?.toLowerCase();
      if (titleMatch && yearMatch && authorMatch) {
        pairs.push([a, b]);
      }
    }
  }
  return pairs;
}

/** Remove duplicate citations, keeping the first occurrence */
export function removeDuplicates(): number {
  const dupes = findDuplicates();
  const toRemove = new Set<string>();
  for (const [, b] of dupes) {
    toRemove.add(b.id);
  }
  const before = library.length;
  library = library.filter(c => !toRemove.has(c.id));
  return before - library.length;
}

/** Clear library (for testing) */
export function clearLibrary(): void {
  library = [];
}

/** Get available citation styles */
export function getAvailableStyles(): { id: CitationStyle; name: string; description: string }[] {
  return [
    { id: 'apa7', name: 'APA 7th Edition', description: 'American Psychological Association, social sciences' },
    { id: 'mla9', name: 'MLA 9th Edition', description: 'Modern Language Association, humanities' },
    { id: 'chicago', name: 'Chicago/Turabian', description: 'Chicago Manual of Style, history and arts' },
    { id: 'ieee', name: 'IEEE', description: 'Institute of Electrical and Electronics Engineers, engineering' },
    { id: 'harvard', name: 'Harvard', description: 'Harvard referencing, general academic' },
    { id: 'vancouver', name: 'Vancouver', description: 'Vancouver style, medical sciences' },
  ];
}
