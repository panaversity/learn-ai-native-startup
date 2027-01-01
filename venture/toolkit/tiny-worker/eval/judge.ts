// Why: Promptfoo's own way to call Gemini doesn't wait in our line, and the free plan would refuse it.

import { askGemini, fromGemini } from "../src/gemini.ts";

export default class Judge {
  private readonly model: string;
  constructor(options: { config?: { model?: string } }) {
    this.model = options.config?.model ?? "";
  }
  id() {
    return `judge:${this.model}`;
  }
  async callApi(prompt: string) {
    try {
      // Promptfoo sends a talk as JSON, or plain text.
      let said = [{ role: "user", content: prompt }];
      try { const read = JSON.parse(prompt); if (Array.isArray(read)) said = read; } catch { /* plain text */ }
      const reply = await askGemini(this.model, process.env.GEMINI_API_KEY ?? "", {
        contents: [{ role: "user", parts: said.map((m) => ({ text: m.content })) }],
        generationConfig: { responseMimeType: "application/json" },
      });
      return { output: fromGemini(reply, 0).content.map((b) => (b.type === "text" ? b.text : "")).join("") };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }
}
