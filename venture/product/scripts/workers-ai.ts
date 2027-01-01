// Why: the same embedder as the Worker's, for a script on our own computer.
import { AT_ONCE, EMBEDDER } from "../src/search/embed.ts";

export async function workersAi(texts: string[]): Promise<number[][] | null> {
  const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN } = process.env;
  if (!CLOUDFLARE_ACCOUNT_ID || !CLOUDFLARE_API_TOKEN) return null;
  const all: number[][] = [];
  for (let i = 0; i < texts.length; i += AT_ONCE) {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${EMBEDDER}`, { method: "POST", headers: { authorization: `Bearer ${CLOUDFLARE_API_TOKEN}` }, body: JSON.stringify({ text: texts.slice(i, i + AT_ONCE) }) });
    if (!r.ok) throw new Error(`Workers AI answered ${r.status}`);
    all.push(...((await r.json()) as { result: { data: number[][] } }).result.data);
  }
  return all;
}
