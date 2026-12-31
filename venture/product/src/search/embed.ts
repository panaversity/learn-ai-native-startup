// Why: the one place that turns a text into numbers which stand near those of a text with a similar meaning.
// It is bge-m3 on Workers AI, so the text stays in our own Cloudflare account. It sees a text only after the
// privacy filter: src/privacy/privacy.ts.
import { onOurOwnComputer } from "../platform/models.ts";

export const EMBEDDER = "@cf/baai/bge-m3";
export const SIZE = 1024;
export const AT_ONCE = 20;

/** Tests put recorded or made-up numbers here. */
export const seam = { embed: ask };

/** Null means there is no embedder here, so only words can be searched. That is for our own computer alone, where `npm run demo -- --meaning` brings one. */
async function ask(env: Env, texts: string[]): Promise<number[][] | null> {
  const ai = (env as { AI?: Ai }).AI;
  const own = onOurOwnComputer(env);
  const local = (env as { LOCAL_EMBEDDER_URL?: string }).LOCAL_EMBEDDER_URL; // never read on a public address
  if (own ? !local : !ai) return null;
  const out = (own
    ? await (await fetch(local!, { method: "POST", body: JSON.stringify({ texts }), signal: AbortSignal.timeout(30_000) })).json()
    : await ai!.run(EMBEDDER, { text: texts }, env.CLOUDFLARE_GATEWAY_ID ? { gateway: { id: env.CLOUDFLARE_GATEWAY_ID, collectLog: false } } : {})) as { data?: number[][] };
  if (out.data?.length !== texts.length || out.data.some((v) => v.length !== SIZE)) throw new Error("The embedder's answer doesn't fit what we asked");
  return out.data;
}
/** As pgvector reads it. */
export const vector = (v: readonly number[]) => `[${v.join(",")}]`;
