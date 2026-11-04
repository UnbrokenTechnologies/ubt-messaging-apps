import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STORY_DURATIONS } from "@/lib/stories.functions";
import { E2EE_DISCLOSURE } from "@/lib/validation";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");

describe("Phase 2-5 rules", () => {
  it("routes for contacts, stories and chat exist", () => {
    expect(read("src/routes/_authenticated/contacts.tsx")).toContain("createFileRoute");
    expect(read("src/routes/_authenticated/stories.tsx")).toContain("createFileRoute");
    expect(read("src/routes/_authenticated/inbox.$conversationId.tsx")).toContain("createFileRoute");
  });

  it("enforces story video duration choices of exactly 10, 20 or 30 seconds", () => {
    expect([...STORY_DURATIONS].sort((a, b) => a - b)).toEqual([10, 20, 30]);
    // The publish handler rejects anything outside the allowed set.
    expect(read("src/lib/stories.functions.ts")).toContain("STORY_DURATIONS as readonly number[]");
  });

  it("keeps the E2EE launch gate: chat UI still shows the honest disclosure", () => {
    expect(E2EE_DISCLOSURE).toContain("not yet enabled");
    expect(read("src/routes/_authenticated/inbox.$conversationId.tsx")).toContain("E2EE_DISCLOSURE");
    expect(read("src/routes/_authenticated/route.tsx")).toMatch(/not\s+yet\s+enabled/);
    expect(read("src/routes/_authenticated/inbox.index.tsx")).toMatch(/not\s+yet\s+enabled/);
  });

  it("cannot enable the e2ee flag from the admin console before the audited protocol lands", () => {
    const source = read("src/lib/admin.functions.ts");
    expect(source).toContain("e2ee");
    expect(source).toContain("cannot be enabled until an audited implementation");
  });

  it("writes an audit event for every admin mutation", () => {
    const source = read("src/lib/admin.functions.ts");
    for (const fn of [
      "adminSuspendUser",
      "adminReinstateUser",
      "adminResolveReport",
      "adminSetFeatureFlag",
      "adminSetUploadPolicy",
      "adminGrantRole",
      "adminRevokeRole",
    ]) {
      const start = source.indexOf(`export const ${fn}`);
      expect(start, fn).toBeGreaterThan(-1);
      const next = source.indexOf("export const", start + 1);
      const body = source.slice(start, next === -1 ? undefined : next);
      expect(body, `${fn} must writeAudit`).toContain("writeAudit");
    }
  });

  it("keeps admin functions away from message content", () => {
    const source = read("src/lib/admin.functions.ts");
    expect(source).not.toMatch(/from\(["']messages["']/);
    expect(source).not.toContain('select("ciphertext');
  });

  it("rate-limits message sending and chat requests server-side", () => {
    expect(read("src/lib/messaging.functions.ts")).toContain("consume_rate_limit");
    expect(read("src/lib/contacts.functions.ts")).toContain("consume_rate_limit");
  });

  it("media is stored honestly as plaintext, not labelled as E2EE", () => {
    const source = read("src/lib/media.functions.ts");
    expect(source).toContain('encryption_scheme: "plaintext"');
  });
});
