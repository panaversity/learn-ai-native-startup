// Tests for the OpenAI-compatible adapter. Every fetch is stubbed, so no request
// leaves this process, and the key is a fake constant, never a real one.

import { afterEach, describe, expect, it, vi } from "vitest";
import { runWorker } from "../src/loop.js";
import {
  fromOpenAiReply,
  openaiCompatibleModel,
  parseRetryAfter,
  toOpenAiMessages,
  toOpenAiTools,
  type OpenAiReplyBody,
} from "../src/openai-model.js";
import { lookupCategories, lookupCategoriesSchema } from "../src/tool.js";

const BASE_URL = "https://provider.example/v1";
const FAKE_KEY = "test-key-not-a-real-key";
const MODEL = "test-model";

// The loop's only price row; the id is just a label for the cap arithmetic here.
// The stubbed fetch never reaches Anthropic.
const PRICED_MODEL_ID = "claude-sonnet-5-5";

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const textBody = {
  choices: [{ finish_reason: "stop", message: { content: "Use 5100 Cost of goods sold - ingredients." } }],
  usage: { prompt_tokens: 1500, completion_tokens: 120 },
};

const toolCallBody = {
  choices: [
    {
      finish_reason: "tool_calls",
      message: {
        content: null,
        tool_calls: [
          {
            id: "call_test_1",
            type: "function",
            function: {
              name: "lookupCategories",
              arguments: JSON.stringify({ business: "Sunrise Bakery" }),
            },
          },
        ],
      },
    },
  ],
  usage: { prompt_tokens: 1200, completion_tokens: 80 },
};

