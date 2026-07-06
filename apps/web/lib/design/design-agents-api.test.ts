import { describe, expect, it } from "vitest";
import { parseJsonStringArray, stringifyJsonStringArray } from "./design-agents-api";

describe("parseJsonStringArray", () => {
  it("returns empty array for missing values", () => {
    expect(parseJsonStringArray()).toEqual([]);
    expect(parseJsonStringArray("")).toEqual([]);
  });

  it("parses JSON string arrays", () => {
    expect(parseJsonStringArray('["a","b"]')).toEqual(["a", "b"]);
  });

  it("returns empty array for invalid JSON", () => {
    expect(parseJsonStringArray("{not-json")).toEqual([]);
  });
});

describe("stringifyJsonStringArray", () => {
  it("serializes string arrays", () => {
    expect(stringifyJsonStringArray(["design-workflow"])).toBe('["design-workflow"]');
  });
});
