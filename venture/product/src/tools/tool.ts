// Why: the shape every tool has, so the worker and, from step 21, the MCP server share one definition.
import { z } from "zod";
import type { Started } from "../closing/start.ts";
import type { Db } from "../db.ts";
import type { Door } from "../dsor/door.ts";
import type { Caller } from "../dsor/port.ts";
import type { Rule } from "../rules/rules.ts";

export type ToolContext = {
  caller: Caller;
  conversationId: string;
  taskId: string;
  door: Door;
  db: Db;
  rules: Rule[];
  startClose(period: string): Promise<Started>;
  now(): number;
  reminderMs: number;
  /** Saves a value the first time, and gives the same one back after a crash. */
  memo(name: string, value: string): Promise<string>;
  /** How often this call has already slept and woken. */
  wakes: number;
};

export type ToolResult = { text: string; isError?: boolean } | { sleepUntil: number };

export type ToolDef<S extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  input: S;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean };
  /** The least role that may use it. The door checks it again, in the database. */
  role: "viewer" | "reviewer" | "owner";
  run(input: z.infer<S>, t: ToolContext): Promise<ToolResult>;
};
// The list below holds tools of different inputs, so the type of each input ends here.
export const tool = <S extends z.ZodType>(def: ToolDef<S>): ToolDef => def as unknown as ToolDef;

export const refused = (code: string, reason: string): ToolResult => ({ text: `Refused, ${code}: ${reason}`, isError: true });

/** Leaves a message for a person. Leaving it twice is one message. Step 20 sends them. */
export async function leaveMessage(t: ToolContext, m: { id: string; to: string; kind: string; ref: string; body: string }): Promise<void> {
  await t.db.tx(t.caller.companyId, (q) =>
    q("INSERT INTO outbox VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING", [t.caller.companyId, m.id, m.to, m.kind, m.ref, m.body]),
  );
}
