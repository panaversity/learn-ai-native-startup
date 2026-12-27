// The model, loaded once, behind one function. Transformers.js runs
// openai/privacy-filter on the CPU; production runs this in a Container beside
// the Worker because the weights are far past a Worker isolate's memory.
//
// Fail closed at startup: every label the model can emit must be one of the
// eight we know. An unknown label would be silently dropped - a leak - so the
// service refuses to start instead.

import { pipeline, type TokenClassificationPipeline } from "@huggingface/transformers";
import { checkSpans, LABELS, labelSchema, OPERATING_POINTS, type Label } from "./schema.js";

export type ModelOptions = {
  modelId?: string;
  /** A local directory with the weights (the container bakes them in). */
  modelPath?: string;
  dtype?: "q8" | "q4" | "fp32";
};

export type PrivacyModel = {
  readonly modelId: string;
  detect(text: string, operatingPoint?: keyof typeof OPERATING_POINTS): Promise<Array<{ label: Label; start: number; end: number; score: number }>>;
};

type RawEntity = { entity_group?: string; entity?: string; start?: number; end?: number; score?: number; word?: string };

/** "B-private_person" / "I-private_person" / "private_person" -> "private_person". */
function baseLabel(raw: string): string {
  return raw.replace(/^[BIES]-/, "");
}

export async function loadModel(options: ModelOptions = {}): Promise<PrivacyModel> {
  const modelId = options.modelId ?? "openai/privacy-filter";
  const classifier = (await pipeline("token-classification", options.modelPath ?? modelId, {
    dtype: options.dtype ?? "q8",
  })) as unknown as TokenClassificationPipeline;

  // Every label the model knows must be one of ours: check before serving.
  const config = (classifier as unknown as { model?: { config?: { id2label?: Record<string, string> } } }).model?.config;
  const id2label = config?.id2label ?? {};
  const known = new Set<string>(LABELS);
  const unknown = [...new Set(Object.values(id2label).map(baseLabel).filter((label) => label !== "O" && !known.has(label)))];
  if (unknown.length > 0) throw new Error(`The model emits labels this service does not know: ${unknown.join(", ")}. Refusing to start.`);

  return {
    modelId,
    async detect(text, operatingPoint = "balanced") {
      const threshold = OPERATING_POINTS[operatingPoint];
      const raw = (await classifier(text, { aggregation_strategy: "simple" })) as unknown as RawEntity[];
      const spans = raw
        .map((entity) => ({
          label: labelSchema.parse(baseLabel(entity.entity_group ?? entity.entity ?? "")),
          start: entity.start ?? 0,
          end: entity.end ?? 0,
          score: entity.score ?? 0,
        }))
        .filter((span) => span.score >= threshold)
        .sort((a, b) => a.start - b.start || a.end - b.end);
      checkSpans(text, spans);
      return spans;
    },
  };
}
