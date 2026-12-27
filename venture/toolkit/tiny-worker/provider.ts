// The tiny worker as a Promptfoo custom provider, for step 6's eval.
// In a real run it calls the model through the worker's own loop.
// RECORDED_ANSWERS=1 replays golden/recorded-answers.jsonl instead: that is a
// pipeline self-test with synthetic answers, never a quality measurement.

import { readFileSync } from "node:fs";
import { runWorker } from "./src/loop.js";
import { anthropicModel, type Model } from "./src/model.js";
import { openaiCompatibleModel } from "./src/openai-model.js";
import { readConfig } from "./src/config.js";
import { SYSTEM_PROMPT } from "./src/prompts.js";
import { lookupCategories, lookupCategoriesSchema } from "./src/tool.js";

// Promptfoo runs this file itself, so nothing else reads .env for it.
try {
  process.loadEnvFile(".env");
} catch {
  // No .env: readConfig names what is missing.
}

// The worker's own prompt is unchanged; the eval adds only the answer format it
// must read, so the same worker can be scored case by case.
const ANSWER_FORMAT = `End your answer with one JSON line and nothing after it: {"category":"<code>","reason":"<one or two sentences>"}`;

type ProviderOptions = { id?: string; config?: { tier?: string } };
type PromptfooContext = { vars?: Record<string, unknown> };
type ProviderResult = {
  output: string;
  tokenUsage?: { prompt: number; completion: number; total: number };
  error?: string;
};

function modelIdFor(tier: string | undefined): string {
  if (tier === "economy") {
    const id = process.env.ECONOMY_MODEL;
    if (!id) {
      throw new Error(
        "Missing ECONOMY_MODEL: set it to the cheaper model you chose from the pricing page, and add its price to src/prices.ts.",
      );
    }
    return id;
  }
  return process.env.FRONTIER_MODEL ?? "claude-sonnet-5-5";
}

type Recorded = { id: string; output: string; input_tokens: number; output_tokens: number };

function recordedAnswers(): Map<string, Recorded> {
  const path = new URL("./golden/recorded-answers.jsonl", import.meta.url);
  const lines = readFileSync(path, "utf8").trim().split(/\r?\n/);
  return new Map(lines.map((line) => {
    const recorded = JSON.parse(line) as Recorded;
    return [recorded.id, recorded];
  }));
}

export default class LedgerDeskProvider {
  private readonly tier: string | undefined;

  constructor(options: ProviderOptions = {}) {
    this.tier = options.config?.tier;
  }

  id(): string {
    // The model id travels in the provider id, so the report can price each result.
    return `ledger-desk:${this.tier === "economy" ? process.env.ECONOMY_MODEL ?? "economy-unset" : process.env.FRONTIER_MODEL ?? "claude-sonnet-5-5"}`;
  }

  async callApi(prompt: string, context?: PromptfooContext): Promise<ProviderResult> {
    const caseId = String(context?.vars?.id ?? "");

    if (process.env.RECORDED_ANSWERS === "1") {
      const recorded = recordedAnswers().get(caseId);
      if (!recorded) {
        return { output: "", error: `No recorded answer for case ${caseId}: recorded mode is a pipeline self-test only.` };
      }
      return {
        output: recorded.output,
        tokenUsage: {
          prompt: recorded.input_tokens,
          completion: recorded.output_tokens,
          total: recorded.input_tokens + recorded.output_tokens,
        },
      };
    }

    const modelId = modelIdFor(this.tier);
    // The same configuration as run.ts: Anthropic by default, or any
    // OpenAI-compatible provider (here OpenRouter) when .env says so.
    const config = readConfig(process.env);
    const model: Model =
      config.provider === "anthropic"
        ? anthropicModel({ apiKey: config.apiKey, model: modelId })
        : openaiCompatibleModel({
            apiKey: config.apiKey,
            baseUrl: config.baseUrl,
            model: modelId,
            ignoreProviders: config.ignoreProviders,
          });
    const result = await runWorker({
      model,
      modelId,
      system: `${SYSTEM_PROMPT}\n\n${ANSWER_FORMAT}`,
      messages: [{ role: "user", content: prompt }],
      tools: [lookupCategoriesSchema],
      runTool: (name, input) => {
        if (name !== "lookupCategories") throw new Error(`Unknown tool: ${name}`);
        return lookupCategories(input);
      },
    });

    const inputTokens = result.trace.reduce((sum, call) => sum + call.inputTokens, 0);
    const outputTokens = result.trace.reduce((sum, call) => sum + call.outputTokens, 0);
    const tokenUsage = { prompt: inputTokens, completion: outputTokens, total: inputTokens + outputTokens };

    if (result.stopReason !== "end_turn") {
      // A capped or truncated run is not an answer: report it as an error, with its cost.
      return { output: result.answer, error: `Stopped: ${result.stopReason}`, tokenUsage };
    }
    return { output: result.answer, tokenUsage };
  }
}
