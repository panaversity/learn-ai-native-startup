// Why: the loop, the real run and the tests all speak the same shapes, taken
// from the Anthropic Messages API.

export type TextBlock = { type: "text"; text: string };

export type ToolRequest = {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
};

export type ContentBlock = TextBlock | ToolRequest;

export type ModelResponse = {
  // Why: the stop reason tells the loop whether the model answered or wants a tool.
  stop_reason: "end_turn" | "tool_use" | string;
  content: ContentBlock[];
  usage: { input_tokens: number; output_tokens: number };
};

export type Message = {
  role: "user" | "assistant";
  content: string | ContentBlock[] | Array<Record<string, unknown>>;
};

// Why: one function type lets the tests swap the real model for a recorded answer.
export type ModelCall = (
  messages: Message[],
  tools: ToolDefinition[],
) => Promise<ModelResponse>;

export type ToolDefinition = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};
