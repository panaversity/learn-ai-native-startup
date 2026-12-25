// Why: what both workers share, so the comparison is about the foundation and nothing else.

export type Outcome = { status: "answered"; text: string } | { status: "unanswered"; reason: string };

export const TOOL_NAME = "supplies_spend";
export const TOOL_DESCRIPTION = "What this shop spent on supplies in one month. Read-only.";
export const MAX_MODEL_CALLS = 4;

export const INSTRUCTIONS = `You answer one kind of question for one shop: what it spent on supplies in a given month.

- Get the amount from ${TOOL_NAME}. Never state an amount from anywhere else.
- If there are no records for the month, say so. That isn't the same as zero.
- If the question is about anything else, don't use the tool. Say that you can only answer what this shop spent on supplies in a month.
- Answer in one or two plain sentences.`;
