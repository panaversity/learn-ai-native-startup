// Why: a claim without proof, or a channel that looks good on two customers, costs more than a week without a post.
import { describe, expect, it } from "vitest";
import { isApproved, readPiece, wrongWith } from "../../outreach/content.ts";
import type { Person } from "../../outreach/outreach.ts";
import { type Channels, report } from "../../outreach/pipeline.ts";

const piece = (body: string, claims = "- It closed 3 months | docs/a.md") => readPiece(`---\nid: C09\nsegment: accountant\ndue: 2027-01-08\nclaims:\n${claims}\n---\n${body}`);
const all = () => true;

describe("content", () => {
  it("passes when each claim stands in the text and its proof is there", () => {
    expect(wrongWith(piece("We tried it. It closed 3 months."), (p) => p === "docs/a.md")).toEqual([]);
  });
  it.each([
    ["a proof that isn't there", "It closed 3 months.", () => false, "no such proof"],
    ["a claim that isn't in the text", "It closed.", all, "isn't in the text"],
    ["a number outside the claims", "It closed 3 months and saved 12 hours.", all, "12"],
    ["a share outside the claims", "It closed 3 months. It is 95% right.", all, "95%"],
    ["a certificate we don't have", "It closed 3 months. We are SOC certified.", all, "certified"],
    ["customers we don't have", "It closed 3 months. Trusted by shops.", all, "trusted by"],
    ["somebody's address", "It closed 3 months. Write to ann@example.com.", all, "address"],
  ])("stops %s", (_, body, exists, why) => expect(wrongWith(piece(body), exists).join("\n")).toContain(why));
  it("a proof can't point out of the venture", () => expect(wrongWith(piece("It closed 3 months", "- It closed 3 months | ../secrets"), all)).toHaveLength(1));
  it("refuses a piece without claims, and one for a segment we don't have", () => {
    expect(() => piece("x", "")).toThrow();
    expect(() => readPiece("---\nid: C01\nsegment: banks\ndue: 2027-01-01\nclaims:\n- a | b\n---\na")).toThrow("segment");
  });
  it("an approval holds for the exact text", () => {
    expect(isApproved("2027-01-01,C01,abc\n", "C01", "abc")).toBe(true);
    for (const [id, p] of [["C01", "abd"], ["C02", "abc"], ["C01", ""]] as const) expect(isApproved("2027-01-01,C01,abc\n", id, p)).toBe(false);
  });
});

const person = (id: number, o: Partial<Person> = {}): Person => ({ id: `P${String(id).padStart(3, "0")}`, segment: "accountant", experiment: "E01", messages: 1, first_on: "2027-01-01", last_on: "2027-01-01", reached: "written", status: "open", minutes: 60, ...o });
const channels = (o: Partial<Channels> = {}): Channels => ({ baseline: 100, channels: [{ name: "letters", experiments: ["E01"], spent: 10 }, { name: "talks", experiments: ["E02"], spent: 0 }], ...o });
const costs = { currency: "USD", spent: null, hourly: 20 };

describe("the pipeline report", () => {
  const won = (n: number, o: Partial<Person> = {}) => Array.from({ length: n }, (_, i) => person(i + 1, { reached: "paying", ...o }));
  it("counts people where they stand, by segment, and those who said no apart", () => {
    const text = report("2027-01-04", [person(1), person(2, { reached: "talked" }), person(3, { status: "no" }), person(4, { segment: "retailer", messages: 0, reached: "listed" })], costs, channels(), []);
    expect(text).toContain("| accountant | 0 | 1 | 0 | 1 | 0 | 0 | 1 |");
    expect(text).toContain("| retailer | 1 | 0 | 0 | 0 | 0 | 0 | 0 |");
  });
  it("compares a channel's CAC with the baseline, with everybody's hours in it", () => {
    // 3 won and 1 who said no: 4 hours at 20, and 10 spent
    expect(report("d", [...won(3), person(9, { status: "no" })], costs, channels(), [])).toContain("| letters | 4 | 4.0 | 90.00 | 3 | 30.00 | beats the baseline |");
    expect(report("d", won(3), costs, channels({ baseline: 23 }), [])).toContain("doesn't beat the baseline");
  });
  it("says nothing about a channel with few customers, or with an unknown number", () => {
    expect(report("d", won(2), costs, channels(), [])).toContain("too few won to compare: 2");
    expect(report("d", won(3), { ...costs, hourly: null }, channels(), [])).toContain("| unknown | 3 | unknown | can't compare");
    expect(report("d", won(3), costs, channels({ baseline: null }), [])).toContain("can't compare");
  });
  it("refuses an experiment that belongs to no channel, or to two", () => {
    expect(() => report("d", [person(1, { experiment: "E07" })], costs, channels(), [])).toThrow("E07");
    expect(() => report("d", [], costs, { baseline: null, channels: [channels().channels[0]!, channels().channels[0]!] }, [])).toThrow("two channels");
  });
  it("shows a late piece, and says so when nobody is on the list", () => {
    const text = report("2027-01-10", [], costs, channels(), [{ id: "C01", segment: "accountant", due: "2027-01-08", state: "draft" }, { id: "C02", segment: "everyone", due: "2027-01-08", state: "approved" }]);
    expect(text).toContain("every number is zero");
    expect(text).toContain("| C01 | accountant | 2027-01-08, late | draft |");
    expect(text).toContain("| C02 | everyone | 2027-01-08 | approved |");
  });
});
