// The agent loop, by hand. Each turn: send the conversation and the tool list to the
// model; if it asks for a tool, run it and send the result back; stop when it answers
// or when a cap that THIS CODE enforces is reached. The model never decides when to stop
// spending: the caps do.
import type Anthropic from "@anthropic-ai/sdk";
import { callCostUsd } from "./cost.js";
import { lookupCategoriesTool, runTool } from "./tools.js";

// The one thing that talks to the model. Real runs pass the SDK; tests pass a function
// that replays recorded answers, so tests need no key and cost nothing.
export type CallModel = (params: Anthropic.MessageCreateParamsNonStreaming) => Promise<Anthropic.Message>;

export type TraceEntry = {
  turn: number;
  model: string;
  stopReason: string | null;
  toolsRequested: { name: string; input: unknown }[];
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  ms: number;
};

export type RunResult = {
  stoppedBecause: "answered" | "turn_cap" | "dollar_cap" | "unexpected_stop";
  answer: string | null;
  turns: number;
  totalCostUsd: number;
  trace: TraceEntry[];
};

export type RunOptions = {
  task: string;
  callModel: CallModel;
  model?: string;
  maxTurns?: number; // turn cap: five, from the step brief
  maxCostUsd?: number; // dollar cap: five cents, from the step brief
  maxTokens?: number; // per call; default 4000. Lower it for free tiers that cap output tokens per minute (Groq Qwen: 1,000)
};

// v2 (11 Dec 2026, step 6 run 1): the founder chose to fix the instructions after both models missed her bar.
// v1 said "if none fits, suggest Other shop expenses" and never mentioned ASK or drawings, which pushed household
// spending into 6090. Each rule below is general (not written for one test case) and comes from the founding
// partner's answers of 11 Dec 2026. A draft until a qualified accountant checks it.
const SYSTEM_PROMPT =
  "You are a bookkeeping assistant for a small kiryana (grocery) shop. You only suggest; the owner decides. " +
  "Before suggesting a category, look up the shop's categories with the tool, asking for kind 'all' so you see every account. " +
  "Rules: (1) Money going out (DR) is never a sale, and money coming in (CR) is never an expense. " +
  "(2) Moving the shop's own money between the cash drawer and the bank is not income or expense: use the cash or bank account. " +
  "(3) Household or family spending (school fees, home costs) is the owner's drawings, never a shop expense. " +
  "(4) If the line does not say what the money was for, or it could be for the shop or for home, or it could be a new sale " +
  "or an old udhaar being paid back, answer ASK: asking the owner is better than a wrong entry. " +
  "(5) Never choose 'Other shop expenses' just because nothing else fits; if you are not sure, answer ASK. " +
  "Answer with exactly one category by code and name, or ASK, and say why in one or two sentences.";

export async function runWorker(opts: RunOptions): Promise<RunResult> {
  const model = opts.model ?? "claude-opus-5-5";
  const maxTurns = opts.maxTurns ?? 5;
  const maxCostUsd = opts.maxCostUsd ?? 0.05;

  // The whole conversation. It is resent every turn, which is why input tokens grow.
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: opts.task }];
  const trace: TraceEntry[] = [];
  let totalCostUsd = 0;

  for (let turn = 1; turn <= maxTurns; turn++) {
    const started = Date.now();
    const response = await opts.callModel({
      model,
      max_tokens: opts.maxTokens ?? 4000,
      system: SYSTEM_PROMPT,
      tools: [lookupCategoriesTool],
      output_config: { effort: "low" }, // a small task: less thinking, fewer tokens
      messages,
    });

    const costUsd = callCostUsd(model, response.usage.input_tokens, response.usage.output_tokens);
    totalCostUsd += costUsd;
    const toolCalls = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
    trace.push({
      turn,
      model,
      stopReason: response.stop_reason,
      toolsRequested: toolCalls.map((t) => ({ name: t.name, input: t.input })),
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      costUsd,
      ms: Date.now() - started,
    });

    // 1. The model answered: we are done.
    if (response.stop_reason === "end_turn") {
      const answer = response.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("\n");
      return { stoppedBecause: "answered", answer, turns: turn, totalCostUsd, trace };
    }

    // 2. Anything other than a tool request (max_tokens, refusal...) is not an answer.
    //    Stop and say so rather than pretend.
    if (response.stop_reason !== "tool_use") {
      return { stoppedBecause: "unexpected_stop", answer: null, turns: turn, totalCostUsd, trace };
    }

    // 3. Dollar cap, checked after every call: the money is already spent, so stop
    //    before asking for more.
    if (totalCostUsd >= maxCostUsd) {
      return { stoppedBecause: "dollar_cap", answer: null, turns: turn, totalCostUsd, trace };
    }

    // 4. The model wants tools: keep its turn in the conversation, run every tool it
    //    asked for, and send ALL results back in ONE user message.
    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = toolCalls.map((call) => {
      const out = runTool(call.name, call.input);
      return { type: "tool_result", tool_use_id: call.id, content: out.content, is_error: out.isError };
    });
    messages.push({ role: "user", content: results });
  }

  // 5. Turn cap: the model kept asking for tools and never answered.
  return { stoppedBecause: "turn_cap", answer: null, turns: maxTurns, totalCostUsd, trace };
}
