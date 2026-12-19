// The worker's one tool. The model can't see a shop's books, so it has to ask for them.
// All data here is MADE UP: a fictional kiryana shop, not a real customer.
// The chart of accounts is a teaching draft, not an accounting rule: a qualified
// accountant must check any chart of accounts a real customer relies on.
import type Anthropic from "@anthropic-ai/sdk";

export type Category = { code: string; name: string; kind: "expense" | "income" | "asset" | "liability" | "equity" };

// A fictional shop: "Demo Kiryana Store". Nothing here comes from a real business.
const DEMO_CHART_OF_ACCOUNTS: Category[] = [
  { code: "4000", name: "Sales - counter (cash)", kind: "income" },
  { code: "4010", name: "Sales - credit (udhaar) customers", kind: "income" },
  { code: "5000", name: "Purchases - stock for resale (flour, rice, ghee, pulses, sugar)", kind: "expense" },
  { code: "5010", name: "Purchases - packaged goods for resale", kind: "expense" },
  { code: "6000", name: "Shop rent", kind: "expense" },
  { code: "6010", name: "Electricity and gas bills", kind: "expense" },
  { code: "6020", name: "Wages - shop helper", kind: "expense" },
  { code: "6030", name: "Transport and delivery (rickshaw, loader)", kind: "expense" },
  { code: "6040", name: "Packaging (shoppers, paper bags)", kind: "expense" },
  { code: "6090", name: "Other shop expenses", kind: "expense" },
  { code: "1000", name: "Cash in drawer", kind: "asset" },
  { code: "1010", name: "Bank account", kind: "asset" },
  // Added 11 Dec 2026 on the founding partner's advice (decision log): without it, udhaar is only crossed out in a notebook.
  { code: "1100", name: "Customers owe us (udhaar receivables)", kind: "asset" },
  // Added 11 Dec 2026 on the founding partner's correction: card sales are recorded at the counter, so the bank settlement only clears this.
  { code: "1200", name: "Card money due from the POS company (card settlements)", kind: "asset" },
  { code: "2000", name: "Suppliers owed (payables)", kind: "liability" },
  // Added 11 Dec 2026 on the founding partner's advice: household spending is never a shop expense.
  { code: "3100", name: "Owner's drawings (money or goods taken for home)", kind: "equity" },
];

// What the model sees: a name that says what it does, a description that says WHEN
// to use it, and a typed input schema. A vague description ("looks things up") makes
// the model guess instead of calling the tool (see practice question 11).
export const lookupCategoriesTool: Anthropic.Tool = {
  name: "lookupCategories",
  description:
    "Returns this shop's chart of accounts (the categories its books use), each with a code, a name and a kind. " +
    "Call it before suggesting a category for any bank line, expense or receipt, because only codes from this list are valid.",
  input_schema: {
    type: "object",
    properties: {
      kind: {
        type: "string",
        enum: ["expense", "income", "asset", "liability", "equity", "all"],
        description: "Which kind of category to return. Use 'all' if unsure.",
      },
    },
    required: ["kind"],
    additionalProperties: false,
  },
  strict: true,
};

export function lookupCategories(input: { kind: Category["kind"] | "all" }): Category[] {
  if (input.kind === "all") return DEMO_CHART_OF_ACCOUNTS;
  return DEMO_CHART_OF_ACCOUNTS.filter((c) => c.kind === input.kind);
}

// One place that maps a tool name to the code that runs it. Unknown names are an error
// result for the model, never a crash, so the loop can carry on or stop cleanly.
export function runTool(name: string, input: unknown): { content: string; isError: boolean } {
  if (name === "lookupCategories") {
    const kind = (input as { kind?: unknown })?.kind;
    const allowed = ["expense", "income", "asset", "liability", "equity", "all"];
    if (typeof kind !== "string" || !allowed.includes(kind)) {
      return { content: `Invalid input: kind must be one of ${allowed.join(", ")}`, isError: true };
    }
    return { content: JSON.stringify(lookupCategories({ kind: kind as Category["kind"] | "all" })), isError: false };
  }
  return { content: `Unknown tool: ${name}`, isError: true };
}
