"use client";

import { usePathname } from "@/lib/routing/client-router";
import { useFeature } from "@/hooks/domains/features/use-feature";

/**
 * True only while the user is inside the Design surface — on a `/design` route.
 * Design sidebar sections gate on this rather than the feature flag alone.
 */
export function useInDesign(): boolean {
  const designEnabled = useFeature("design");
  const pathname = usePathname();
  return designEnabled && !!pathname && (pathname === "/design" || pathname.startsWith("/design/"));
}
