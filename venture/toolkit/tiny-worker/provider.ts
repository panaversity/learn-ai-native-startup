// Why: lets Promptfoo run the real worker (the same loop, tool and caps), so the
// eval measures the worker and not a lookalike prompt.

import { anthropicModel } from "./src/anthropic.ts";
import { type Job, readAnswer, taskFor } from "./src/job.ts";
import { runLoop } from "./src/loop.ts";
import { priceFor } from "./src/price.ts";

export default class TinyWorkerProvider {
  private readonly model: string;

  constructor(options: { config?: { model?: string } }) {
    if (!options.config?.model) throw new Error("Set config.model in promptfooconfig.yaml");
    this.model = options.config.model;
  }

  id(): string {
    return `tiny-worker:${this.model}`;
  }

  async callApi(_prompt: string, context: { vars: Record<string, unknown> }) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) return { error: "No ANTHROPIC_API_KEY. See .env.example." };
    try {
      const result = await runLoop({
        callModel: anthropicModel(this.model, apiKey),
        task: taskFor(context.vars as unknown as Job),
        price: priceFor(this.model),
      });
      const sum = (key: "inputTokens" | "outputTokens") =>
        result.trace.reduce((total, step) => total + step[key], 0);
      const prompt = sum("inputTokens");
      const completion = sum("outputTokens");
      return {
        output: { ...readAnswer(result.answer), stopReason: result.stopReason },
        cost: result.totalCostUsd,
        tokenUsage: { prompt, completion, total: prompt + completion },
      };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }
}
