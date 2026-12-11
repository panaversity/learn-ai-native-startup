// The tiny worker as a Promptfoo custom provider. Each case runs the whole agent loop
// (tool call, answer, caps), and reports the tokens and cost of every call it made.
// config.backend:
//   "anthropic"         Claude through the official SDK (needs ANTHROPIC_API_KEY and credit: PAID)
//   "openai-compatible" the free route, e.g. Groq's free tier (needs config.baseUrl and the key in config.apiKeyEnv)
//   "fake"              synthetic answers, no network, no cost: only to check the wiring
import Anthropic from "@anthropic-ai/sdk";
import { runWorker, type CallModel } from "./src/worker.js";
import { openAiCompatibleCallModel } from "./src/openai-compatible.js";
import { listCostUsd } from "./src/cost.js";

type Config = { name?: string; backend: "anthropic" | "openai-compatible" | "fake"; model: string; baseUrl?: string; apiKeyEnv?: string; maxTokens?: number };

function fakeCallModel(): CallModel {
  let turn = 0;
  return async (params) => {
    turn++;
    const base = { id: `fake-${turn}`, type: "message", role: "assistant", model: params.model, stop_sequence: null };
    if (turn === 1) {
      return { ...base, content: [{ type: "tool_use", id: "fake-tool", name: "lookupCategories", input: { kind: "all" } }], stop_reason: "tool_use", usage: { input_tokens: 900, output_tokens: 40 } } as unknown as Anthropic.Message;
    }
    return { ...base, content: [{ type: "text", text: "6090 Other shop expenses. Because: SYNTHETIC answer for the wiring check." }], stop_reason: "end_turn", usage: { input_tokens: 1300, output_tokens: 30 } } as unknown as Anthropic.Message;
  };
}

export default class LedgerDeskWorkerProvider {
  private readonly config: Config;
  private readonly label: string;
  constructor(options: { id?: string; label?: string; config?: Config }) {
    if (!options.config?.model || !options.config.backend) throw new Error("provider config needs backend and model");
    this.config = options.config;
    this.label = this.config.name ?? this.config.model;
  }

  id(): string {
    return this.label;
  }

  private callModel(): CallModel {
    const c = this.config;
    if (c.backend === "fake") return fakeCallModel();
    if (c.backend === "anthropic") {
      const client = new Anthropic();
      return (params) => client.messages.create(params);
    }
    const key = process.env[c.apiKeyEnv ?? "OPENAI_COMPATIBLE_API_KEY"];
    if (!c.baseUrl || !key) throw new Error(`openai-compatible needs baseUrl and the key in ${c.apiKeyEnv}`);
    return openAiCompatibleCallModel(c.baseUrl, key);
  }

  async callApi(prompt: string) {
    try {
      const result = await runWorker({ task: prompt, callModel: this.callModel(), model: this.config.model, maxTokens: this.config.maxTokens });
      const input = result.trace.reduce((s, t) => s + t.inputTokens, 0);
      const output = result.trace.reduce((s, t) => s + t.outputTokens, 0);
      return {
        output: result.answer ?? `NO ANSWER (${result.stoppedBecause})`,
        tokenUsage: { prompt: input, completion: output, total: input + output },
        cost: result.totalCostUsd,
        metadata: {
          name: this.label,
          model: this.config.model,
          stoppedBecause: result.stoppedBecause,
          turns: result.turns,
          listCostUsd: listCostUsd(this.config.model, input, output),
        },
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) };
    }
  }
}
