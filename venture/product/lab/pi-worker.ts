// Why: the worker on Pi Durable. Pi saves every step, so a killed run carries on by itself.
import { DurableObject } from "cloudflare:workers";
import { createModels, type Models } from "@earendil-works/pi-ai/models";
import { anthropicProvider } from "@earendil-works/pi-ai/providers/anthropic";
import { createRegistry, Harness, type ToolRegistration } from "@earendil-works/pi-durable";
import { obj, str } from "@earendil-works/pi-schema";
import { PiHarness } from "agents/harness/pi";
import { Lifecycle } from "agents/lifecycle";
import { INSTRUCTIONS, MAX_MODEL_CALLS, type Outcome, TOOL_DESCRIPTION, TOOL_NAME } from "./job.ts";
import { MONTH, suppliesSpend } from "./purchases.ts";

const Input = obj({ month: str({ pattern: MONTH, description: "The month, as YYYY-MM" }) });

export class PiWorker extends DurableObject<LabEnv> {
  private readonly harness = new PiHarness({
    harness: ({ storage, context, instrument }) => Harness.open(storage, instrument({ models: this.models(), registry: this.registry() }), context),
    defaults: { model: this.model(), thinkingLevel: "low", maxTurns: MAX_MODEL_CALLS },
  });
  protected readonly lifecycle = Lifecycle.install(this).use(this.harness);

  // The shop is this object's name, chosen by our code. It is never a tool input.
  protected get shop(): string {
    if (!this.ctx.id.name) throw new Error("A worker needs a shop name");
    return this.ctx.id.name;
  }

  protected model(): { provider: string; id: string } {
    return { provider: "anthropic", id: this.env.PI_MODEL };
  }

  protected models(): Models {
    const models = createModels();
    models.setProvider(anthropicProvider()); // reads ANTHROPIC_API_KEY
    return models;
  }

  protected async spend(month: string): Promise<string> {
    return suppliesSpend(this.shop, month);
  }

  private registry() {
    const tool: ToolRegistration<typeof Input> = {
      name: TOOL_NAME,
      description: TOOL_DESCRIPTION,
      parameters: Input,
      replay: "safe", // it only reads, so running it again after a crash is harmless
      execute: async ({ month }) => ({ output: [{ type: "text", text: await this.spend(month) }] }),
    };
    const registry = createRegistry();
    registry.install({ name: "supplies", sections: [{ key: "job", render: () => INSTRUCTIONS, tag: false }], tools: [tool] });
    return registry;
  }

  /** Asking twice with one operation ID is one question. */
  async ask(question: string, operationId: string): Promise<Outcome> {
    await this.harness.submit(question, { operationId });
    return this.result(operationId);
  }

  /** Waits for the operation, however many times the object restarted in between. */
  async result(operationId: string): Promise<Outcome> {
    const { status, text, reason } = await this.harness.wait(operationId);
    return status === "done" ? { status: "answered", text: text ?? "" } : { status: "unanswered", reason: reason ?? "unknown" };
  }
}
