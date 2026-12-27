// Step 38: the intent set file is valid, and the scoring is by the set of parts.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PART_NAMES } from "../../src/dashboard/types.js";
import { formatIntentScore, parseIntents, scoreIntents } from "../../src/evals/intent-set.js";

const intents = parseIntents(readFileSync(new URL("../../evals/intents.jsonl", import.meta.url), "utf8"));

describe("evals/intents.jsonl", () => {
  it("has twenty intents, three of which need no screen", () => {
    expect(intents).toHaveLength(20);
    expect(intents.filter((row) => row.expected_parts.length === 0)).toHaveLength(3);
  });

  it("names only approved parts, and marks each row founder or assumed", () => {
    for (const row of intents) {
      for (const part of row.expected_parts) expect(PART_NAMES).toContain(part);
      expect(Boolean(row.founder) || Boolean(row.assumed)).toBe(true);
    }
    expect(intents.filter((row) => row.founder)).toHaveLength(6);
  });
});

describe("scoring", () => {
  it("passes on the right set in any order and explains every miss", () => {
    const chosen: Record<string, string[]> = {};
    for (const row of intents) chosen[row.id] = [...row.expected_parts].reverse();
    expect(scoreIntents(intents, chosen).passed).toBe(20);

    chosen.I05 = ["comparison"]; // one missing
    chosen.I07 = ["status_board", "list"]; // one unexpected
    const score = scoreIntents(intents, chosen);
    expect(score.passed).toBe(18);
    const text = formatIntentScore(score);
    expect(text).toContain("18 of 20");
    expect(text).toContain('I05 "Did supplier costs go up since last month?": missing breakdown');
    expect(text).toContain("I07");
    expect(text).toContain("unexpected list");
  });
});
