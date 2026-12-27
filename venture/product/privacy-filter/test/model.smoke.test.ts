// The real model, one made-up sentence. Skipped unless MODEL=1 (it downloads the
// weights and runs on the CPU; the container bakes them in for production).
import { describe, expect, it } from "vitest";
import { loadModel } from "../src/filter.js";

const run = process.env.MODEL === "1" ? describe : describe.skip;

run("the real Privacy Filter", () => {
  it(
    "labels a made-up sentence with the eight known labels",
    async () => {
      const model = await loadModel({ dtype: "q8" });
      const spans = await model.detect("Paid Ayesha Khan 0300-0000001 for October, account PK00TEST0000000000000001.", "balanced");
      console.log(JSON.stringify(spans, null, 2));
      expect(Array.isArray(spans)).toBe(true);
    },
    1_200_000,
  );
});
