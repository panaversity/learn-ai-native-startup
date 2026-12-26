// Why: the real worker with two seams replaced: the model is scripted, and a posting can be killed.
import { createModels, type Models } from "@earendil-works/pi-ai/models";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { CloseBookWorker as RealCloseBookWorker } from "../src/closebook-worker.ts";
import { MonthlyClose as RealMonthlyClose } from "../src/closing/monthly-close.ts";
import { Dream as RealDream } from "../src/learning/dream.ts";
import { ReadDocument as RealReadDocument } from "../src/search/read-document.ts";
import type { Db } from "../src/db.ts";
import type { LedgerPort } from "../src/dsor/port.ts";
import index from "../src/index.ts";
import { dreams, plan } from "./script.ts";
import { TEST_RULES } from "./seed.ts";

/** The real CloseBook worker, with a scripted model, made-up rules, short waits, and a crash on request. */
export class CloseBookWorker extends RealCloseBookWorker {
  protected override route() {
    return ["scripted", "spare"];
  }
  protected override reach(): { models: Models; provider: string } {
    const faux = fauxProvider({ provider: "faux", models: [{ id: "scripted" }, { id: "spare" }] });
    let working = 0;
    const answer = async (context: { messages: readonly { role: string; content: unknown }[] }, options: unknown, _state: unknown, model: { id: string }) => {
      if (model.id === "scripted" && plan.options.firstModelDown) return fauxAssistantMessage("", { stopReason: "error", errorMessage: "529 overloaded_error" });
      working += 1;
      plan.atOnce = Math.max(plan.atOnce, working);
      plan.modelCalls += 1;
      plan.headers = (options as { headers?: Record<string, unknown> }).headers ?? {};
      plan.prompt = JSON.stringify(context);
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
    return { models, provider: "faux" };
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
export class ReadDocument extends RealReadDocument {
  protected override retry() { return { retries: { limit: 2, delay: 20 } }; }
}
/** The real dream, with a scripted model. */
export class Dream extends RealDream {
  protected override route() { return ["dreamer"]; }
  protected override on() { return true; }
  protected override reach() {
    const faux = fauxProvider({ provider: "faux", models: [{ id: "dreamer" }] });
    faux.setResponses([async (context: { messages: readonly { role: string; content: unknown }[] }) => {
      const shown = JSON.stringify(context.messages.findLast((m) => m.role === "user")?.content);
      dreams.shown.push(shown);
      return fauxAssistantMessage(dreams.says(shown));
    }]);
    const models = createModels();
    models.setProvider(faux.provider);
    return { models, provider: "faux" };
  }
}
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
