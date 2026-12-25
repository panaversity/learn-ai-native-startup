// Why: find_double_payments is a plain function. Each line of its spec, docs/typed-tools/find-double-payments.md, is a case here.
import { describe, expect, it } from "vitest";
import { doublePayments } from "../../src/tools/doubles.ts";
import { connect } from "../mcp/connect.ts";
import { plan, resetPlan } from "../script.ts";
import { demoShop, line, seed } from "../seed.ts";

const NOV = "2026-11";
const pay = (id: string, day: string, amount: string, text: string) => line(id, day, "out", amount, text);
const pairs = (...l: ReturnType<typeof line>[]) => doublePayments(l, NOV).map((d) => `${d.first.bankId}-${d.second.bankId}`);

describe("the function", () => {
  it.each([
    ["the same payee and amount, two days apart", [pay("a", "2026-11-03", "120.00", "FLOUR CO"), pay("b", "2026-11-05", "120.00", "Flour Co.")], ["a-b"]],
    ["seven days apart still counts", [pay("a", "2026-11-03", "120.00", "FLOUR CO"), pay("b", "2026-11-10", "120.00", "FLOUR CO")], ["a-b"]],
    ["eight days don't", [pay("a", "2026-11-03", "120.00", "FLOUR CO"), pay("b", "2026-11-11", "120.00", "FLOUR CO")], []],
    ["over the start of the month", [pay("a", "2026-10-30", "120.00", "FLOUR CO"), pay("b", "2026-11-02", "120.00", "FLOUR CO")], ["a-b"]],
    ["both in the month before: not this month's question", [pay("a", "2026-10-28", "120.00", "FLOUR CO"), pay("b", "2026-10-30", "120.00", "FLOUR CO")], []],
    ["another amount", [pay("a", "2026-11-03", "120.00", "FLOUR CO"), pay("b", "2026-11-05", "120.01", "FLOUR CO")], []],
    ["another payee", [pay("a", "2026-11-03", "120.00", "FLOUR CO"), pay("b", "2026-11-05", "120.00", "SUGAR CO")], []],
    ["two invoices of one amount are two bills", [pay("a", "2026-11-03", "120.00", "FLOUR CO INV-881"), pay("b", "2026-11-05", "120.00", "FLOUR CO INV-882")], []],
    ["one invoice, paid twice", [pay("a", "2026-11-03", "120.00", "FLOUR CO INV-881"), pay("b", "2026-11-05", "120.00", "FLOUR CO INV-881")], ["a-b"]],
    ["sent back since", [pay("a", "2026-11-03", "120.00", "FLOUR CO"), pay("b", "2026-11-05", "120.00", "FLOUR CO"), line("c", "2026-11-09", "in", "120.00", "REFUND FLOUR CO")], []],
    ["money coming in twice isn't a payment", [line("a", "2026-11-03", "in", "120.00", "CARD SALES"), line("b", "2026-11-05", "in", "120.00", "CARD SALES")], []],
    ["a text of numbers only names nobody", [pay("a", "2026-11-03", "120.00", "00123"), pay("b", "2026-11-05", "120.00", "00123")], []],
    ["three times: each is shown beside the one before", [pay("a", "2026-11-03", "9.00", "PARKING"), pay("b", "2026-11-04", "9.00", "PARKING"), pay("c", "2026-11-05", "9.00", "PARKING")], ["a-b", "b-c"]],
  ])("%s", (_, lines, want) => { expect(pairs(...lines)).toEqual(want); });
});

it("the tool answers from the books without a model, for the owner, and says when it can't", async () => {
  const shop = await seed(demoShop("native-neon", { lines: [pay("p1", "2026-11-03", "120.00", "FLOUR CO"), pay("p2", "2026-11-05", "120.00", "FLOUR CO")] }));
  resetPlan([]);
  const owner = await connect(shop.companyId, "olive");
  const out = await owner.call("find_double_payments", { period: NOV });
  expect(out.data).toMatchObject({ looked: 2, doubles: [{ first: { bankId: "p1" }, second: { bankId: "p2" }, daysApart: 2, sameNumber: null }] });
  expect(out.text).toContain("Don't call it a mistake");
  expect((await owner.call("find_double_payments", { period: "2026-08" })).text).toContain("I can't say");
  expect((await (await connect(shop.companyId, "vic")).call("find_double_payments", { period: NOV })).isError).toBe(true);
  expect(plan.modelCalls).toBe(0);
});
