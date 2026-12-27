// Tests for configuration: which provider is chosen, what is required, and what an
// error may say. No key here is real, and no error may contain one.

import { describe, expect, it } from "vitest";
import { readConfig } from "../src/config.js";

const KEY = "test-key-not-a-real-key";

describe("readConfig", () => {
  it("defaults to Anthropic with the default model", () => {
    expect(readConfig({ ANTHROPIC_API_KEY: KEY })).toEqual({
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      apiKey: KEY,
    });
  });

  it("keeps Anthropic when selected explicitly, and honours MODEL", () => {
    expect(readConfig({ MODEL_PROVIDER: "anthropic", ANTHROPIC_API_KEY: KEY, MODEL: "claude-x" })).toEqual({
      provider: "anthropic",
      modelId: "claude-x",
      apiKey: KEY,
    });
  });

  it("selects the OpenAI-compatible provider with its own settings", () => {
    expect(
      readConfig({
        MODEL_PROVIDER: "openai-compatible",
        MODEL: "z-ai/glm-5.3:free",
        OPENAI_COMPAT_BASE_URL: "https://openrouter.ai/api/v1",
        OPENAI_COMPAT_API_KEY: KEY,
      }),
    ).toEqual({
      provider: "openai-compatible",
      modelId: "z-ai/glm-5.3:free",
      apiKey: KEY,
      baseUrl: "https://openrouter.ai/api/v1",
      ignoreProviders: [],
    });
  });

  it("parses the optional provider ignore list", () => {
    const config = readConfig({
      MODEL_PROVIDER: "openai-compatible",
      MODEL: "m",
      OPENAI_COMPAT_BASE_URL: "https://provider.example/v1",
      OPENAI_COMPAT_API_KEY: KEY,
      OPENAI_COMPAT_IGNORE_PROVIDERS: "decart, some-provider",
    });

    expect(config).toMatchObject({ ignoreProviders: ["decart", "some-provider"] });
  });

  it("refuses an unknown provider", () => {
    expect(() => readConfig({ MODEL_PROVIDER: "somewhere-else" })).toThrow(/MODEL_PROVIDER/);
  });

  it("refuses a missing Anthropic key, naming the variable", () => {
    expect(() => readConfig({})).toThrow("Missing ANTHROPIC_API_KEY. Copy .env.example to .env and fill it in.");
  });

  it("refuses a missing OpenAI-compatible key", () => {
    expect(() =>
      readConfig({
        MODEL_PROVIDER: "openai-compatible",
        MODEL: "m",
        OPENAI_COMPAT_BASE_URL: "https://provider.example/v1",
      }),
    ).toThrow(/OPENAI_COMPAT_API_KEY/);
  });

  it("refuses a missing base URL", () => {
    expect(() =>
      readConfig({ MODEL_PROVIDER: "openai-compatible", MODEL: "m", OPENAI_COMPAT_API_KEY: KEY }),
    ).toThrow(/OPENAI_COMPAT_BASE_URL/);
  });

  it("requires MODEL for the OpenAI-compatible provider", () => {
    expect(() =>
      readConfig({
        MODEL_PROVIDER: "openai-compatible",
        OPENAI_COMPAT_BASE_URL: "https://provider.example/v1",
        OPENAI_COMPAT_API_KEY: KEY,
      }),
    ).toThrow(/MODEL/);
  });

  it("never puts a key in an error message", () => {
    try {
      readConfig({ MODEL_PROVIDER: "bogus", ANTHROPIC_API_KEY: KEY, OPENAI_COMPAT_API_KEY: KEY });
    } catch (error) {
      expect((error as Error).message).not.toContain(KEY);
    }
  });
});
