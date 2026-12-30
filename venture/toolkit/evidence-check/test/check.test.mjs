// All fixtures are SYNTHETIC. No real interview is ever used in a test.
import { describe, expect, it } from "vitest";
import { checkEvidence, findPersonalDetails, stopLine } from "../check.mjs";

describe("personal details", () => {
  it("flags a Pakistani mobile, a CNIC and an email", () => {
    expect(findPersonalDetails("call 0300-1234567").length).toBe(1);
    expect(findPersonalDetails("+923001234567").length).toBe(1);
    expect(findPersonalDetails("CNIC 42101-1234567-1").length).toBe(1);
    expect(findPersonalDetails("me@example.com").length).toBe(1);
  });
  it("does not flag amounts or dates", () => {
    expect(findPersonalDetails("Rs 30,000 to 50,000 on 2026-12-15, Rs 500 a month")).toEqual([]);
  });
});

describe("evidence folder", () => {
  it("a clean folder: files and tracker match, nothing flagged", () => {
    const r = checkEvidence("test/fixtures/good");
    expect(r.problems).toEqual([]);
    expect(r.interviews).toBe(2);
  });
  it("flags a phone number and a tracker row with no file", () => {
    const r = checkEvidence("test/fixtures/leaky");
    expect(r.problems.some((p) => p.includes("mobile number"))).toBe(true);
    expect(r.problems.some((p) => p.includes("INT-02"))).toBe(true);
  });
});

describe("stop line", () => {
  const owner = (send, pay, independent = "yes") => ({
    role: "owner", independent, after_pitch_would_send_entries: send, after_pitch_would_pay_500_after_free_month: pay,
  });
  it("is not decided before five independent owners", () => {
    expect(stopLine([owner("yes", "yes")]).verdict).toMatch(/NOT DECIDED/);
  });
  it("does not count the founding partner or other insiders", () => {
    const s = stopLine([owner("yes", "yes", "no"), owner("yes", "yes"), owner("yes", "no"), owner("yes", "no"), owner("no", "no")]);
    expect(s.independentOwners).toBe(4);
    expect(s.verdict).toMatch(/NOT DECIDED/);
  });
  it("crosses the line when fewer than 3 of 5 would send entries", () => {
    const s = stopLine([owner("yes", "yes"), owner("yes", "no"), owner("no", "no"), owner("maybe", "no"), owner("no", "no")]);
    expect(s.verdict).toMatch(/STOP LINE CROSSED/);
  });
  it("crosses the line when nobody would pay", () => {
    const s = stopLine([owner("yes", "no"), owner("yes", "no"), owner("yes", "maybe"), owner("yes", "no"), owner("no", "no")]);
    expect(s.verdict).toMatch(/STOP LINE CROSSED/);
  });
  it("holds when 3 of 5 would send and one would pay, and says it's stated, not shown", () => {
    const s = stopLine([owner("yes", "yes"), owner("yes", "no"), owner("yes", "no"), owner("no", "no"), owner("no", "no")]);
    expect(s.verdict).toMatch(/NOT CROSSED.*stated, not shown/);
  });
});
