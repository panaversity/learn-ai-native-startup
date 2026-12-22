import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { resetScript, script } from "./script.ts";
import { suppliesSpend } from "../src/purchases.ts";

const until = async (done: () => Promise<boolean>, ms: number) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await done().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
};

const askTool = { callTool: { month: "2026-11" } };
const answer = { text: "Supplies came to 184.50 USD in November 2026." };

describe.each([
  ["Pi Durable", () => env.PI_WORKER],
  ["OpenAI Agents SDK", () => env.SDK_WORKER],
] as const)("%s", (foundation, namespace) => {
  const shop = (name = "demo-bakery") => namespace().get(namespace().idFromName(name));

  it("answers from the tool", async () => {
    resetScript([askTool, answer]);
    expect(await shop().ask("What did we spend on supplies in November 2026?", "op-1")).toEqual({ status: "answered", text: answer.text });
    expect(script.toolRuns).toBe(1);
    expect(script.toolResults.join()).toContain("184.50 USD");
  });

  it("uses its own shop's records", async () => {
    resetScript([askTool, { text: "done" }]);
    await shop("demo-grocery").ask("Supplies in November 2026?", "op-2");
    expect(script.toolResults.join()).toContain("95.25 USD");
  });

  it("refuses a question outside its job, without the tool", async () => {
    const refusal = "I can only answer what this shop spent on supplies in a month.";
    resetScript([{ text: refusal }]);
    expect(await shop().ask("Should I pay my tax early?", "op-3")).toEqual({ status: "answered", text: refusal });
    expect(script.toolRuns).toBe(0);
  });

  it.each([
    ["another shop", { month: "2026-11", shop: "demo-grocery" }],
    ["a month that isn't one", { month: "2026-13" }],
  ])("refuses a tool input with %s", async (_name, input) => {
    resetScript([{ callTool: input }, { text: "I couldn't look that up." }]);
    await shop().ask("Supplies?", "op-4");
    expect(script.toolRuns).toBe(0);
    expect(script.toolResults.join()).not.toMatch(/184\.50|95\.25/);
  });

  it.each(["tool", "model"] as const)("survives being killed during the %s call", async (moment) => {
    resetScript([askTool, answer], moment);
    const operation = `op-kill-${moment}`;
    // The caller loses its connection. It never asks again.
    await shop().ask("What did we spend on supplies in November 2026?", operation).catch(() => {});
    expect(script.kills).toBe(1);
    const finished = await until(async () => (await shop().result(operation))?.status === "answered", 8_000);
    expect(finished, `${foundation} finished the job after the kill`).toBe(true);
    expect((await shop().result(operation))?.text).toBe(answer.text);
  });
});

describe("supplies spending, in code", () => {
  it("adds up supplies only, for one shop and one month", () => {
    expect(suppliesSpend("demo-bakery", "2026-11")).toBe("Supplies in 2026-11: 184.50 USD, from 3 purchases.");
  });
  it("doesn't report a month without records as zero", () => {
    expect(suppliesSpend("demo-bakery", "2026-09")).toBe("There are no purchase records for 2026-09.");
  });
  it("says zero when there are records but no supplies", () => {
    expect(suppliesSpend("demo-toyshop", "2026-11")).toBe("Supplies in 2026-11: 0.00 USD, from 0 purchases.");
  });
});
