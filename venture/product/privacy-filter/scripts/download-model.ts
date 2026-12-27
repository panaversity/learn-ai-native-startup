// Downloads the Privacy Filter weights into ./models at image build time, so a
// cold start never downloads them. Run by the Dockerfile, not by the service.
import { pipeline } from "@huggingface/transformers";

const out = process.argv[2] ?? "models";
await pipeline("token-classification", "openai/privacy-filter", { dtype: "q8", cache_dir: out });
console.log(`weights in ${out}`);
