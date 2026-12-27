import { describe, expect, it } from "vitest";
import { loadCases, score } from "../scripts/score-tool-selection.js";

describe("the tool-selection scorer", () => {
  it("has twenty requests, with three that need no tool and two ambiguous", () => {
    const cases = loadCases();
    expect(cases).toHaveLength(20);
    expect(cases.filter((c) => c.expected === null).length).toBeGreaterThanOrEqual(3);
    expect(cases.filter((c) => c.note.startsWith("ambiguous"))).toHaveLength(2);
  });

  it("counts right choices and names the misses", () => {
    const cases = loadCases();
    const perfect = Object.fromEntries(cases.map((c, i) => [String(i + 1), c.expected]));
    expect(score(cases, perfect).right).toBe(20);

    const oneWrong = { ...perfect, "1": "get_close_status" };
    const result = score(cases, oneWrong);
    expect(result.right).toBe(19);
    expect(result.misses[0]).toMatchObject({ n: 1, expected: "ask_books", got: "get_close_status" });
  });
});
