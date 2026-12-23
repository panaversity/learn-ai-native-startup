// Why: the second face. A person's own AI app, such as Claude or ChatGPT, uses the same tools, through the same door.
// It has no session and no memory: each request brings a token, and everything is looked up again.
import { env } from "cloudflare:workers";
import { inputRequired, McpServer, MissingRequiredClientCapabilityError, ProtocolError, ResourceTemplate, type ServerContext } from "@modelcontextprotocol/server";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";
import { z } from "zod";
import { listEvents, pollEvents, PollParams } from "./app-events.ts";
import { type Abilities, asTask, canAsk, EVENTS, knowsTasks, TASKS } from "./app-tasks.ts";
import { type JobView, readJob } from "./closing/jobs.ts";
import { confirmOf, type FromApp } from "./confirm.ts";
import { canSeeAll, monthReport } from "./books.ts";
import { maySign } from "./app-rights.ts";
import { grantOf } from "./auth.ts";
import { approvalUrl, wakeSender } from "./channels/send.ts";
import { answerQuestion, startClose } from "./closing/start.ts";
import { VIA_APP } from "./conversations.ts";
import { coordinator } from "./coordinator.ts";
import { hex } from "./crypto.ts";
import { database } from "./db.ts";
import { openDoor, WAITS } from "./doors.ts";
import { type LedgerPort, Period } from "./dsor/port.ts";
import { CONNECTOR_INSTRUCTIONS } from "./instructions.ts";
import { logFailure } from "./log.ts";
import { admittedRules } from "./rules/rules.ts";
import { may } from "./roles.ts";
import { type Tenant, tenantOfGrant } from "./tenant.ts";
import { draftsOf } from "./screens/drafts.ts";
import review from "../dist/screens/review.json" with { type: "json" };
import { screenOf } from "./screens/ticket.ts";
import { connectorTools } from "./tools/index.ts";
import { forModel, refused, runTool, type ToolContext, type ToolDef, type ToolResult } from "./tools/tool.ts";
import { recordUsage } from "./meter.ts";
import { findUpload, uploadLink } from "./upload-page.ts";

type Props = { tenant: Tenant; clientId: string; correlationId: string; maySign: boolean };
/** Who is calling. It is set below from the token, for this request only. */
function props(): Props {
  const found = getMcpAuthContext()?.props;
  if (!found) throw new Error("A tool ran without a signed-in caller");
  return found as Props;
}

async function hash(value: unknown): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value))));
}

function contextFor({ tenant, clientId, correlationId }: Props, tool: string, args: unknown, app: FromApp): ToolContext {
  const { caller } = tenant;
  const { companyId, memberId } = caller;
  return {
    caller, conversationId: `${VIA_APP}${clientId}`, taskId: correlationId, correlationId, door: openDoor(env), db: database(env.DATABASE_URL), rules: admittedRules(),
    now: Date.now, reminderMs: WAITS.reminderMs, wakes: 0,
    startClose: (period) => startClose(env, caller, period, { correlationId }),
    answer: (questionId, text) => answerQuestion(env, caller, questionId, text),
    approvalUrl: (proposalId, expiresAt) => approvalUrl(env, companyId, memberId, proposalId, new Date(expiresAt)),
    uploads: { link: () => uploadLink(env, caller), find: (id) => findUpload(env, caller, id) },
    drafts: draftsOf(env, caller), screen: screenOf(env, caller, app.maySign), confirm: confirmOf(env, tenant, app),
    wakeSender: () => wakeSender(env, companyId),
    // Nothing is kept between calls, so the key comes from the call itself: the same call sent twice is one.
    memo: async (name) => `app-${await hash([companyId, memberId, tool, name, args])}`,
  };
}

/** One line per call: who, what and how it went. Never what was asked or found. `correlationId` is the job's, if the call was about one. */
async function logged<T>(event: string, name: string, work: () => Promise<T>, failed: (value: T) => boolean = () => false, about: (value: T) => string | undefined = () => undefined): Promise<T> {
  const { tenant, clientId, correlationId } = props();
  const from = Date.now();
  const write = (outcome: string, job?: string) => console.log(JSON.stringify({ event, companyId: tenant.caller.companyId, memberId: tenant.caller.memberId, clientId, name, outcome, ms: Date.now() - from, correlationId: job ?? correlationId, request: correlationId }));
  try {
    const value = await work();
    write(failed(value) ? "refused" : "ok", about(value));
    return value;
  } catch (error) {
    write("error");
    if (error instanceof ProtocolError) throw error; // ours, and meant for the app
    logFailure(`${event} ${name}`, error, correlationId);
    throw new ProtocolError(-32603, `Something went wrong on our side. Look where it stands before you try again. Reference: ${correlationId}`);
  }
}

