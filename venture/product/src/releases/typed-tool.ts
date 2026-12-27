// Step 44: a typed tool.
// A repeated model activity turned into plain code with a typed input and
// output. It calls no model: the same input always gives the same output, and
// it needs no caller and no dependency. It is shaped like the one tool
// registry (name, description, Zod input and output, annotations, action,
// handle), so the worker and the MCP server can register it without a second
// definition. The example is date arithmetic, a thing models get wrong and
// code gets right.

import { z } from "zod";
import type { Caller } from "../core/context.js";
import type { ToolDefinition, ToolDeps } from "../tools/registry.js";

export const weekdaySchema = z.enum(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
export type Weekday = z.infer<typeof weekdaySchema>;

const weekdayNames: readonly Weekday[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const addDaysInputSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
    days: z.number().int().min(-36_500).max(36_500),
  })
  .strict();
export type AddDaysInput = z.infer<typeof addDaysInputSchema>;

export const addDaysOutputSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    weekday: weekdaySchema,
  })
  .strict();
export type AddDaysOutput = z.infer<typeof addDaysOutputSchema>;

const DAY_MS = 86_400_000;

/**
 * Add days to a calendar date in UTC, across leap years and month ends.
 * Pure: no model, no clock, no store.
 */
export function addDays(input: AddDaysInput): AddDaysOutput {
  const { date, days } = addDaysInputSchema.parse(input);
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const base = new Date(0);
  base.setUTCFullYear(year, month - 1, day);
  base.setUTCHours(0, 0, 0, 0);
  // 2026-02-30 rolls over to March in Date: refuse it instead of returning a different date.
  if (base.getUTCFullYear() !== year || base.getUTCMonth() !== month - 1 || base.getUTCDate() !== day) {
    throw new RangeError(`${date} is not a real calendar date.`);
  }
  const result = new Date(base.getTime() + days * DAY_MS);
  const resultYear = result.getUTCFullYear();
  if (resultYear < 0 || resultYear > 9999) {
    throw new RangeError("The result is outside the supported years 0000 to 9999.");
  }
  return addDaysOutputSchema.parse({
    date: result.toISOString().slice(0, 10),
    weekday: weekdayNames[result.getUTCDay()],
  });
}

/**
 * The same computation as a registry tool. `satisfies ToolDefinition` proves
 * the shape; the handle ignores the caller and the dependencies, which is the
 * point of a typed tool.
 */
export const addDaysTool = {
  name: "add_days",
  description:
    "Add a whole number of days to a calendar date and return the new date and its weekday. Use it for due dates and statement periods instead of counting days yourself. It is exact code: it never guesses and never calls a model.",
  input: addDaysInputSchema,
  output: addDaysOutputSchema,
  annotations: { readOnlyHint: true, destructiveHint: false },
  action: "read_books",
  async handle(_caller: Caller, input: unknown, _deps: ToolDeps): Promise<AddDaysOutput> {
    return addDays(addDaysInputSchema.parse(input));
  },
} satisfies ToolDefinition;
