// Why: the two foundations of step 16, side by side. It runs on this computer only, and is no part of the product.
export { PiWorker } from "./pi-worker.ts";
export { SdkWorker } from "./sdk-worker.ts";

const SHOPS = ["demo-bakery", "demo-toyshop", "demo-grocery"];

export default {
  async fetch(request: Request, env: LabEnv): Promise<Response> {
    const { pathname, hostname } = new URL(request.url);
    const [, lab, foundation, shop] = pathname.split("/");
    if (hostname !== "localhost" || request.method !== "POST" || lab !== "lab" || !SHOPS.includes(shop ?? "")) return new Response("Not found", { status: 404 });
    const question = (await request.text()).trim();
    if (!question || question.length > 2000) return new Response("Send a question of up to 2,000 characters", { status: 400 });
    const operationId = crypto.randomUUID();
    if (foundation === "pi") return Response.json(await env.PI_WORKER.getByName(shop!).ask(question, operationId));
    if (foundation === "sdk") return Response.json(await env.SDK_WORKER.getByName(shop!).ask(question, operationId));
    return new Response("Not found", { status: 404 });
  },
};
