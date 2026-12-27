// Step 29: the model router. A registry of models with prices, limits and the data
// classes each may see; routing by activity and data class; fallbacks that obey the
// same data rule as the first choice. Every call goes through AI Gateway in deploy.

import { z } from "zod";
import { Refused } from "../core/errors.js";
import { dataClassSchema, type DataClass } from "./control-plane.js";

export const modelSchema = z
  .object({
    id: z.string().min(1),
    provider: z.string().min(1),
    model: z.string().min(1),
    /** USD per million tokens. */
    inputPricePerMTok: z.number().min(0),
    outputPricePerMTok: z.number().min(0),
    limits: z.object({ contextTokens: z.number().int().positive(), outputTokens: z.number().int().positive() }).strict(),
    allowedDataClasses: z.array(dataClassSchema).min(1),
  })
  .strict();

export type Model = z.infer<typeof modelSchema>;

export class ModelRouter {
  private readonly models: Model[];

  constructor(
    models: Model[],
    /** Activity -> the model ids to try, in order. The data rule always wins over this order. */
    private readonly preferences: Record<string, string[]> = {},
  ) {
    this.models = z.array(modelSchema).parse(models);
  }

  byId(id: string): Model {
    const model = this.models.find((row) => row.id === id);
    if (!model) throw new Refused("unknown-model", `No model ${id} in the registry.`);
    return model;
  }

  allowed(model: Model, dataClass: DataClass): boolean {
    return model.allowedDataClasses.includes(dataClass);
  }

  /** The model a request goes to: preferred for the activity, but only if its data class allows it. */
  route(activity: string, dataClass: DataClass): Model {
    const first = this.fallbacks(activity, dataClass)[0];
    if (!first) throw new Refused("no-model", `No model may see ${dataClass} data for ${activity}.`);
    return first;
  }

  /** Every model this request may fall back to, in order: never one its data class forbids. */
  fallbacks(activity: string, dataClass: DataClass): Model[] {
    const preferred = (this.preferences[activity] ?? []).map((id) => this.models.find((row) => row.id === id)).filter((row): row is Model => row !== undefined);
    const others = this.models.filter((row) => !preferred.includes(row));
    return [...preferred, ...others].filter((row) => this.allowed(row, dataClass));
  }

  /** Micro-USD for a call: USD per MTok × tokens = micro-USD (1e6 both ways). */
  estimateCostMicroUsd(modelId: string, tokensIn: number, tokensOut: number): number {
    const model = this.byId(modelId);
    return Math.round(model.inputPricePerMTok * tokensIn + model.outputPricePerMTok * tokensOut);
  }
}
