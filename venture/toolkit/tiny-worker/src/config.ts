// What the worker needs to run, read once from the environment.
// Errors name the missing variable, never its value: one of them is a key.

export type ModelConfig =
  | { provider: "anthropic"; modelId: string; apiKey: string }
  | {
      provider: "openai-compatible";
      modelId: string;
      apiKey: string;
      baseUrl: string;
      ignoreProviders: string[];
    };

export const DEFAULT_ANTHROPIC_MODEL = "claude-sonnet-5-5";

export function readConfig(env: Record<string, string | undefined>): ModelConfig {
  const provider = env.MODEL_PROVIDER ?? "anthropic";
  if (provider !== "anthropic" && provider !== "openai-compatible") {
    throw new Error('Unknown MODEL_PROVIDER. Use "anthropic" or "openai-compatible".');
  }

  const modelId = env.MODEL || (provider === "anthropic" ? DEFAULT_ANTHROPIC_MODEL : "");
  if (!modelId) {
    throw new Error("Missing MODEL. Set the model id your provider serves.");
  }

  if (provider === "anthropic") {
    return { provider, modelId, apiKey: requireEnv(env, "ANTHROPIC_API_KEY") };
  }

  return {
    provider,
    modelId,
    apiKey: requireEnv(env, "OPENAI_COMPAT_API_KEY"),
    baseUrl: requireEnv(env, "OPENAI_COMPAT_BASE_URL"),
    // Optional: provider slugs to avoid, comma-separated (for example "decart").
    ignoreProviders: (env.OPENAI_COMPAT_IGNORE_PROVIDERS ?? "")
      .split(",")
      .map((slug) => slug.trim())
      .filter((slug) => slug.length > 0),
  };
}

function requireEnv(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
  }
  return value;
}