const abilities = (ctx: ServerContext) => (ctx.mcpReq.envelope as Record<string, unknown> | undefined)?.["io.modelcontextprotocol/clientCapabilities"] as Abilities;
const YES_OR_NO = { type: "object" as const, properties: { decision: { type: "string" as const, title: "Your decision", oneOf: [{ const: "approve", title: "Approve and lock the month" }, { const: "not_now", title: "Not now" }] } }, required: ["decision"] };

async function jobOf(jobId: string): Promise<JobView> {
  const out = await readJob(openDoor(env), database(env.DATABASE_URL), props().tenant.caller, jobId);
  // Another shop's job, no job and a role that can't look are one answer, so nothing can be learned from it.
  if (out.status !== "OK" || !out.value) throw new ProtocolError(-32602, "There is no such task");
  return out.value;
}

function addTasksAndEvents({ server }: McpServer): void {
  const onTask = (method: string, answer: (job: JobView) => Record<string, unknown>) =>
    server.setRequestHandler(method, { params: z.object({ taskId: z.string().max(200) }) }, ({ taskId }, ctx) => logged("mcp.task", method, async () => {
      if (!knowsTasks(abilities(ctx))) throw new MissingRequiredClientCapabilityError({ requiredCapabilities: { extensions: { [TASKS]: {} } } });
      return { job: await jobOf(taskId) };
    }, undefined, ({ job }) => job.correlationId).then(({ job }) => answer(job)));
  onTask("tasks/get", asTask);
  onTask("tasks/update", () => ({})); // we ask for nothing through a task
  onTask("tasks/cancel", () => ({})); // taken, and not acted on: the close is the shop's work, not the app's

  server.setRequestHandler("events/list", { params: z.object({}).optional() }, () => logged("mcp.events", "list", async () => listEvents(props().tenant.role)));
  server.setRequestHandler("events/poll", { params: PollParams }, (p, ctx) => logged("mcp.events", p.name.slice(0, 50), async () => {
    const header = ctx.http?.req?.headers.get("mcp-name");
    if (header && header !== p.name) throw new ProtocolError(-32020, "The Mcp-Name header names another event");
    return pollEvents(database(env.DATABASE_URL), props().tenant, p);
  }));
}

const REVIEW = "ui://closebook/review.html";

function addTool(server: McpServer, def: ToolDef): void {
  // The app is shown the schema, and `runTool` checks it, so that a refusal is written down like any other.
  const standard = (def.input as z.ZodObject)["~standard"];
  const shown = { "~standard": { ...standard, validate: (value: unknown) => ({ value }) } } as unknown as z.ZodObject;
  const ui = { ...(def.screen && { resourceUri: REVIEW }), ...(def.hidden && { visibility: ["app" as const] }) };
  registerAppTool(server, def.name, { title: def.title, description: def.description, inputSchema: shown, ...(def.output && { outputSchema: def.output }), annotations: def.annotations, _meta: { ui } }, async (args: unknown, ctx: ServerContext) => {
    const input = args ?? {};
    const able = abilities(ctx);
    const app = { canAsk: canAsk(able), maySign: props().maySign, state: ctx.mcpReq.requestState<string | undefined>(), responses: ctx.mcpReq.inputResponses };
    const run = async (): Promise<ToolResult> => {
      if (!def.annotations.readOnlyHint && (await coordinator(env).paused(props().tenant.caller.companyId))) return refused("STOPPED", "CloseBook is paused");
      return runTool(def, input, contextFor(props(), def.name, input, app));
    };
    const out = await logged("mcp.tool", def.name, run, (r) => "isError" in r && r.isError === true, (r) => ("about" in r ? r.about : undefined));
    if ("sleepUntil" in out) throw new Error(`${def.name} waits for a person, so it can't be offered here`);
    // A look is no job. What an app does for a person is, and the person's own app pays for its model.
    if ("text" in out && !out.isError && !def.annotations.readOnlyHint && !def.hidden) {
      const { tenant, correlationId } = props();
      await recordUsage(env, tenant.caller.companyId, { key: `call:${correlationId}`, correlationId: out.about ?? correlationId, job: `app:${def.name}`, part: "call", work: def.name });
    }
    if ("ask" in out) return inputRequired({ requestState: out.ask.state, inputRequests: { approve: inputRequired.elicit({ message: out.ask.message, requestedSchema: YES_OR_NO }) } }) as never;
    const job = out.task && knowsTasks(able) ? await jobOf(out.task) : null;
    // A month that has already ended is a plain answer. Only running work becomes a task.
    const task = job && !job.ended && { resultType: "task", ...asTask(job) };
    return { ...task, content: forModel(out.text, out.data).map((text) => ({ type: "text" as const, text })), ...(out.data && { structuredContent: out.data }), ...(out.screenOnly && { _meta: { "closebook/screen": out.screenOnly } }), ...(out.isError && { isError: true }) };
  });
}

