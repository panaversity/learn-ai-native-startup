// Why: search by meaning in the free demo, without Workers AI: the same model, bge-m3, in a smaller copy, on this computer.
// Started by `npm run demo -- --meaning`. The first time it downloads about 590 MB into .models/, which Git ignores.
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, rename } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline as pour } from "node:stream/promises";
import { z } from "zod";

const MODEL = "Xenova/bge-m3";
const FOLDER = resolve(".models");
const Ask = z.strictObject({ texts: z.array(z.string().max(40_000)).min(1).max(20) });
for (const file of ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_quantized.onnx"]) {
  const to = `${FOLDER}/${MODEL}/${file}`;
  if (existsSync(to)) continue;
  const got = await fetch(`https://huggingface.co/${MODEL}/resolve/main/${file}`);
  if (!got.ok || !got.body) throw new Error(`${file}: ${got.status}`);
  await mkdir(dirname(to), { recursive: true });
  await pour(Readable.fromWeb(got.body as never), createWriteStream(`${to}.part`));
  await rename(`${to}.part`, to); // half a file is never taken for a whole one
}

type Embed = (t: string[], o: object) => Promise<{ tolist(): number[][] }>;
const { env, pipeline } = (await import(new URL("../privacy-filter/node_modules/@huggingface/transformers/dist/transformers.node.mjs", import.meta.url).href)) as { env: Record<string, unknown>; pipeline: (...a: unknown[]) => Promise<Embed> };
Object.assign(env, { localModelPath: FOLDER, allowRemoteModels: false });
const embed = await pipeline("feature-extraction", MODEL, { dtype: "q8", device: "cpu" });

createServer(async (request, response) => {
  const say = (status: number, body: unknown) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  try {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const { texts } = Ask.parse(JSON.parse(Buffer.concat(parts).toString("utf8")));
    const data: number[][] = [];
    for (const t of texts) data.push(...(await embed([t], { pooling: "cls", normalize: true })).tolist());
    say(200, { data });
  } catch (error) {
    console.error(error instanceof Error ? error.constructor.name : typeof error);
    if (!response.headersSent) say(400, { error: "FAILED" });
  }
}).listen(Number(process.env.PORT ?? 8792), "127.0.0.1", () => console.log("The embedder is ready"));
