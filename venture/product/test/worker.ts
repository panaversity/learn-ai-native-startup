import { DurableObject } from "cloudflare:workers";
class NotBuilt extends DurableObject {
  async ask(_question: string, _operationId: string): Promise<{ status: string; text?: string }> { throw new Error("not built"); }
  async result(_operationId: string): Promise<{ status: string; text?: string } | null> { return null; }
}
export class PiWorker extends NotBuilt {}
export class SdkWorker extends NotBuilt {}
export default {};
