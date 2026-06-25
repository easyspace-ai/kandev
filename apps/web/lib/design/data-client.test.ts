import { describe, expect, it } from "vitest";
import { designTableBrowseSql } from "./data-client";

describe("designTableBrowseSql", () => {
  it("quotes table names and applies limit", () => {
    expect(designTableBrowseSql("users", 50)).toBe('SELECT * FROM "users" LIMIT 50');
  });

  it("escapes embedded double quotes", () => {
    expect(designTableBrowseSql('weird"name')).toBe('SELECT * FROM "weird""name" LIMIT 100');
  });
});
