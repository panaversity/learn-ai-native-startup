// Why: the real workers with two seams replaced: the model is scripted, and the tool can be killed.
import { createModels, type Models } from "@earendil-works/pi-ai/models";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import type { Model, ModelRequest, ModelResponse } from "@openai/agents";
import { Usage } from "@openai/agents";
import { TOOL_NAME } from "../src/job.ts";
import { PiWorker as RealPiWorker } from "../src/pi-worker.ts";
import { SdkWorker as RealSdkWorker } from "../src/sdk-worker.ts";
import { CloseBookWorker as RealCloseBookWorker } from "../src/closebook-worker.ts";
import { MonthlyClose as RealMonthlyClose } from "../src/closing/monthly-close.ts";
import type { Db } from "../src/db.ts";
import type { LedgerPort } from "../src/dsor/port.ts";
import index from "../src/index.ts";
import { maybeKill, plan, script, type Turn } from "./script.ts";
import { TEST_RULES } from "./seed.ts";

async function nextTurn(toolResults: string[], ctx: DurableObjectState): Promise<Turn> {
  script.modelCalls += 1;
  script.toolResults = toolResults;
  if (toolResults.length > 0) await maybeKill("model", ctx);
  return script.turns[toolResults.length] ?? { text: "The script has no more turns." };
}

export class PiWorker extends RealPiWorker {
  protected override model() {
    return { provider: "faux", id: "scripted" };
  }
  protected override models(): Models {
    const faux = fauxProvider({ provider: "faux", models: [{ id: "scripted" }] });
    const answer = async (context: { messages: readonly { role: string; content: unknown }[] }) => {
      const lastQuestion = context.messages.findLastIndex((m) => m.role === "user");
      const results = context.messages.slice(lastQuestion).filter((m) => m.role === "toolResult");
      const turn = await nextTurn(results.map((m) => JSON.stringify(m.content)), this.ctx);
      return "text" in turn ? fauxAssistantMessage(turn.text) : fauxAssistantMessage(fauxToolCall(TOOL_NAME, turn.callTool as Record<string, string>), { stopReason: "toolUse" });
    };
    faux.setResponses(Array.from({ length: 50 }, () => answer));
    const models = createModels();
    models.setProvider(faux.provider);
    return models;
  }
  protected override async spend(month: string) {
    script.toolRuns += 1;
    await maybeKill("tool", this.ctx);
    return super.spend(month);
  }
}

export class SdkWorker extends RealSdkWorker {
  protected override async model(): Promise<Model> {
    return {
      getResponse: async (request: ModelRequest): Promise<ModelResponse> => {
        const input = typeof request.input === "string" ? [] : request.input;
        const results = input.filter((item) => item.type === "function_call_result");
        const turn = await nextTurn(results.map((item) => JSON.stringify(item)), this.ctx);
        const id = `call-${results.length}`;
        return {
          usage: new Usage(),
          output: [
            "text" in turn
              ? { type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text: turn.text }] }
              : { type: "function_call", callId: id, name: TOOL_NAME, status: "completed", arguments: JSON.stringify(turn.callTool) },
          ],
        };
      },
      getStreamedResponse: () => {
        throw new Error("The workers don't stream");
      },
    };
  }
  protected override async spend(month: string) {
    script.toolRuns += 1;
    await maybeKill("tool", this.ctx);
    return super.spend(month);
  }
}

/** The real CloseBook worker, with a scripted model, made-up rules, short waits, and a crash on request. */
export class CloseBookWorker extends RealCloseBookWorker {
  protected override model() {
    return { provider: "faux", id: "scripted" };
  }
  protected override models(): Models {
    const faux = fauxProvider({ provider: "faux", models: [{ id: "scripted" }] });
    let working = 0;
    const answer = async (context: { messages: readonly { role: string; content: unknown }[] }) => {
      working += 1;
      plan.atOnce = Math.max(plan.atOnce, working);
      plan.modelCalls += 1;
      plan.promptChars += JSON.stringify(context, (key, value) => (key === "data" ? undefined : value)).length;
      const from = context.messages.findLastIndex((m) => m.role === "user");
      const message = JSON.stringify(context.messages[from]?.content);
      const results = context.messages.slice(from).filter((m) => m.role === "toolResult").map((m) => JSON.stringify(m.content));
      plan.toolResults = results;
      const step = (plan.byMessage?.(message) ?? plan.steps)[results.length] ?? { text: "The plan has no more steps." };
      await new Promise((r) => setTimeout(r, 5));
      working -= 1;
      if ("text" in step) {
        plan.answerChars += step.text.length;
        return fauxAssistantMessage(step.text);
      }
      const input = typeof step.input === "function" ? step.input(results.at(-1) ?? message, message) : step.input;
      plan.answerChars += JSON.stringify(input).length;
      return fauxAssistantMessage(fauxToolCall(step.tool, input as Record<string, string>), { stopReason: "toolUse" });
    };
    faux.setResponses(Array.from({ length: 200 }, () => answer));
    const models = createModels();
    models.setProvider(faux.provider);
    return models;
  }
  protected override rules() {
    return TEST_RULES;
  }
  protected override waits() {
    return { approvalMs: 60_000, reminderMs: 60_000, retryMs: 50, ...plan.options };
  }
  protected override ledger(db: Db): LedgerPort {
    const books = super.ledger(db);
    const post = books.postEntries.bind(books);
    books.postEntries = async (...args) => {
      await plan.whilePosting?.();
      await post(...args);
      if (!plan.options.killAfterPosting || plan.kills > 0) return;
      plan.kills += 1;
      await this.ctx.storage.sync();
      this.ctx.abort("killed by the test, right after posting");
      await new Promise(() => {});
    };
    return books;
  }
}

/** The real process, with made-up rules, short waits, and a step that dies after posting on request. */
export class MonthlyClose extends RealMonthlyClose {
  protected override rules() {
    return TEST_RULES;
  }
  protected override waits() {
    return { approvalMs: 60_000, reminderMs: 60_000, retryMs: 50, ...plan.options };
  }
  protected override async post(...args: Parameters<RealMonthlyClose["post"]>) {
    await plan.whilePosting?.();
    const out = await super.post(...args);
    if (plan.options.failAfterPosting && plan.kills === 0) {
      plan.kills += 1;
      throw new Error("the test ended this step after posting, before its result was saved");
    }
    return out;
  }
}
export { Coordinator } from "../src/coordinator.ts";
export { ReviewDrafts } from "../src/screens/drafts.ts";

export default index;
