// Why: a message to a real person can't be taken back, and a person's details in Git can't either.
import { describe, expect, it } from "vitest";
import { due, funnel, inWords, MOST, PER_BATCH, type Person, readTracker, SEGMENTS, textFor } from "../../outreach/outreach.ts";
import templates from "../../outreach/templates.md?raw";
import real from "../../outreach/tracker.csv?raw";

const HEAD = "id,segment,experiment,messages,first_on,last_on,reached,status,minutes\n";
const p = (over: Partial<Person>): Person => ({ id: "P001", segment: "accountant", experiment: "E01", messages: 1, first_on: "2026-12-01", last_on: "2026-12-01", reached: "written", status: "open", minutes: 5, ...over });

describe("who is due", () => {
  it("at most two follow-ups, with days between them", () => {
    expect(due([p({ messages: 0, first_on: "", last_on: "", reached: "listed" })], "2026-12-01")).toHaveLength(1);
    expect(due([p({})], "2026-12-04")).toHaveLength(0);
    expect(due([p({})], "2026-12-05")).toHaveLength(1);
    expect(due([p({ messages: 2 })], "2026-12-10")).toHaveLength(0);
    expect(due([p({ messages: 2 })], "2026-12-11")).toHaveLength(1);
    expect(due([p({ messages: MOST })], "2027-12-11")).toHaveLength(0);
  });
  it("nobody who answered, said no or asked us to stop, ever", () => {
    for (const over of [{ reached: "replied" }, { reached: "paying" }, { status: "no" }, { status: "stop" }] as Partial<Person>[]) expect(due([p(over)], "2027-12-01")).toEqual([]);
  });
  it("no more than a person can read with care", () => {
    expect(due(Array.from({ length: 30 }, (_, i) => p({ id: `P${String(i).padStart(3, "0")}` })), "2027-01-01")).toHaveLength(PER_BATCH);
  });
});

describe("the tracker", () => {
  it("the one in Git can be read", () => expect(() => readTracker(real)).not.toThrow());
  it("takes no name, address or number, and doesn't repeat what it refused", () => {
    const good = "P001,accountant,E01,1,2026-12-01,2026-12-01,written,open,5";
    expect(readTracker(HEAD + good)).toHaveLength(1);
    for (const bad of [good.replace("P001", "Olive Made-up"), good.replace("accountant", "olive@example.com"), `${good},call 0300 0000000`, good.replace("written", "liked us"), good.replace(",1,", ",4,"), good.replace(",1,", ",0,")]) {
      let said = "";
      try { readTracker(HEAD + bad); } catch (e) { said = (e as Error).message; }
      expect(said).toMatch(/^Line 2/);
      expect(said).not.toMatch(/Olive|olive|0300|liked/);
    }
    expect(() => readTracker(HEAD + `${good}\n${good}`)).toThrow("twice");
    expect(() => readTracker(HEAD.replace("minutes", "minutes,email") + good)).toThrow("columns");
  });
});

describe("the texts", () => {
  it("there is one for every message we may send, and each first and second one offers a way out", () => {
    for (const segment of SEGMENTS) for (let messages = 0; messages < MOST; messages++) {
      const text = textFor(templates, p({ segment, messages }));
      expect(text).toContain("[name]");
      expect(text).toContain("[your name, company, address]");
      if (messages < MOST - 1) expect(text).toMatch(/won't write again|rather not hear/);
    }
  });
});

describe("the funnel", () => {
  const people = [p({ id: "P001", reached: "paying", minutes: 180 }), p({ id: "P002", reached: "talked", minutes: 60 }), p({ id: "P003" }), p({ id: "P004", messages: 0, reached: "listed", minutes: 55 })];
  it("counts everybody who came at least that far, and our own hours", () => {
    const f = funnel(people, { currency: "USD", spent: 40, hourly: 30 });
    expect(f.steps.map((s) => s.people)).toEqual([4, 3, 2, 2, 1, 1]);
    expect(f).toMatchObject({ minutes: 300, won: 1, cost: 190, cac: 190 });
    expect(inWords(f, "USD")).toContain("**CAC:** 190.00 USD: 190.00 divided by 1");
  });
  it("without a price for our hours, or without a customer, there is no CAC. It is never zero", () => {
    expect(funnel(people, { currency: "USD", spent: 0, hourly: null }).cac).toBeNull();
    const none = funnel(people.slice(1), { currency: "USD", spent: 40, hourly: 30 });
    expect(none.cac).toBeNull();
    expect(inWords(none, "USD")).toContain("nobody pays");
  });
});
