// The small shared shapes of the worker: a conversation, a model reply and a tool's schema.
// They are our own types, not the API's, so a recorded reply can stand in for a real one.

export type ContentBlock =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: unknown; extra_content?: Record<string, unknown> };

export type ToolResultBlock = {
  type: "tool_result";
  tool_use_id: string;
  content: string;
};

export type Message =
  | { role: "user"; content: string | ToolResultBlock[] }
  | { role: "assistant"; content: ContentBlock[] };

export type Reply = {
  // "end_turn" when the model answered, "tool_use" when it wants a tool run first.
  stop_reason: string;
  content: ContentBlock[];
  usage: { input_tokens: number; output_tokens: number };
};

export type ToolSchema = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
};
