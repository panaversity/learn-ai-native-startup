// Why: loads the open-weight model from the folder beside this file, and asks it about a text.
import { AutoModelForTokenClassification, AutoTokenizer, env, softmax } from "@huggingface/transformers";
import { type Span, spansOf } from "./places.ts";

export const MODEL = "openai/privacy-filter";
/** Fixed to a commit, the one we measured: `main` moves. */
export const REVISION = process.env.MODEL_REVISION ?? "7ffa9a043d54d1be65afb281eddf0ffbe629385b";
export const FILES = ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_q4.onnx", "onnx/model_q4.onnx_data"];
export const FOLDER = new URL("./weights", import.meta.url).pathname;
env.localModelPath = FOLDER;
env.allowRemoteModels = false; // a running service never downloads: `npm run weights` did

export async function load() {
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
  const model = await AutoModelForTokenClassification.from_pretrained(MODEL, { dtype: "q4", device: "cpu" });
  const labels = (model.config as unknown as { id2label: Record<string, string> }).id2label;
  const names = Object.keys(labels).map(Number).sort((a, b) => a - b).map((k) => labels[k]!);
  const decode = (ids: number[]) => tokenizer.decode(ids, { skip_special_tokens: false, clean_up_tokenization_spaces: false });
  return async (text: string, threshold: number): Promise<Span[]> => {
    if (!text) return [];
    const input = await tokenizer(text, { add_special_tokens: false }); // not cut: `where` checks that every letter was read
    const { logits } = await model(input);
    const ids = (input.input_ids[0].tolist() as (number | bigint)[]).map(Number);
    const width = names.length;
    const tokens = ids.map((id, i) => ({ id, chances: softmax(logits.data.slice(i * width, (i + 1) * width)) as ArrayLike<number> }));
    return spansOf(text, tokens, names, threshold, decode);
  };
}
