// Why: one place knows which company a model belongs to, and which key it needs.

import { anthropicModel } from "./anthropic.ts";
import { geminiModel } from "./gemini.ts";
import type { ModelCall } from "./types.ts";

export function modelCall(model: string): ModelCall {
  const free = model.startsWith("gemini-");
  const name = free ? "GEMINI_API_KEY" : "ANTHROPIC_API_KEY";
  const key = process.env[name];
  if (!key) throw new Error(`No ${name}. Copy .env.example to .env and add your key.`);
  return free ? geminiModel(model, key) : anthropicModel(model, key);
}
