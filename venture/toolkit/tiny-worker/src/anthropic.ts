// Why: the real run and the eval must call the live model in exactly the same way.

import type { ModelCall, ModelResponse } from "./types.ts";

export function anthropicModel(model: string, apiKey: string): ModelCall {
  return async (messages, tools) => {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        // Why: the model's thinking counts as output, so 512 could cut an answer off.
        max_tokens: 4096,
        output_config: { effort: "low" },
        tools,
        messages,
      }),
    });
    if (!response.ok) {
      throw new Error(`Model call failed: ${response.status} ${await response.text()}`);
    }
    return (await response.json()) as ModelResponse;
  };
}
