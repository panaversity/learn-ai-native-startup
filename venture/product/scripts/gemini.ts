// Why: an eval on a free model costs nothing. Google may use what its free plan is sent, so it gets made-up requests only.
import { z } from "zod";

const Reply = z.object({ candidates: z.array(z.object({
  finishReason: z.string().optional(),
  content: z.object({ parts: z.array(z.object({ functionCall: z.object({ name: z.string(), args: z.record(z.string(), z.unknown()).default({}) }).optional() })).default([]) }).optional(),
})).optional() });
type Offered = { name: string; description: string; input_schema: object };
const BASE = process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com";
const GAP_MS = Number(process.env.GEMINI_GAP_MS ?? 5_000); // the free plan allows a few requests a minute

/** Asks one question, and says which tools the model took, the first one by itself too. In Claude's words for how an answer ended, so one scorer reads both. */
export async function chooseWithGemini(model: string, system: string, tools: Offered[], request: string): Promise<{ tool: string | null; stop: string | null; calls: { name: string; input: Record<string, unknown> }[] }> {
  for (let tries = 1; ; tries += 1) {
    await new Promise((r) => setTimeout(r, GAP_MS * tries));
    const answer = await fetch(`${BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: request }] }],
        tools: [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.input_schema })) }],
      }),
    });
    if ((answer.status === 429 || answer.status >= 500) && tries < 5) continue;
    if (!answer.ok) throw new Error(`Gemini answered ${answer.status}: ${(await answer.text()).slice(0, 500)}`);
    const first = Reply.parse(await answer.json()).candidates?.[0];
    const calls = (first?.content?.parts ?? []).flatMap((p) => (p.functionCall ? [{ name: p.functionCall.name, input: p.functionCall.args }] : []));
    const tool = calls[0]?.name ?? null;
    return { tool, stop: first?.finishReason !== "STOP" ? (first?.finishReason ?? "no answer") : tool ? "tool_use" : "end_turn", calls };
  }
}
