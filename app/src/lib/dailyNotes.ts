/**
 * Daily Notes Engine
 *
 * Auto-create daily notes with configurable templates, calendar navigation,
 * template variables ({{date}}, {{time}}, {{weekday}}), quick capture,
 * and streak tracking.
 */

// ── Types ──

export interface DailyNoteConfig {
  /** Whether daily notes feature is enabled */
  enabled: boolean;
  /** Template content for new daily notes (TipTap JSON or raw text) */
  template: string;
  /** Title format using date tokens: {{date}}, {{year}}, {{month}}, {{day}}, {{weekday}} */
  titleFormat: string;
  /** Auto-create today's note on startup */
  autoCreate: boolean;
}

export interface DailyNoteEntry {
  /** ISO date string: YYYY-MM-DD */
  date: string;
  /** Tab ID of the created note */
  tabId: string;
  /** Title of the note */
  title: string;
  /** Word count at last check */
  wordCount: number;
}

export interface StreakInfo {
  /** Current consecutive days with daily notes */
  currentStreak: number;
  /** Longest streak ever */
  longestStreak: number;
  /** Total number of daily notes */
  totalNotes: number;
  /** Dates with daily notes (ISO strings) */
  dates: string[];
}

export interface CalendarDay {
  date: string;       // YYYY-MM-DD
  dayOfMonth: number;
  isToday: boolean;
  isCurrentMonth: boolean;
  hasNote: boolean;
  isWeekend: boolean;
}

// ── Constants ──

export const DEFAULT_DAILY_NOTE_CONFIG: DailyNoteConfig = {
  enabled: true,
  template: "",
  titleFormat: "{{weekday}}, {{date}}",
  autoCreate: true,
};

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// ── Date Helpers ──

/**
 * Get today's date as YYYY-MM-DD in local time.
 */
export function getTodayISO(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string to a Date object (midnight local).
 */
export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Format a date to YYYY-MM-DD.
 */
export function toISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// ── Template Processing ──

/**
 * Expand template variables in a string.
 *
 * Supported variables:
 *   {{date}}     - Full date (e.g., "March 9, 2026")
 *   {{iso}}      - ISO date (e.g., "2026-03-09")
 *   {{year}}     - Year (e.g., "2026")
 *   {{month}}    - Month name (e.g., "March")
 *   {{monthShort}} - Short month (e.g., "Mar")
 *   {{monthNum}} - Month number (e.g., "03")
 *   {{day}}      - Day of month (e.g., "9")
 *   {{dayPad}}   - Zero-padded day (e.g., "09")
 *   {{weekday}}  - Day name (e.g., "Monday")
 *   {{weekdayShort}} - Short day name (e.g., "Mon")
 *   {{time}}     - Current time (e.g., "2:30 PM")
 *   {{time24}}   - 24h time (e.g., "14:30")
 */
export function expandTemplate(template: string, date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();
  const weekday = date.getDay();
  const hours = date.getHours();
  const minutes = date.getMinutes();

  const h12 = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  const ampm = hours < 12 ? "AM" : "PM";

  const vars: Record<string, string> = {
    date: `${MONTH_NAMES[month]} ${day}, ${year}`,
    iso: toISO(date),
    year: String(year),
    month: MONTH_NAMES[month],
    monthShort: MONTH_SHORT[month],
    monthNum: String(month + 1).padStart(2, "0"),
    day: String(day),
    dayPad: String(day).padStart(2, "0"),
    weekday: WEEKDAY_NAMES[weekday],
    weekdayShort: WEEKDAY_SHORT[weekday],
    time: `${h12}:${String(minutes).padStart(2, "0")} ${ampm}`,
    time24: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
  };

  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, "gi"), value);
  }
  return result;
}

/**
 * Generate the title for a daily note on a given date.
 */
export function generateDailyTitle(
  config: DailyNoteConfig,
  date: Date = new Date(),
): string {
  return expandTemplate(config.titleFormat || DEFAULT_DAILY_NOTE_CONFIG.titleFormat, date);
}

/**
 * Generate the initial content for a daily note.
 * If no template is configured, creates a basic TipTap document with a heading.
 */