// Queue response bodies; the last one repeats, which is how a loop that never answers is simulated.
const queueFetch = (...bodies: unknown[]) => {
  let next = 0;
  const mock = vi.fn(async (_url: string, _init?: RequestInit): Promise<Response> => {
    const body = bodies[Math.min(next, bodies.length - 1)];
    next += 1;
    return jsonResponse(body);
  });
  vi.stubGlobal("fetch", mock);
  return mock;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

// A malformed provider reply is cast, because the declared type promises numbers:
// the point of these tests is that the runtime check does not trust that promise.
const replyWithUsage = (usage: unknown) => () =>
  fromOpenAiReply({
    choices: [{ finish_reason: "stop", message: { content: "hi" } }],
    usage,
  } as unknown as OpenAiReplyBody);

describe("translating our conversation to the OpenAI shape", () => {
  it("keeps the assistant's tool call and turns each tool result into a tool message", () => {
    const messages = toOpenAiMessages("You are a bookkeeping worker.", [
      { role: "user", content: "Categorize METRO FLOUR." },
      {
        role: "assistant",
        content: [
          { type: "text", text: "Looking it up." },
          { type: "tool_use", id: "call_1", name: "lookupCategories", input: { business: "Sunrise Bakery" } },
        ],
      },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "call_1", content: "[]" }] },
    ]);

    expect(messages).toEqual([
      { role: "system", content: "You are a bookkeeping worker." },
      { role: "user", content: "Categorize METRO FLOUR." },
      {
        role: "assistant",
        content: "Looking it up.",
        tool_calls: [
          {
            id: "call_1",
            type: "function",
            function: { name: "lookupCategories", arguments: '{"business":"Sunrise Bakery"}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call_1", content: "[]" },
    ]);
  });

  it("keeps two tool calls and their results in order, with matching ids", () => {
    const messages = toOpenAiMessages("s", [
      { role: "user", content: "go" },
      {
        role: "assistant",
        content: [
          { type: "tool_use", id: "call_a", name: "lookupCategories", input: { business: "A" } },
          { type: "tool_use", id: "call_b", name: "lookupCategories", input: { business: "B" } },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "call_a", content: "A" },
          { type: "tool_result", tool_use_id: "call_b", content: "B" },
        ],
      },
    ]);

    expect(messages.slice(2)).toEqual([
      {
        role: "assistant",
        content: null,
        tool_calls: [
          {
            id: "call_a",
            type: "function",
            function: { name: "lookupCategories", arguments: '{"business":"A"}' },
          },
          {
            id: "call_b",
            type: "function",
            function: { name: "lookupCategories", arguments: '{"business":"B"}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call_a", content: "A" },
      { role: "tool", tool_call_id: "call_b", content: "B" },
    ]);
  });

  it("sends tools as OpenAI function definitions with the same JSON Schema", () => {
    expect(toOpenAiTools([lookupCategoriesSchema])).toEqual([
      {
        type: "function",
        function: {
          name: "lookupCategories",
          description: lookupCategoriesSchema.description,
          parameters: lookupCategoriesSchema.input_schema,
        },
      },
    ]);
  });
});

describe("the OpenAI-compatible adapter", () => {
  it("posts to /chat/completions with the model and a Bearer key, then reads the answer", async () => {
    const fetchMock = queueFetch(textBody);
    const model = openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: `${BASE_URL}/`, model: MODEL });

    const reply = await model({
      system: "You are a bookkeeping worker.",
      messages: [{ role: "user", content: "Categorize METRO FLOUR." }],
      tools: [lookupCategoriesSchema],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE_URL}/chat/completions`);
    expect(init?.method).toBe("POST");
    expect((init?.headers as Record<string, string>).authorization).toBe(`Bearer ${FAKE_KEY}`);

    const body = JSON.parse(String(init?.body)) as {
      model: string;
      tool_choice: string;
      messages: unknown[];
    };
    expect(body.model).toBe(MODEL);
    expect(body.tool_choice).toBe("auto");
    expect(body.messages[0]).toEqual({ role: "system", content: "You are a bookkeeping worker." });

    expect(reply.stop_reason).toBe("end_turn");
    expect(reply.content).toEqual([{ type: "text", text: "Use 5100 Cost of goods sold - ingredients." }]);
    expect(reply.usage).toEqual({ input_tokens: 1500, output_tokens: 120 });
  });

  it("sends provider preferences only when asked to avoid a provider", async () => {
    const fetchMock = queueFetch(textBody, textBody);
    const request = { system: "s", messages: [{ role: "user" as const, content: "go" }], tools: [] };

    await openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: BASE_URL, model: MODEL })(request);
    await openaiCompatibleModel({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      model: MODEL,
      ignoreProviders: ["decart"],
    })(request);

    const plainBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)) as { provider?: unknown };
    const routedBody = JSON.parse(String(fetchMock.mock.calls[1][1]?.body)) as { provider?: unknown };
    expect(plainBody.provider).toBeUndefined();
    expect(routedBody.provider).toEqual({ ignore: ["decart"] });
  });

  it("maps tool_calls to tool_use and keeps the usage for the caps", async () => {
    queueFetch(toolCallBody);
    const model = openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: BASE_URL, model: MODEL });

    const reply = await model({
      system: "s",
      messages: [{ role: "user", content: "go" }],
      tools: [lookupCategoriesSchema],
    });

    expect(reply.stop_reason).toBe("tool_use");
    expect(reply.content).toEqual([
      { type: "tool_use", id: "call_test_1", name: "lookupCategories", input: { business: "Sunrise Bakery" } },
    ]);
    expect(reply.usage).toEqual({ input_tokens: 1200, output_tokens: 80 });
  });

  it("maps two tool calls in one reply to two tool_use blocks, in order", () => {
    const reply = fromOpenAiReply({
      choices: [
        {
          finish_reason: "tool_calls",
          message: {
            content: null,
            tool_calls: [
              { id: "call_a", type: "function", function: { name: "lookupCategories", arguments: '{"business":"A"}' } },
              { id: "call_b", type: "function", function: { name: "lookupCategories", arguments: '{"business":"B"}' } },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 5, completion_tokens: 6 },
    });

    expect(reply.content).toEqual([
      { type: "tool_use", id: "call_a", name: "lookupCategories", input: { business: "A" } },
      { type: "tool_use", id: "call_b", name: "lookupCategories", input: { business: "B" } },
    ]);
    expect(reply.stop_reason).toBe("tool_use");
  });

  it("refuses a base URL that is not HTTPS", () => {
    expect(() =>
      openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: "http://provider.example/v1", model: MODEL }),
    ).toThrow(/https/);
  });

  it("refuses a base URL that already ends in /chat/completions", () => {
    expect(() =>
      openaiCompatibleModel({
        apiKey: FAKE_KEY,
        baseUrl: `${BASE_URL}/chat/completions`,
        model: MODEL,
      }),
    ).toThrow(/chat\/completions/);
  });

  it("reports the API's status but never the key or the response body", async () => {
    const bodySecret = ["sk", "or", "fake", "secret", "in", "error", "body"].join("-");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: { message: `rate limited for ${FAKE_KEY} ${bodySecret}` } }), {
            status: 429,
          }),
      ),
    );
    const model = openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: BASE_URL, model: MODEL, retry: false });

    const error = await model({ system: "s", messages: [], tools: [] }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("429");
    expect((error as Error).message).not.toContain(FAKE_KEY);
    expect((error as Error).message).not.toContain(bodySecret);
  });

  it("waits and retries a 429, then returns the next reply", async () => {
    const waits: number[] = [];
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) return jsonResponse({ error: "rate limited" }, 429);
        return jsonResponse(textBody);
      }),
    );
    const model = openaiCompatibleModel({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      model: MODEL,
      retry: { sleep: async (ms) => void waits.push(ms) },
    });

    const reply = await model({ system: "s", messages: [], tools: [] });

    expect(calls).toBe(2);
    expect(waits).toEqual([1_000]);
    expect(reply.content[0]).toEqual({ type: "text", text: textBody.choices[0].message.content });
  });

  it("honours Retry-After on a 429 instead of the doubling wait", async () => {
    const waits: number[] = [];
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          return new Response("", { status: 429, headers: { "retry-after": "7" } });
        }
        return jsonResponse(textBody);
      }),
    );
    const model = openaiCompatibleModel({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      model: MODEL,
      retry: { sleep: async (ms) => void waits.push(ms) },
    });

    await model({ system: "s", messages: [], tools: [] });

    expect(calls).toBe(2);
    expect(waits).toEqual([7_000]);
  });

  it("gives up after maxAttempts retries and keeps the status in the error", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        return jsonResponse({ error: "unavailable" }, 503);
      }),
    );
    const model = openaiCompatibleModel({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      model: MODEL,
      retry: { maxAttempts: 3, sleep: async () => {} },
    });

    const error = await model({ system: "s", messages: [], tools: [] }).catch((caught: unknown) => caught);

    expect(calls).toBe(3);
    expect((error as Error).message).toContain("503");
  });

  it("stops rather than blocking when Retry-After is longer than the cap", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        return new Response("", { status: 429, headers: { "retry-after": "3600" } });
      }),
    );
    const model = openaiCompatibleModel({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      model: MODEL,
      retry: { sleep: async () => {} },
    });

    const error = await model({ system: "s", messages: [], tools: [] }).catch((caught: unknown) => caught);

    expect(calls).toBe(1);
    expect((error as Error).message).toContain("429");
  });

  it("does not retry a 400, which is the request's fault", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        return jsonResponse({ error: "bad request" }, 400);
      }),
    );
    const model = openaiCompatibleModel({
      apiKey: FAKE_KEY,
      baseUrl: BASE_URL,
      model: MODEL,
      retry: { sleep: async () => {} },
    });

    await expect(model({ system: "s", messages: [], tools: [] })).rejects.toThrow(/400/);
    expect(calls).toBe(1);
  });

  it("reads Retry-After as seconds or as an HTTP date, and ignores junk", () => {
    const now = Date.UTC(2026, 11, 20, 12, 0, 0);
    expect(parseRetryAfter("12", now)).toBe(12_000);
    expect(parseRetryAfter("Sun, 20 Dec 2026 12:00:30 GMT", now)).toBe(30_000);
    expect(parseRetryAfter("later", now)).toBeUndefined();
    expect(parseRetryAfter(null, now)).toBeUndefined();
  });

  it("keeps a tool call's extra_content (Gemini's thought_signature) and sends it back on the next turn", () => {
    const signature = { google: { thought_signature: "sig-abc" } };
    const reply = fromOpenAiReply({
      choices: [
        {
          finish_reason: "tool_calls",
          message: {
            content: null,
            tool_calls: [
              {
                id: "c1",
                type: "function",
                function: { name: "lookupCategories", arguments: '{"business":"Sunrise Bakery"}' },
                extra_content: signature,
              },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    });
    expect(reply.content[0]).toMatchObject({ type: "tool_use", extra_content: signature });
    const sent = toOpenAiMessages("sys", [
      { role: "assistant", content: reply.content },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "c1", content: "[]" }] },
    ]);
    const assistant = sent[1] as { tool_calls?: Array<{ extra_content?: unknown }> };
    expect(assistant.tool_calls?.[0]?.extra_content).toEqual(signature);
  });

  it("refuses tool arguments that are not JSON", async () => {
    queueFetch({
      choices: [
        {
          finish_reason: "tool_calls",
          message: {
            content: null,
            tool_calls: [
              { id: "c", type: "function", function: { name: "lookupCategories", arguments: "not json" } },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 1, completion_tokens: 1 },
    });
    const model = openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: BASE_URL, model: MODEL });

    await expect(model({ system: "s", messages: [], tools: [] })).rejects.toThrow(/not JSON/);
  });

  it("refuses a reply with no usage, because the dollar cap needs it", () => {
    expect(() =>
      fromOpenAiReply({ choices: [{ finish_reason: "stop", message: { content: "hi" } }] }),
    ).toThrow(/usage/);
  });

  it("refuses a response whose content is not text", () => {
    expect(() =>
      fromOpenAiReply({
        choices: [{ finish_reason: "stop", message: { content: [{ type: "text", text: "hi" }] } }],
        usage: { prompt_tokens: 10, completion_tokens: 2 },
      } as unknown as OpenAiReplyBody),
    ).toThrow(/not text/);
  });

  it("refuses a tool call without an id, because its result could not be matched", () => {
    expect(() =>
      fromOpenAiReply({
        choices: [
          {
            finish_reason: "tool_calls",
            message: {
              content: null,
              tool_calls: [{ type: "function", function: { name: "lookupCategories", arguments: "{}" } }],
            },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 2 },
      } as unknown as OpenAiReplyBody),
    ).toThrow(/without an id/);
  });

  it("refuses a reply with a missing prompt_tokens", () => {
    expect(replyWithUsage({ completion_tokens: 10 })).toThrow(/prompt_tokens/);
  });

  it("refuses a reply with a missing completion_tokens", () => {
    expect(replyWithUsage({ prompt_tokens: 10 })).toThrow(/completion_tokens/);
  });

  it("refuses negative token counts", () => {
    expect(replyWithUsage({ prompt_tokens: -1, completion_tokens: 10 })).toThrow(/prompt_tokens/);
    expect(replyWithUsage({ prompt_tokens: 10, completion_tokens: -5 })).toThrow(/completion_tokens/);
  });

  it("refuses non-numeric token counts", () => {
    expect(replyWithUsage({ prompt_tokens: "10", completion_tokens: 10 })).toThrow(/prompt_tokens/);
    expect(replyWithUsage({ prompt_tokens: 10, completion_tokens: Number.NaN })).toThrow(
      /completion_tokens/,
    );
    expect(replyWithUsage({ prompt_tokens: Number.POSITIVE_INFINITY, completion_tokens: 10 })).toThrow(
      /prompt_tokens/,
    );
  });

  it("maps a null finish reason to end_turn", () => {
    const reply = fromOpenAiReply({
      choices: [{ finish_reason: null, message: { content: "done" } }],
      usage: { prompt_tokens: 10, completion_tokens: 2 },
    });

    expect(reply.stop_reason).toBe("end_turn");
  });

  it("keeps a finish reason it doesn't know, so the trace shows it", () => {
    for (const reason of ["length", "content_filter", "error"]) {
      const reply = fromOpenAiReply({
        choices: [{ finish_reason: reason, message: { content: "cut off" } }],
        usage: { prompt_tokens: 10, completion_tokens: 2 },
      });

      expect(reply.stop_reason).toBe(reason);
    }
  });
});

describe("the loop with the OpenAI-compatible adapter", () => {
  const run = async (...bodies: unknown[]) => {
    const fetchMock = queueFetch(...bodies);
    const result = await runWorker({
      model: openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: BASE_URL, model: MODEL }),
      modelId: PRICED_MODEL_ID,
      system: "You are a bookkeeping worker.",
      messages: [{ role: "user", content: "Categorize METRO FLOUR." }],
      tools: [lookupCategoriesSchema],
      runTool: (_name, input) => lookupCategories(input),
    });
    return { result, fetchMock };
  };

  it("runs the tool once and stops on the answer, with a two-call trace", async () => {
    const { result, fetchMock } = await run(toolCallBody, textBody);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.stopReason).toBe("end_turn");
    expect(result.trace).toHaveLength(2);
    expect(result.trace[0]?.toolRequested).toBe("lookupCategories");
    expect(result.trace[1]?.toolRequested).toBeNull();
    expect(result.trace.map((call) => call.call)).toEqual([1, 2]);
    expect(result.trace.reduce((sum, call) => sum + call.costMicroUsd, 0)).toBe(result.costMicroUsd);
    expect(JSON.stringify(result.trace)).not.toContain(FAKE_KEY);
  });

  it("stops at the turn cap when the model keeps asking for the tool", async () => {
    const { result, fetchMock } = await run(toolCallBody);

    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(result.stopReason).toBe("turn_cap");
    expect(result.trace).toHaveLength(5);
  });

  it("refuses a model with no price entry before any call", async () => {
    const fetchMock = queueFetch(textBody);
    await expect(
      runWorker({
        model: openaiCompatibleModel({ apiKey: FAKE_KEY, baseUrl: BASE_URL, model: MODEL }),
        modelId: "unpriced-model",
        system: "s",
        messages: [{ role: "user", content: "go" }],
        tools: [lookupCategoriesSchema],
        runTool: () => [],
      }),
    ).rejects.toThrow(/No price for model/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not treat a truncated reply as a successful answer", async () => {
    const { result } = await run({
      choices: [{ finish_reason: "length", message: { content: "cut off" } }],
      usage: { prompt_tokens: 10, completion_tokens: 2 },
    });

    expect(result.stopReason).toBe("length");
    expect(result.answer).toBe("");
    expect(result.trace).toHaveLength(1);
    expect(result.trace[0]?.stopReason).toBe("length");
  });

  it("stops at the dollar cap when one call is expensive", async () => {
    const { result } = await run({
      choices: [
        {
          finish_reason: "tool_calls",
          message: {
            content: null,
            tool_calls: [
              {
                id: "c",
                type: "function",
                function: {
                  name: "lookupCategories",
                  arguments: JSON.stringify({ business: "Sunrise Bakery" }),
                },
              },
            ],
          },
        },
      ],
      usage: { prompt_tokens: 30_000, completion_tokens: 0 },
    });

    expect(result.stopReason).toBe("dollar_cap");
    expect(result.trace).toHaveLength(1);
  });

  it("never puts the key in an error, even when the provider echoes it", async () => {
    const reply = () =>
      new Response(JSON.stringify({ error: { message: `invalid key ${FAKE_KEY}` } }), {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    vi.stubGlobal("fetch", vi.fn(async () => reply()));
    const model = openaiCompatibleModel({ apiKey: FAKE_KEY, model: MODEL, baseUrl: BASE_URL, retry: false });
    const error = (await model({ system: "s", messages: [{ role: "user", content: "hi" }], tools: [] }).catch(
      (e: Error) => e,
    )) as Error;
    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toContain(FAKE_KEY);
    expect(error.message).toContain("401");
  });
});
