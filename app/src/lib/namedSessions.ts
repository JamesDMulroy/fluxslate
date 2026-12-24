/**
 * Named-session serialization logic.
 *
 * A named session is a re-openable snapshot of the workspace: which files are
 * open, which one is active, and each file's caret — exactly the data the
 * auto-restore `session.json` already tracks, but saved under a user-chosen
 * name in `.fluxslate/sessions.json` (read/written through the SAME confined fs
 * commands `session.json` uses — no new Tauri command).
 *
 * Everything here is pure so the parse/serialize/upsert/rename/remove rules are
 * unit-testable and the store action stays a thin wrapper over the fs layer.
 */

export interface SessionSnapshot {
  openPaths: string[];
  activePath: string | null;
  caretPositions: Record<string, number>;
}

export interface NamedSession extends SessionSnapshot {
  name: string;
  savedAt: number;
}

interface SessionsFile {
  sessions: NamedSession[];
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const byName = (a: NamedSession, b: NamedSession) => a.name.localeCompare(b.name);

// A session needs a name and an openPaths array. A missing savedAt defaults to 0;
// one that is present but not a finite number (e.g. Infinity saved as null) marks a corrupt entry.
function isValidSession(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.name === "string" &&
    v.name.trim().length > 0 &&
    Array.isArray(v.openPaths) &&
    (v.savedAt === undefined || (typeof v.savedAt === "number" && Number.isFinite(v.savedAt)))
  );
}

function normalizeSession(session: Record<string, unknown>): NamedSession {
  const caretPositions: Record<string, number> = {};
  if (session.caretPositions && typeof session.caretPositions === "object") {
    for (const [path, caret] of Object.entries(session.caretPositions)) {
      if (typeof path === "string" && typeof caret === "number" && Number.isFinite(caret) && caret >= 0) {
        caretPositions[path] = caret;
      }
    }
  }
  return {
    name: (session.name as string).trim(),
    openPaths: (session.openPaths as unknown[]).filter((path): path is string => typeof path === "string"),
    activePath: typeof session.activePath === "string" ? session.activePath : null,
    caretPositions,
    savedAt: typeof session.savedAt === "number" && Number.isFinite(session.savedAt) ? session.savedAt : 0,
  };
}

/** Parse the `.fluxslate/sessions.json` payload; tolerant of missing/corrupt data. */
export function parseSessions(raw: string | null | undefined): NamedSession[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Partial<SessionsFile>;
    if (!parsed || !Array.isArray(parsed.sessions)) return [];
    return (parsed.sessions as unknown[]).filter(isValidSession).map(normalizeSession).sort(byName);
  } catch {
    return [];
  }
}

/** Serialize the named sessions to the on-disk file shape (stable, pretty). */
export function serializeSessions(sessions: NamedSession[]): string {
  return JSON.stringify({ sessions: [...sessions].sort(byName) }, null, 2);
}

/** Insert a session, or replace an existing one with the same (case-insensitive) name. */
export function upsertSession(sessions: NamedSession[], next: NamedSession): NamedSession[] {
  return [...sessions.filter((s) => !sameName(s.name, next.name)), next].sort(byName);
}

/** Remove a session by name (case-insensitive). */
export function removeSession(sessions: NamedSession[], name: string): NamedSession[] {
  return sessions.filter((s) => !sameName(s.name, name));
}

/**
 * Rename a session. No-ops on an empty new name or a collision with a different
 * existing session (rename must not silently clobber another session).
 */
export function renameSession(sessions: NamedSession[], oldName: string, newName: string): NamedSession[] {
  const trimmed = newName.trim();
  if (!trimmed) return sessions;
  if (sessions.some((s) => sameName(s.name, trimmed) && !sameName(s.name, oldName))) return sessions;
  return sessions
    .map((s) => (sameName(s.name, oldName) ? { ...s, name: trimmed } : s))
    .sort(byName);
}

/** Find a session by name (case-insensitive). */
export function findSession(sessions: NamedSession[], name: string): NamedSession | undefined {
  return sessions.find((s) => sameName(s.name, name));
}
