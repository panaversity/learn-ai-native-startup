// Why: the same worker on the OpenAI Agents SDK, with no durability of our own, to see what the SDK leaves to us.
import { DurableObject } from "cloudflare:workers";
import { Agent, MaxTurnsExceededError, type Model, OpenAIProvider, Runner, tool } from "@openai/agents";
import { z } from "zod";
import { INSTRUCTIONS, MAX_MODEL_CALLS, type Outcome, TOOL_DESCRIPTION, TOOL_NAME } from "./job.ts";
import { MONTH, suppliesSpend } from "./purchases.ts";

const Input = z.strictObject({ month: z.string().regex(new RegExp(MONTH)).describe("The month, as YYYY-MM") });

export class SdkWorker extends DurableObject<LabEnv> {
  // In memory only: this is what a crash loses.
  private readonly results = new Map<string, Outcome>();

  protected get shop(): string {
    if (!this.ctx.id.name) throw new Error("A worker needs a shop name");
    return this.ctx.id.name;
  }

  protected async model(): Promise<Model> {
    return new OpenAIProvider({ apiKey: this.env.OPENAI_API_KEY }).getModel(this.env.SDK_MODEL);
  }

  protected async spend(month: string): Promise<string> {
    return suppliesSpend(this.shop, month);
  }

  async ask(question: string, operationId: string): Promise<Outcome> {
    const done = this.results.get(operationId);
    if (done) return done;
    const agent = new Agent({
      name: "Supplies",
      instructions: INSTRUCTIONS,
      model: await this.model(),
      tools: [tool({ name: TOOL_NAME, description: TOOL_DESCRIPTION, parameters: Input, execute: ({ month }) => this.spend(month) })],
    });
    let outcome: Outcome;
    try {
      const run = await new Runner({ tracingDisabled: true }).run(agent, question, { maxTurns: MAX_MODEL_CALLS });
      outcome = { status: "answered", text: String(run.finalOutput ?? "") };
    } catch (error) {
      if (!(error instanceof MaxTurnsExceededError)) throw error;
      outcome = { status: "unanswered", reason: "turn_limit" };
    }
    this.results.set(operationId, outcome);
    return outcome;
  }

  async result(operationId: string): Promise<Outcome> {
    return this.results.get(operationId) ?? { status: "unanswered", reason: "not found" };
  }
}
