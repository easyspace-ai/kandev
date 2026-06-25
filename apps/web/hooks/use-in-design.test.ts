import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

let designEnabled = false;
let pathname = "/";

vi.mock("@/hooks/domains/features/use-feature", () => ({
  useFeature: () => designEnabled,
}));
vi.mock("@/lib/routing/client-router", () => ({
  usePathname: () => pathname,
}));

import { useInDesign } from "./use-in-design";

function run(): boolean {
  return renderHook(() => useInDesign()).result.current;
}

describe("useInDesign", () => {
  afterEach(() => {
    designEnabled = false;
    pathname = "/";
  });

  it("is false in the regular workspace even when the design feature is enabled", () => {
    designEnabled = true;
    pathname = "/";
    expect(run()).toBe(false);
  });

  it("is true on the design dashboard and design sub-routes", () => {
    designEnabled = true;
    pathname = "/design";
    expect(run()).toBe(true);
    pathname = "/design/projects/p1";
    expect(run()).toBe(true);
    pathname = "/design/setup";
    expect(run()).toBe(true);
  });

  it("is false on /design routes when the design feature is disabled", () => {
    designEnabled = false;
    pathname = "/design";
    expect(run()).toBe(false);
  });

  it("does not match a route that merely starts with the word design", () => {
    designEnabled = true;
    pathname = "/designer";
    expect(run()).toBe(false);
  });
});
