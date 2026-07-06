import { describe, expect, it } from "vitest";
import { designJobYamlPath, designTableBrowseSql } from "./data-client";

describe("designTableBrowseSql", () => {
  it("quotes table names and applies limit", () => {
    expect(designTableBrowseSql("users", 50)).toBe('SELECT * FROM "users" LIMIT 50');
  });

  it("escapes embedded double quotes", () => {
    expect(designTableBrowseSql('weird"name')).toBe('SELECT * FROM "weird""name" LIMIT 100');
  });
});

describe("designJobYamlPath", () => {
  it("returns data/jobs path for job id", () => {
    expect(designJobYamlPath("sync-mock")).toBe("data/jobs/sync-mock.yaml");
  });
});
