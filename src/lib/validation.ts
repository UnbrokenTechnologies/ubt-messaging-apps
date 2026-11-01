export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, "_");
}

// Security rule (spec, LOVABLE_MASTER_PROMPT.md): never launch with E2EE claims
// until an audited Signal-protocol implementation is integrated.
export const E2EE_DISCLOSURE =
  "End-to-end encryption is under development and not yet enabled. Messages are protected in transit, but this app must not be trusted as E2EE yet.";