async function readAs<T>(operation: string, work: (books: LedgerPort, tenant: Tenant) => Promise<T>) {
  const { tenant } = props();
  const out = await logged("mcp.resource", operation, () => openDoor(env).read(tenant.caller, operation, (books) => work(books, tenant)), (o) => o.status !== "OK");
  if (out.status !== "OK") throw new Error(`${out.code}: ${out.reason}. This person's role can't read it.`);
  return out.value;
}
const asJson = (uri: URL, value: unknown) => ({ contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(value, null, 2) }] });

function createServer(): McpServer {
  const server = new McpServer({ name: "closebook", title: "CloseBook", version: "0.1.0" }, { instructions: CONNECTOR_INSTRUCTIONS, capabilities: { extensions: { [TASKS]: {}, [EVENTS]: {} } } });
  addTasksAndEvents(server);
  for (const def of connectorTools) addTool(server, def);

  // The page is the same for everyone and holds no data. It asks for nothing from outside.
  const meta = { ui: { csp: { connectDomains: [], resourceDomains: [] }, prefersBorder: true } };
  registerAppResource(server, "review-screen", REVIEW, { title: "Review screen", description: "Where the owner answers questions and the accountant signs a month", _meta: meta }, async () => ({ contents: [{ uri: REVIEW, mimeType: RESOURCE_MIME_TYPE, text: review.html, _meta: meta }] }));

  server.registerResource("accounts", "closebook://accounts", { title: "Chart of accounts", description: "The categories this shop's books use", mimeType: "application/json" }, async (uri) =>
    asJson(uri, await readAs("read_accounts", async (books, { caller, role }) =>
      (await books.listAccounts(caller)).filter((a) => canSeeAll(role) || !a.ownerOnly).map(({ code, name, kind }) => ({ code, name, kind })))));

  server.registerResource("month-report", new ResourceTemplate("closebook://reports/{period}", { list: undefined }), { title: "One month's report", description: "Income, costs, profit and cash for one month, such as closebook://reports/2026-11", mimeType: "application/json" }, async (uri, { period }) => {
    const month = Period.parse(period);
    return asJson(uri, await readAs("read_report", (ledger, { caller, role, currency }) => monthReport(month, { ledger, caller, role, currency, today: new Date().toISOString().slice(0, 10) })));
  });

  server.registerPrompt("prepare_month_close", { title: "Prepare this month's close", description: "See where a month stands, and get it ready for the accountant", argsSchema: z.object({ period: Period.describe("The month, like 2026-11") }) }, ({ period }) => ({
    messages: [{ role: "user", content: { type: "text", text: `Help me get ${period} ready for my accountant. Use get_close_status first. If nobody has started it, ask me before you use start_close. Then show me the questions from list_open_questions one at a time, and send each of my answers with answer_question, in my own words. At the end, tell me what is still open. Don't answer a question for me.` } }],
  }));
  return server;
}

const { hostname, origin } = new URL(env.BASE_URL);
const handler = createMcpHandler(createServer, { route: "/mcp", allowedHostnames: [hostname], allowedOriginHostnames: [hostname], corsOptions: { origin } });

export async function mcpDoor(request: Request, ctx: ExecutionContext): Promise<Response> {
  if (request.method === "OPTIONS") return handler(request, env, ctx);
  const grant = await grantOf(request, env);
  if (grant instanceof Response) return grant;
  // The token says who signed in and which shop they chose. Whether they still belong there is asked each time.
  const tenant = await tenantOfGrant(env, grant);
  if (!tenant) return new Response("You are no longer a member of this shop", { status: 403 });
  const { companyId, memberId } = tenant.caller;
  if (!(await env.CALLS.limit({ key: `${companyId}:${memberId}` })).success) return new Response("Too many calls. Wait a minute", { status: 429, headers: { "retry-after": "60" } });
  const signs = may(tenant.role, "approve_close") && (await maySign(env, { companyId, memberId, clientId: grant.clientId }));
  const mine: Props = { tenant, clientId: grant.clientId, maySign: signs, correlationId: crypto.randomUUID() };
  return handler(request, env, { props: mine, waitUntil: (p: Promise<unknown>) => ctx.waitUntil(p), passThroughOnException() {} } as unknown as ExecutionContext);
}
