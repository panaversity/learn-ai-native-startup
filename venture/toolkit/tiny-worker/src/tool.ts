// One tool for the venture: the model asks for it by name, and our code runs it.
// The data is made up: a bakery's chart of accounts, as Ledger Desk would read it.

import { z } from "zod";
import type { ToolSchema } from "./types.js";

export type Category = {
  code: string;
  name: string;
  type: "income" | "cost_of_goods" | "expense";
};

const BAKERY_CHART: Category[] = [
  { code: "4000", name: "Sales - bakery counter", type: "income" },
  { code: "5100", name: "Cost of goods sold - ingredients", type: "cost_of_goods" },
  { code: "5200", name: "Cost of goods sold - packaging", type: "cost_of_goods" },
  { code: "6100", name: "Utilities", type: "expense" },
  { code: "6200", name: "Rent", type: "expense" },
  { code: "6300", name: "Repairs and maintenance", type: "expense" },
];

// One schema gives us the TypeScript type, the runtime check and the JSON Schema we send.
export const lookupCategoriesInput = z.object({
  business: z.string().describe("The business name, for example Sunrise Bakery"),
});

// zod adds a "$schema" line to its JSON Schema; the API only needs the schema itself,
// so drop it and send the smallest payload that describes the tool.
const { $schema: _ignored, ...lookupCategoriesJsonSchema } = z.toJSONSchema(lookupCategoriesInput);

export const lookupCategoriesSchema: ToolSchema = {
  name: "lookupCategories",
  description:
    "Return the chart of accounts (category codes and names) for a business this toolkit knows. Use it before suggesting a category for a bank line.",
  input_schema: lookupCategoriesJsonSchema as Record<string, unknown>,
};

export function lookupCategories(rawInput: unknown): Category[] {
  // Validate what the model sent: a wrong tool input is a clear error, not a guess.
  const input = lookupCategoriesInput.parse(rawInput);
  // Only a made-up business exists, so an unknown name gets no rows instead of invented data.
  if (input.business !== "Sunrise Bakery") return [];
  return BAKERY_CHART;
}
