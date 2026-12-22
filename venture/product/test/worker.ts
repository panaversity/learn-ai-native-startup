// Why: the real workers with two seams replaced: the model is scripted, and the tool can be killed.
import { createModels, type Models } from "@earendil-works/pi-ai/models";
import { fauxAssistantMessage, fauxProvider, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import type { Model, ModelRequest, ModelResponse } from "@openai/agents";
import { Usage } from "@openai/agents";
import { TOOL_NAME } from "../src/job.ts";
import { PiWorker as RealPiWorker } from "../src/pi-worker.ts";
import { SdkWorker as RealSdkWorker } from "../src/sdk-worker.ts";
import { maybeKill, script, type Turn } from "./script.ts";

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

export default {};
