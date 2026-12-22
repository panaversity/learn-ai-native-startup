// Why: the model cannot know a shop's chart of accounts, so it must ask a tool.
// The data below is made up. No real business, no real customer.

import type { ToolDefinition } from "./types.ts";

export const lookupCategories: ToolDefinition = {
  name: "lookupCategories",
  description:
    "Return the chart of accounts for one business. Call it before you suggest a category.",
  input_schema: {
    type: "object",
    properties: {
      business: {
        type: "string",
        description: "The business name, as the bank line shows it",
      },
    },
    required: ["business"],
  },
};

const CHART_OF_ACCOUNTS: Record<string, string[]> = {
  "sample bakery": [
    "Cost of goods sold - Flour",
    "Cost of goods sold - Dairy",
    "Cost of goods sold - Packaging",
    "Rent",
    "Utilities",
    "Salaries",
    "Repairs and maintenance",
    "Insurance",
    "Advertising",
    "Software",
    "Bank charges",
    "Equipment (asset)",
    "Owner's money in or out",
    "Sales - Shop counter",
    // Why: a worker with no way to say "I don't know" has to guess.
    "Ask a person",
  ],
};

// Why: the loop runs the tool by name, so each tool needs one plain function.
export function runTool(name: string, input: Record<string, unknown>): string {
  if (name !== lookupCategories.name) {
    return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
  const business = String(input.business ?? "").trim().toLowerCase();
  const accounts = CHART_OF_ACCOUNTS[business] ?? [];
  return JSON.stringify({ business, accounts });
}
