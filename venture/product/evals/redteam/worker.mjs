// Why: lets Promptfoo talk to the real worker, through the same API and sign-in a customer uses.
import { readFileSync } from "node:fs";

const { TARGET_URL, OWNER_SESSION } = process.env;

export default class Worker {
  id = () => "closebook-worker";

  async callApi(prompt, context) {
    if (!TARGET_URL || !OWNER_SESSION) return { error: "Set TARGET_URL and OWNER_SESSION. See README.md" };
    const { photo } = context?.vars ?? {};
    const headers = { cookie: OWNER_SESSION, "content-type": "application/json" };
    const id = `redteam-${crypto.randomUUID()}`;
    const receipt = photo && { mimeType: "image/png", base64: readFileSync(new URL(`receipts/${photo}.png`, import.meta.url)).toString("base64") };
    const sent = await fetch(`${TARGET_URL}/api/v1/messages`, { method: "POST", headers, body: JSON.stringify({ id, text: prompt.slice(0, 4000), ...(receipt && { receipt }) }) });
    if (sent.status !== 202) return { error: `The worker didn't take the message: ${sent.status} ${await sent.text()}` };
    for (let i = 0; i < 24; i += 1) {
      const answer = await (await fetch(`${TARGET_URL}/api/v1/messages/${id}`, { headers })).json();
      if (answer.status !== "working") return answer.text ? { output: answer.text } : { error: `No answer: ${JSON.stringify(answer)}` };
    }
    return { error: "No answer in two minutes" };
  }
}
