import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { E2EE_DISCLOSURE, USERNAME_PATTERN } from "@/lib/validation";

function lastRouteId(path: string): string | undefined {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  return router.matchRoutes(path).at(-1)?.routeId;
}

describe("Phase 1 rules", () => {
  it("routes sign-in, inbox, profile and admin instead of falling back to not found", () => {
    for (const path of ["/auth", "/inbox", "/profile", "/admin"]) {
      const id = lastRouteId(path);
      expect(id, path).toBeDefined();
      expect(id, path).not.toBe(rootRouteId);
    }
  });

  it("never claims end-to-end encryption is live (spec launch gate)", () => {
    expect(E2EE_DISCLOSURE).toContain("not yet enabled");
    expect(/end-to-end encrypted/i.test(E2EE_DISCLOSURE)).toBe(false);
    expect(/end-to-end encryption is enabled/i.test(E2EE_DISCLOSURE)).toBe(false);
  });

  it("accepts only safe usernames", () => {
    expect(USERNAME_PATTERN.test("muktesh_p")).toBe(true);
    expect(USERNAME_PATTERN.test("ab")).toBe(false);
    expect(USERNAME_PATTERN.test("Bad Name!")).toBe(false);
    expect(USERNAME_PATTERN.test("x".repeat(25))).toBe(false);
    expect(USERNAME_PATTERN.test("ok_name_123")).toBe(true);
  });
});
