// Why: a scripted model and a kill switch. Durable Objects in these tests run in the same isolate as the test,
// so this survives a killed object.

// The CloseBook worker's plan: what the scripted model does after each tool result.
export type Step = { text: string } | { tool: string; input: unknown | ((lastResult: string, message: string) => unknown) };
type Options = { killAfterPosting?: boolean; failAfterPosting?: boolean; approvalMs?: number; reminderMs?: number; firstModelDown?: boolean };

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
  prompt: "",
  headers: {} as Record<string, unknown>,
  answerChars: 0,
  /** The most messages ever being worked on at the same time. */
  atOnce: 0,
};

export function resetPlan(steps: Step[], options: Options = {}) {
  Object.assign(plan, { steps, byMessage: null, whilePosting: null, options, kills: 0, modelCalls: 0, toolResults: [], promptChars: 0, prompt: "", headers: {}, answerChars: 0, atOnce: 0 });
}

/** What the scripted dreamer was shown, and what it says. */
export const dreams = { shown: [] as string[], says: (_shown: string): string => "[]" };
