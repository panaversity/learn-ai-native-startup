import { describe, expect, it } from "vitest";
import { cleanCompanyId } from "../src/rows";

describe("cleanCompanyId", () => {
  it("accepts a simple id", () => expect(cleanCompanyId("Demo-Kiryana-A")).toBe("demo-kiryana-a"));
  it("refuses empty or missing", () => {
    expect(cleanCompanyId("")).toBeNull();
    expect(cleanCompanyId(null)).toBeNull();
  });
  it("refuses anything that could be SQL or a path", () => {
    expect(cleanCompanyId("a'; drop table notes;--")).toBeNull();
    expect(cleanCompanyId("../b")).toBeNull();
  });
});