export function generateDailyContent(
  config: DailyNoteConfig,
  date: Date = new Date(),
): string {
  if (config.template) {
    const expanded = expandTemplate(config.template, date);
    // Check if it's already TipTap JSON
    try {
      JSON.parse(expanded);
      return expanded;
    } catch {
      // Wrap in TipTap paragraph structure
      return JSON.stringify({
        type: "doc",
        content: expanded.split("\n").map((line) => ({
          type: "paragraph",
          content: line ? [{ type: "text", text: line }] : [],
        })),
      });
    }
  }

  // Default template: heading with date + empty paragraph
  const title = generateDailyTitle(config, date);
  return JSON.stringify({
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: title }],
      },
      { type: "paragraph", content: [] },
    ],
  });
}

// ── Calendar ──

/**
 * Generate calendar grid for a given month.
 * Returns 6 weeks (42 days) starting from the Sunday before the 1st.
 */
export function generateCalendarMonth(
  year: number,
  month: number,
  noteDates: Set<string>,
): CalendarDay[] {
  const today = getTodayISO();
  const firstOfMonth = new Date(year, month, 1);
  const startDay = firstOfMonth.getDay(); // 0 = Sunday
  const startDate = new Date(year, month, 1 - startDay);

  const days: CalendarDay[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    const iso = toISO(d);
    const dayOfWeek = d.getDay();
    days.push({
      date: iso,
      dayOfMonth: d.getDate(),
      isToday: iso === today,
      isCurrentMonth: d.getMonth() === month,
      hasNote: noteDates.has(iso),
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
    });
  }
  return days;
}

/**
 * Get month label (e.g., "March 2026").
 */
export function getMonthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month]} ${year}`;
}

// ── Streak Tracking ──

/**
 * Calculate streak information from a list of daily note dates.
 */
export function calculateStreaks(dates: string[]): StreakInfo {
  if (dates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, totalNotes: 0, dates: [] };
  }

  const sorted = [...dates].sort();
  const today = getTodayISO();

  // Calculate current streak (backwards from today)
  let currentStreak = 0;
  const checkDate = parseISO(today);

  // Allow one day gap (today or yesterday)
  const todayHasNote = sorted.includes(today);
  if (!todayHasNote) {
    checkDate.setDate(checkDate.getDate() - 1);
    if (!sorted.includes(toISO(checkDate))) {
      // No note today or yesterday = streak broken
      currentStreak = 0;
    }
  }

  if (todayHasNote || sorted.includes(toISO(checkDate))) {
    currentStreak = 1;
    const cursor = todayHasNote ? parseISO(today) : new Date(checkDate);
    cursor.setDate(cursor.getDate() - 1);
    while (sorted.includes(toISO(cursor))) {
      currentStreak++;
      cursor.setDate(cursor.getDate() - 1);
    }
  }

  // Calculate longest streak
  let longestStreak = 0;
  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = parseISO(sorted[i - 1]);
    const curr = parseISO(sorted[i]);
    const diffMs = curr.getTime() - prev.getTime();
    const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000));

    if (diffDays === 1) {
      streak++;
    } else {
      longestStreak = Math.max(longestStreak, streak);
      streak = 1;
    }
  }
  longestStreak = Math.max(longestStreak, streak);

  return {
    currentStreak,
    longestStreak,
    totalNotes: sorted.length,
    dates: sorted,
  };
}

// ── Quick Capture ──

/**
 * Append text to an existing TipTap JSON document.
 * Used for the "quick capture" feature that appends to today's daily note.
 */
export function appendToDocument(existingContent: string, text: string): string {
  try {
    const doc = JSON.parse(existingContent);
    if (doc?.content && Array.isArray(doc.content)) {
      // Add a horizontal rule separator and the new text as a paragraph
      doc.content.push({
        type: "horizontalRule",
      });
      doc.content.push({
        type: "paragraph",
        content: [
          {
            type: "text",
            text: `[${new Date().toLocaleTimeString()}] ${text}`,
          },
        ],
      });
      return JSON.stringify(doc);
    }
  } catch {
    // Not valid JSON, append as plain text
  }

  // Fallback: append as text
  return existingContent + "\n---\n" + `[${new Date().toLocaleTimeString()}] ${text}`;
}
