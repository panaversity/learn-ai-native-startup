// Why: puts the weights beside the code once, while the image is built, so that a start never waits for a download.
// Behind a proxy: NODE_USE_ENV_PROXY=1 npm run weights
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { FILES, FOLDER, MODEL, REVISION } from "./model.ts";

for (const file of FILES) {
  const to = `${FOLDER}/${MODEL}/${file}`;
  if (existsSync(to)) continue;
  const response = await fetch(`https://huggingface.co/${MODEL}/resolve/${REVISION}/${file}`);
  if (!response.ok || !response.body) throw new Error(`${file}: ${response.status}`);
  await mkdir(dirname(to), { recursive: true });
  await pipeline(Readable.fromWeb(response.body as never), createWriteStream(`${to}.part`));
  await rename(`${to}.part`, to); // half a file is never taken for a whole one
  console.log(file);
}
console.log(`${MODEL} is here`);
