// Why: a scripted model and a kill switch, shared by both workers. Durable Objects
// in these tests run in the same isolate as the test, so this survives a killed object.

export type Turn = { text: string } | { callTool: unknown };
export type ToolSeen = { shop: string; result: string };

export const script = {
  /** What the model says, by the number of tool results it has already seen. */
  turns: [] as Turn[],
  killDuring: null as "tool" | "model" | null,
  kills: 0,
  modelCalls: 0,
  toolRuns: 0,
  toolResults: [] as string[],
};

export function resetScript(turns: Turn[], killDuring: typeof script.killDuring = null) {
  Object.assign(script, { turns, killDuring, kills: 0, modelCalls: 0, toolRuns: 0, toolResults: [] });
}

/** Kills the object once, at the named moment, and never returns: a crash doesn't. */
export async function maybeKill(at: "tool" | "model", ctx: DurableObjectState) {
  if (script.killDuring !== at || script.kills > 0) return;
  script.kills += 1;
  // What the harness has already saved must reach the disk, as in a real crash a moment later.
  await ctx.storage.sync();
  ctx.abort("killed by the test");
  await new Promise(() => {});
}

// The CloseBook worker's plan: what the scripted model does after each tool result.
export type Step = { text: string } | { tool: string; input: unknown | ((lastResult: string, message: string) => unknown) };
type Options = { killAfterPosting?: boolean; failAfterPosting?: boolean; approvalMs?: number; reminderMs?: number };

export const plan = {
  steps: [] as Step[],
  byMessage: null as ((message: string) => Step[]) | null,
  options: {} as Options,
  /** Runs in the middle of a posting. */
  whilePosting: null as (() => Promise<unknown>) | null,
  kills: 0,
  modelCalls: 0,
  toolResults: [] as string[],
  promptChars: 0,
  answerChars: 0,
  /** The most messages ever being worked on at the same time. */
  atOnce: 0,
};

export function resetPlan(steps: Step[], options: Options = {}) {
  Object.assign(plan, { steps, byMessage: null, whilePosting: null, options, kills: 0, modelCalls: 0, toolResults: [], promptChars: 0, answerChars: 0, atOnce: 0 });
}
