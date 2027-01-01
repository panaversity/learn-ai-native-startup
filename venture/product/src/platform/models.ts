// Why: which models we may use, for what, and with whose data. A model that isn't here can't be called, and one that may
// not see a kind of data is never chosen for it, not even when every other model is down.
import type { AssistantMessage, AssistantMessageEvent, Context, Model, SimpleStreamOptions } from "@earendil-works/pi-ai";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai/utils/event-stream";
import { isRetryableAssistantError } from "@earendil-works/pi-ai/utils/retry";
import { createModels, createProvider, type Models } from "@earendil-works/pi-ai/models";
import { anthropicProvider } from "@earendil-works/pi-ai/providers/anthropic";
import { cloudflareAIGatewayProvider } from "@earendil-works/pi-ai/providers/cloudflare-ai-gateway";

/** The kinds of data. A receipt or a chat with an owner is always the last two. */
export type DataClass = "public" | "customer-financial" | "personal";
export type Activity = "converse" | "open-weight-trial" | "dream" | "judge" | "triage";

export type RegisteredModel = {
  id: string;
  madeBy: string;
  /** Dollars for a million tokens, as the price list said on `checked`. A test compares them with the installed catalogue. */
  price: { input: number; output: number };
  checked: string;
  contextTokens: number;
  mayAnswerTokens: number;
  /** What it may be shown. The reason is in docs/platform-policy.md. */
  sees: readonly DataClass[];
};

export const MODELS: readonly RegisteredModel[] = [
  { id: "claude-sonnet-5-5", madeBy: "Anthropic", price: { input: 2, output: 10 }, checked: "2026-12-25", contextTokens: 1_000_000, mayAnswerTokens: 128_000, sees: ["public", "customer-financial", "personal"] },
  { id: "claude-haiku-5-5", madeBy: "Anthropic", price: { input: 0.1, output: 0.5 }, checked: "2026-12-25", contextTokens: 1_000_000, mayAnswerTokens: 128_000, sees: ["public", "customer-financial", "personal"] },
  // Open weights, on Workers AI. Only made-up data until its trial is run and the founder decides: venture/docs/model-trial.md
  { id: "@cf/zai-org/glm-4.7-flash", madeBy: "Z.ai", price: { input: 0.0605, output: 0.4 }, checked: "2026-12-31", contextTokens: 131_072, mayAnswerTokens: 131_072, sees: ["public"] },
];

/** Each activity: what data it carries, and its models, the first choice first. The rest are for when that one is down. */
export const ACTIVITIES: Record<Activity, { data: readonly DataClass[]; models: readonly string[] }> = {
  converse: { data: ["customer-financial", "personal"], models: ["claude-sonnet-5-5", "claude-haiku-5-5"] },
  /** Proposes lessons from masked experience. The cheapest we have: no qualifying eval has been run yet. */
  dream: { data: ["customer-financial", "personal"], models: ["claude-haiku-5-5"] },
  /** Judges a lesson in the gate. Never a model that dreams. */
  judge: { data: ["customer-financial", "personal"], models: ["claude-sonnet-5-5"] },
  /** Sorts a masked report from a customer. The cheapest we have: code checks the answer, and a person reads every urgent one. */
  triage: { data: ["customer-financial", "personal"], models: ["claude-haiku-5-5"] },
  "open-weight-trial": { data: ["public"], models: ["@cf/zai-org/glm-4.7-flash", "claude-haiku-5-5"] },
};

/** The models that may do this with this data, in order. The setting `PI_MODEL` moves one to the front, and can't add one. */
export function routeFor(activity: Activity, data: readonly DataClass[], first?: string, registry = MODELS, activities = ACTIVITIES): RegisteredModel[] {
  const all = [...data, ...activities[activity].data];
  const ids = [...activities[activity].models].sort((a, b) => Number(b === first) - Number(a === first));
  if (first && !ids.includes(first)) throw new Error(`${first} isn't registered for ${activity}`);
  const route = ids.map((id) => registry.find((m) => m.id === id)).filter((m) => m !== undefined && all.every((d) => m.sees.includes(d))) as RegisteredModel[];
  if (!route.length) throw new Error(`No model may do ${activity} with ${all.join(" and ")}`);
  return route;
}

