// Why: the Worker's front door. Nothing is public until customers can sign in (step 20).
import { approvalPage } from "./approval-page.ts";

export { CloseBookWorker } from "./closebook-worker.ts";
export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";

const SHOPS = ["demo-bakery", "demo-toyshop", "demo-grocery"];

export default {
  async fetch(request, env): Promise<Response> {
    const approval = /^\/approve\/([\w-]+\.[\w-]+)$/.exec(new URL(request.url).pathname);
    if (approval) return approvalPage(request, env, approval[1]!);

    // A lab door for the step 16 eval, on this computer only: it opens when .dev.vars sets LAB=on.
    // Never set LAB on a deployed Worker. It has no sign-in.
    const [, lab, foundation, shop] = new URL(request.url).pathname.split("/");
    if (env.LAB !== "on" || request.method !== "POST" || lab !== "lab" || !SHOPS.includes(shop ?? "")) {
      return new Response("Not found", { status: 404 });
    }
    const question = (await request.text()).trim();
    if (!question || question.length > 2000) return new Response("Send a question of up to 2,000 characters", { status: 400 });
    const operationId = crypto.randomUUID();
    if (foundation === "pi") return Response.json(await env.PI_WORKER.getByName(shop!).ask(question, operationId));
    if (foundation === "sdk") return Response.json(await env.SDK_WORKER.getByName(shop!).ask(question, operationId));
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
