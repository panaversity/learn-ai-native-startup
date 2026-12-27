// Step 44: the typed tool.
// Date arithmetic as plain code with a typed input and output: no model, no
// caller, no dependency, and the same shape as the one tool registry.

import { describe, expect, it } from "vitest";
import type { Caller } from "../../src/core/context.js";
import type { ToolDeps } from "../../src/tools/registry.js";
import {
  addDays,
  addDaysInputSchema,
  addDaysOutputSchema,
  addDaysTool,
} from "../../src/releases/typed-tool.js";

describe("add_days, a typed tool", () => {
  it("adds days exactly across leap years, month ends and year ends", () => {
    expect(addDays({ date: "2024-02-28", days: 1 })).toEqual({ date: "2024-02-29", weekday: "Thursday" });
    expect(addDays({ date: "2023-02-28", days: 1 })).toEqual({ date: "2023-03-01", weekday: "Wednesday" });
    expect(addDays({ date: "2024-12-31", days: 1 })).toEqual({ date: "2025-01-01", weekday: "Wednesday" });
    expect(addDays({ date: "2024-03-01", days: -1 })).toEqual({ date: "2024-02-29", weekday: "Thursday" });
    expect(addDays({ date: "2026-12-21", days: 0 })).toEqual({ date: "2026-12-21", weekday: "Monday" });
  });

  it("is deterministic: the same input always gives the same output", () => {
    const input = { date: "2026-01-31", days: 28 } as const;
    expect(addDays(input)).toEqual(addDays(input));
    expect(addDays(input).date).toBe("2026-02-28");
  });

  it("refuses an impossible date, a non-integer and an extra field", () => {
    expect(() => addDays({ date: "2026-02-30", days: 1 })).toThrow(RangeError);
    expect(() => addDaysInputSchema.parse({ date: "2026-01-01", days: 1.5 })).toThrow();
    expect(() => addDaysInputSchema.parse({ date: "2026-01-01", days: 1, companyId: "company-b" })).toThrow();
    expect(() => addDays({ date: "2026-13-01", days: 1 })).toThrow(RangeError);
  });

  it("is shaped like the one tool registry, so both faces register it once", () => {
    expect(addDaysTool.name).toBe("add_days");
    expect(addDaysTool.input).toBe(addDaysInputSchema);
    expect(addDaysTool.output).toBe(addDaysOutputSchema);
    expect(addDaysTool.annotations).toEqual({ readOnlyHint: true, destructiveHint: false });
    expect(addDaysTool.action).toBe("read_books");
    expect(addDaysOutputSchema.parse({ date: "2026-12-21", weekday: "Monday" })).toEqual({
      date: "2026-12-21",
      weekday: "Monday",
    });
  });

  it("calls no model and needs no caller or dependency: it computes from its input alone", async () => {
    const untouchable = (what: string) =>
      new Proxy(
        {},
        {
          get() {
            throw new Error(`the typed tool reached for ${what}`);
          },
        },
      );
    const caller = untouchable("the caller") as Caller;
    const deps = untouchable("a dependency") as ToolDeps;

    const result = await addDaysTool.handle(caller, { date: "2024-02-28", days: 1 }, deps);
    expect(result).toEqual({ date: "2024-02-29", weekday: "Thursday" });
  });
});
