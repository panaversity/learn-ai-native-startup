// Why: this is the smallest true AI Worker. A model call in a loop, one tool,
// two caps the code enforces, and a trace of every call.

import { costUsd, type Price } from "./price.ts";
import { lookupCategories, runTool } from "./tool.ts";
import type {
  Message,
  ModelCall,
  TextBlock,
  ToolDefinition,
  ToolRequest,
} from "./types.ts";

export const DEFAULT_LIMITS = { maxTurns: 5, maxCostUsd: 0.05 };

// Why: "incomplete" is a reply that was cut off or refused. It is never an answer.
export type StopReason = "answer" | "turn_cap" | "cost_cap" | "incomplete";

export type TraceStep = {
  call: number;
  at: string;
  ms: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  stopReason: string;
  tools: { name: string; input: Record<string, unknown> }[];
};

export type LoopResult = {
  stopReason: StopReason;
  answer: string;
  trace: TraceStep[];
  totalCostUsd: number;
  toolCalls: number;
};

export async function runLoop(options: {
  callModel: ModelCall;
  task: string;
  limits?: { maxTurns: number; maxCostUsd: number };
  price?: Price;
}): Promise<LoopResult> {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const tools: ToolDefinition[] = [lookupCategories];

  const messages: Message[] = [{ role: "user", content: options.task }];
  const trace: TraceStep[] = [];
  let totalCostUsd = 0;
  let toolCalls = 0;
  let answer = "";

  for (let turn = 1; turn <= limits.maxTurns; turn++) {
    const startedAt = Date.now();
    const response = await options.callModel(messages, tools);
    const callCost = costUsd(response.usage, options.price);
    totalCostUsd = Math.round((totalCostUsd + callCost) * 1_000_000) / 1_000_000;

    const toolRequests = response.content.filter(
      (block): block is ToolRequest => block.type === "tool_use",
    );
    answer = response.content
      .filter((block): block is TextBlock => block.type === "text")
      .map((block) => block.text)
      .join(" ")
      .trim();

    trace.push({
      call: turn,
      at: new Date(startedAt).toISOString(),
      ms: Date.now() - startedAt,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      costUsd: callCost,
      stopReason: response.stop_reason,
      tools: toolRequests.map(({ name, input }) => ({ name, input })),
    });

    if (response.stop_reason === "end_turn" && answer) {
      return { stopReason: "answer", answer, trace, totalCostUsd, toolCalls };
    }

    // Why: "max_tokens", "refusal" or an empty reply must not look like an answer.
    if (response.stop_reason !== "tool_use" || toolRequests.length === 0) {
      return { stopReason: "incomplete", answer, trace, totalCostUsd, toolCalls };
    }

    // Why: the model may ask for several tools at once. The API rejects the next
    // call unless every request gets its own result, all in one message.
    messages.push({ role: "assistant", content: response.content });
    messages.push({
      role: "user",
      content: toolRequests.map((request) => ({
        type: "tool_result",
        tool_use_id: request.id,
        content: runTool(request.name, request.input),
      })),
    });
    toolCalls += toolRequests.length;

    // Why: a confused loop can keep asking. The dollar cap stops it mid-run.
    if (totalCostUsd >= limits.maxCostUsd) {
      return { stopReason: "cost_cap", answer, trace, totalCostUsd, toolCalls };
    }
  }

  // Why: the turn cap is the last stop. The run ends with no answer, and says so.
  return { stopReason: "turn_cap", answer, trace, totalCostUsd, toolCalls };
}
