import { describe, expect, it, vi } from "vitest";
import { designPreviewPath, designPreviewUrl } from "./design-api";

vi.mock("@/lib/config", () => ({
  getBackendConfig: () => ({ apiBaseUrl: "http://localhost:8080" }),
}));

describe("designPreviewPath", () => {
  it("returns API-relative preview base with trailing slash", () => {
    expect(designPreviewPath("proj-1")).toBe("/api/v1/design/projects/proj-1/preview/");
    expect(designPreviewPath("proj-1", "ws-1")).toBe(
      "/api/v1/design/projects/proj-1/preview/?workspaceId=ws-1",
    );
  });
});

describe("designPreviewUrl", () => {
  it("returns absolute preview URL from backend config", () => {
    expect(designPreviewUrl("proj-1")).toBe(
      "http://localhost:8080/api/v1/design/projects/proj-1/preview/",
    );
    expect(designPreviewUrl("proj-1", "ws-1")).toBe(
      "http://localhost:8080/api/v1/design/projects/proj-1/preview/?workspaceId=ws-1",
    );
  });
});
