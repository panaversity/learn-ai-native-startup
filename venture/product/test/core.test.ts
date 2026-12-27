import { describe, expect, it } from "vitest";
import { can, ROLE_ACTIONS } from "../src/core/roles.js";
import { addMoney, formatMoney, money, MoneyError } from "../src/core/money.js";

describe("the one role table", () => {
  it("lets a viewer read but not approve or post", () => {
    expect(can("viewer", "read_books")).toBe(true);
    expect(can("viewer", "approve_close")).toBe(false);
    expect(can("viewer", "post_entries")).toBe(false);
  });

  it("lets a reviewer approve, but not invite or change settings", () => {
    expect(can("reviewer", "approve_close")).toBe(true);
    expect(can("reviewer", "invite_member")).toBe(false);
  });

  it("lets an owner do everything a reviewer can, and invite", () => {
    for (const action of ROLE_ACTIONS.reviewer) expect(can("owner", action)).toBe(true);
    expect(can("owner", "invite_member")).toBe(true);
  });
});

describe("money as an exact decimal", () => {
  it("parses and adds exactly (no floating point)", () => {
    const sum = addMoney(money("4250.10", "PKR"), money("0.20", "PKR"));
    expect(formatMoney(sum)).toBe("PKR 4250.30");
  });

  it("refuses to add two currencies", () => {
    expect(() => addMoney(money("1.00", "PKR"), money("1.00", "USD"))).toThrow(MoneyError);
  });

  it("refuses more than two decimal places", () => {
    expect(() => money("1.001", "PKR")).toThrow(MoneyError);
  });
});