/** True on the founder's own computer, also through the free tunnel of `npm run demo`. Only made-up shops are there. */
export const onOurOwnComputer = (env: Env): boolean => { const { hostname } = new URL(env.BASE_URL); return hostname === "localhost" || hostname.endsWith(".trycloudflare.com"); };

/** Where the models are reached. On a public address that is AI Gateway and nothing else, so that one place has the limits and the log. */
export function gateway(env: Env): { models: Models; provider: string } {
  const models = createModels();
  if (env.CLOUDFLARE_GATEWAY_ID) {
    models.setProvider(cloudflareAIGatewayProvider()); // reads CLOUDFLARE_API_KEY, CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_GATEWAY_ID
    return { models, provider: "cloudflare-ai-gateway" };
  }
  if (!onOurOwnComputer(env)) throw new Error("Set CLOUDFLARE_GATEWAY_ID: on a public address every model call goes through AI Gateway");
  models.setProvider(anthropicProvider()); // on the founder's own computer: reads ANTHROPIC_API_KEY
  return { models, provider: "anthropic" };
}

export const ROUTER = "closebook";
export const FELL_BACK = "closebook.fallback";
type Target = { provider: string; id: string };

/** One provider for Pi, which tries the allowed models in order. It moves on only when a model is down and has said nothing yet. */
export function routed(inner: Models, activity: Activity, targets: readonly Target[], about: () => Record<string, string> = () => ({})): Models {
  const found = targets.map((t) => inner.getModel(t.provider, t.id)).filter((m) => m !== undefined);
  if (!found.length) throw new Error(`No model is set up for ${activity}`);
  const headers = () => ({
    "cf-aig-collect-log-payload": "false", // the gateway's log keeps the counts, and never what was said
    "cf-aig-metadata": JSON.stringify({ ...about(), activity }),
  });
  const run = (_: Model<string>, context: Context, options?: SimpleStreamOptions) => {
    const out = createAssistantMessageEventStream();
    void (async () => {
      let why = "";
      for (const [i, model] of found.entries()) {
        const last = i === found.length - 1;
        const held: AssistantMessageEvent[] = [];
        let spoke = false;
        for await (const event of inner.streamSimple(model, context, { ...options, headers: { ...options?.headers, ...headers() } })) {
          if (event.type === "error" && !spoke && !last && event.reason === "error" && isRetryableAssistantError(event.error)) {
            why ||= `${model.id} was down`;
            break;
          }
          if (!spoke && !says(event)) { held.push(event); continue; }
          spoke = true;
          for (const h of held.splice(0)) out.push(h);
          if (why && (event.type === "done" || event.type === "error")) note(event.type === "done" ? event.message : event.error, why);
          out.push(event);
        }
        if (spoke) return;
      }
    })().catch((error: unknown) => {
      const failed: AssistantMessage = { role: "assistant", content: [], api: found[0]!.api, provider: found[0]!.provider, model: found[0]!.id, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason: "error", errorMessage: error instanceof Error ? error.message : "The model call failed", timestamp: Date.now() };
      out.push({ type: "error", reason: "error", error: failed });
    });
    return out;
  };
  const models = createModels();
  models.setProvider(createProvider({
    id: ROUTER, name: "CloseBook's router", auth: { apiKey: { name: "none", resolve: async () => ({ auth: {} }) } },
    models: [{ ...found[0]!, provider: ROUTER, id: activity, name: activity }],
    api: { stream: run, streamSimple: run },
  }));
  return models;
}
/** True once there is something a person or a tool could act on. An empty beginning isn't. */
const says = (e: AssistantMessageEvent) => e.type === "done" || e.type === "error" || e.type === "toolcall_start" || ("delta" in e && e.delta !== "");
const note = (message: AssistantMessage, why: string) => { message.diagnostics = [...(message.diagnostics ?? []), { type: FELL_BACK, timestamp: Date.now(), details: { why } }]; };
/** Why another model answered than the first choice, or null. */
export const fallbackOf = (message: AssistantMessage): string | null => (message.diagnostics?.find((d) => d.type === FELL_BACK)?.details?.why as string | undefined) ?? null;
