import { describe, expect, it } from "vitest";
import { parseSessions } from "./namedSessions";

describe("parseSessions caret positions", () => {
  it("drops non-numeric carets", () => {
    const sessions = parseSessions(
      JSON.stringify({
        sessions: [
          {
            name: "Draft",
            openPaths: ["a.md", "b.md"],
            activePath: "b.md",
            caretPositions: { "a.md": "x", "b.md": 5 },
            savedAt: 10,
          },
        ],
      }),
    );

    expect(sessions[0].caretPositions).toEqual({ "b.md": 5 });
  });

  it("drops invalid caret values and rejects a non-finite savedAt", () => {
    const sessions = parseSessions(
      JSON.stringify({
        sessions: [
          {
            name: "Draft",
            openPaths: [],
            caretPositions: { "negative.md": -1, "null.md": null, "ok.md": 0 },
            savedAt: Infinity,
          },
        ],
      }),
    );

    expect(sessions).toEqual([]);
  });
});
