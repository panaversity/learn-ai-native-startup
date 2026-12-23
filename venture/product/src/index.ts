// Why: the Worker's front door. Each way in works out for itself who is calling: a session, a token, a signature or a linked number.
import { api } from "./api.ts";
import { approvalPage } from "./approval-page.ts";
import { authorizeApp, forAiApps } from "./auth.ts";
import { mcpDoor } from "./mcp.ts";
import { opsSwitch } from "./ops.ts";
import { guarded, readWithin } from "./front.ts";
import { uploadPage } from "./upload-page.ts";
import { whatsappWebhook } from "./channels/whatsapp.ts";
import { pages } from "./pages.ts";
import { feedbackPage } from "./feedback.ts";
import { recordsPage } from "./records-page.ts";
import { bankFeed, consume, onSchedule, type Work } from "./events.ts";

export { CloseBookWorker } from "./closebook-worker.ts";
export { MonthlyClose } from "./closing/monthly-close.ts";
export { Coordinator } from "./coordinator.ts";
export { ReviewDrafts } from "./screens/drafts.ts";
export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";

const SHOPS = ["demo-bakery", "demo-toyshop", "demo-grocery"];

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { pathname, hostname } = new URL(request.url);
  if (pathname.startsWith("/api/v1/")) return api(request, env);
  if (pathname === "/channels/whatsapp") return whatsappWebhook(request, env);
  if (pathname === "/mcp") return mcpDoor(request, ctx);
  if (forAiApps(pathname)) return authorizeApp(request, env);
  if (pathname === "/ops/switch") return opsSwitch(request, env);
  if (pathname === "/records" || pathname === "/records/undo") return recordsPage(request, env);
  if (pathname === "/feedback") return feedbackPage(request, env);
  const shown = await pages(request, env);
  if (shown) return shown;

  const approval = /^\/approve\/([\w-]+\.[\w-]+)$/.exec(pathname);
  if (approval) return approvalPage(request, env, approval[1]!);

  const receipt = /^\/receipt\/([\w-]+\.[\w-]+)$/.exec(pathname);
  if (receipt) return uploadPage(request, env, receipt[1]!);

  const feed = /^\/events\/([a-z0-9-]{1,40})\/bank-feed$/.exec(pathname);
  if (feed) return bankFeed(request, env, feed[1]!);

  // A lab door for the step 16 eval, with no sign-in. It opens when .dev.vars sets LAB=on, and only on this computer.
  const [, lab, foundation, shop] = pathname.split("/");
  if (env.LAB !== "on" || hostname !== "localhost" || request.method !== "POST" || lab !== "lab" || !SHOPS.includes(shop ?? "")) {
    return new Response("Not found", { status: 404 });
  }
  const question = (await request.text()).trim();
  if (!question || question.length > 2000) return new Response("Send a question of up to 2,000 characters", { status: 400 });
  const operationId = crypto.randomUUID();
  if (foundation === "pi") return Response.json(await env.PI_WORKER.getByName(shop!).ask(question, operationId));
  if (foundation === "sdk") return Response.json(await env.SDK_WORKER.getByName(shop!).ask(question, operationId));
  return new Response("Not found", { status: 404 });
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const whole = await readWithin(request);
    return guarded(whole ? await route(whole, env, ctx) : new Response("That is too large", { status: 413 }));
  },
  queue: (batch, env) => consume(batch, env),
  scheduled: (event, env) => onSchedule(env, event.cron, new Date(event.scheduledTime)),
} satisfies ExportedHandler<Env, Work>;
