// Why: text in, places of personal data out. It keeps no text and logs none, not even in an error.
import { createServer } from "node:http";
import { z } from "zod";
import { load } from "./model.ts";

const Ask = z.strictObject({ text: z.string().max(40_000), threshold: z.number().min(0).max(1) });
const LABELS = ["private_person", "private_address", "private_email", "private_phone", "private_url", "private_date", "account_number", "secret"] as const;
const Answer = z.object({ spans: z.array(z.object({ label: z.enum(LABELS), start: z.number().int(), end: z.number().int(), score: z.number() })) });
const MOST_BYTES = 200_000;

const spans = await load();
let last: Promise<unknown> = Promise.resolve();
/** One text at a time: the model uses every core already. */
const inTurn = <T>(work: () => Promise<T>): Promise<T> => { const mine = last.then(work, work); last = mine.catch(() => {}); return mine; };

createServer(async (request, response) => {
  const say = (status: number, body: unknown) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  try {
    if (request.method === "GET" && request.url === "/ready") return say(200, { ready: true, memoryMb: Math.round(process.memoryUsage().rss / 1e6) });
    if (request.method !== "POST" || request.url !== "/spans") return say(404, { error: "NOT_FOUND" });
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of request) { size += part.length; if (size > MOST_BYTES) return say(413, { error: "TOO_LONG" }); parts.push(part as Buffer); }
    const ask = Ask.safeParse(JSON.parse(Buffer.concat(parts).toString("utf8")));
    if (!ask.success) return say(400, { error: "INVALID_INPUT" });
    say(200, Answer.parse({ spans: await inTurn(() => spans(ask.data.text, ask.data.threshold)) }));
  } catch (error) {
    console.error(JSON.stringify({ event: "failed", error: error instanceof Error ? error.constructor.name : typeof error }));
    if (!response.headersSent) say(500, { error: "FAILED" });
  }
  // In a container it is reached only by our Worker. On our own computer, only from it.
}).listen(Number(process.env.PORT ?? 8790), process.env.HOST ?? "127.0.0.1", () => console.log("The filter is ready"));
