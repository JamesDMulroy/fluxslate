import { describe, expect, it } from "vitest";
import {
  findSession,
  type NamedSession,
  parseSessions,
  removeSession,
  renameSession,
  serializeSessions,
  upsertSession,
} from "./namedSessions";

const make = (name: string, extra: Partial<NamedSession> = {}): NamedSession => ({
  name,
  openPaths: ["/w/a.md"],
  activePath: "/w/a.md",
  caretPositions: { "/w/a.md": 3 },
  savedAt: 100,
  ...extra,
});

describe("parseSessions", () => {
  it("returns [] for empty/invalid input", () => {
    expect(parseSessions(null)).toEqual([]);
    expect(parseSessions("")).toEqual([]);
    expect(parseSessions("not json")).toEqual([]);
    expect(parseSessions(JSON.stringify({ nope: true }))).toEqual([]);
  });

  it("keeps valid sessions and drops malformed ones", () => {
    const raw = JSON.stringify({
      sessions: [
        make("Draft"),
        { name: "", openPaths: [] }, // invalid: empty name
        { openPaths: [] }, // invalid: no name
        make("Research"),
      ],
    });
    const parsed = parseSessions(raw);
    expect(parsed.map((s) => s.name)).toEqual(["Draft", "Research"]);
  });

  it("normalizes missing fields", () => {
    const raw = JSON.stringify({ sessions: [{ name: "X", openPaths: ["/w/a.md", 42] }] });
    const [s] = parseSessions(raw);
    expect(s.openPaths).toEqual(["/w/a.md"]);
    expect(s.activePath).toBeNull();
    expect(s.caretPositions).toEqual({});
    expect(s.savedAt).toBe(0);
  });
});

describe("serializeSessions round-trip", () => {
  it("serializes and parses back to equivalent data, sorted by name", () => {
    const sessions = [make("Zeta"), make("Alpha")];
    const round = parseSessions(serializeSessions(sessions));
    expect(round.map((s) => s.name)).toEqual(["Alpha", "Zeta"]);
  });
});

describe("upsertSession", () => {
  it("adds a new session sorted by name", () => {
    const next = upsertSession([make("Beta")], make("Alpha"));
    expect(next.map((s) => s.name)).toEqual(["Alpha", "Beta"]);
  });

  it("replaces an existing session with the same name (case-insensitive)", () => {
    const start = [make("Draft", { savedAt: 1 })];
    const next = upsertSession(start, make("draft", { savedAt: 999 }));
    expect(next).toHaveLength(1);
    expect(next[0].savedAt).toBe(999);
  });
});

describe("removeSession", () => {
  it("removes by name, case-insensitive", () => {
    const next = removeSession([make("Draft"), make("Research")], "draft");
    expect(next.map((s) => s.name)).toEqual(["Research"]);
  });
});

describe("renameSession", () => {
  it("renames a session", () => {
    const next = renameSession([make("Draft")], "Draft", "Final");
    expect(next[0].name).toBe("Final");
  });

  it("no-ops on empty new name", () => {
    const next = renameSession([make("Draft")], "Draft", "   ");
    expect(next[0].name).toBe("Draft");
  });

  it("refuses to clobber a different existing session", () => {
    const next = renameSession([make("Draft"), make("Final")], "Draft", "Final");
    expect(next.map((s) => s.name).sort()).toEqual(["Draft", "Final"]);
  });
});

describe("findSession", () => {
  it("finds by case-insensitive name", () => {
    const list = [make("Draft"), make("Research")];
    expect(findSession(list, "research")?.name).toBe("Research");
    expect(findSession(list, "missing")).toBeUndefined();
  });
});
