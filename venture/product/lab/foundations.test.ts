import { env as anyEnv } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import { resetScript, script } from "./script.ts";
import { MAX_MODEL_CALLS } from "./job.ts";
import { suppliesSpend } from "./purchases.ts";

const env = anyEnv as unknown as LabEnv;

const until = async (done: () => boolean, ms: number) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (done()) return true;
    await new Promise((r) => setTimeout(r, 50));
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

  it("treats one operation ID as one question", async () => {
    resetScript([askTool, answer]);
    const both = [await shop().ask("Supplies in November 2026?", "op-5"), await shop().ask("Supplies in November 2026?", "op-5")];
    expect(both[1]).toEqual(both[0]);
    expect(script.toolRuns).toBe(1);
  });

  it("stops a model that keeps calling the tool", async () => {
    resetScript(Array.from({ length: 20 }, () => askTool));
    expect(await shop().ask("Supplies?", "op-6")).toEqual({ status: "unanswered", reason: "turn_limit" });
    expect(script.modelCalls).toBe(MAX_MODEL_CALLS);
  });

  // The SDK is expected to fail here: it keeps nothing, and we added nothing. If a new
  // version makes it pass, `fails` turns red and the foundation memo needs another look.
  const survives = foundation === "Pi Durable" ? it : it.fails;
  survives.each([
    ["tool", 2],
    ["model", 3],
  ] as const)("survives being killed during the %s call", async (moment, modelCallsToFinish) => {
    resetScript([askTool, answer], moment);
    const operation = `op-kill-${moment}`;
    // The caller loses its connection, and never asks again.
    await shop().ask("What did we spend on supplies in November 2026?", operation).catch(() => {});
    if (foundation === "Pi Durable") expect(script.kills).toBe(1);
    else if (script.kills !== 1) return; // passing here makes `fails` red, so a missed kill is noticed
    // Nobody touches the object here. It has to wake up and carry on by itself.
    expect(await until(() => script.modelCalls === modelCallsToFinish, 6_000), "it carried on by itself").toBe(true);
    expect(await shop().result(operation)).toEqual({ status: "answered", text: answer.text });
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
