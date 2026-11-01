# Security and workflow plan

## Threat model
Protect against unauthorized users, malicious group members, account takeover, stolen devices, compromised browsers, storage enumeration, admin misuse, XSS, supply-chain compromise, upload malware, metadata leakage, spam and denial of service. Explicitly accept that an infected endpoint or malicious browser extension may expose plaintext. Never promise hack-proof software.

## Encryption launch gate
An audited implementation of a modern E2EE protocol is mandatory before claiming private E2EE. Verify multi-device sender/recipient envelopes, signed device keys, key changes, group rekeying, attachments and revocation. No custom cryptography or admin backdoor. Account recovery cannot silently restore unavailable private keys. Never send plaintext in push or server logs.

## Message workflow
Authenticate -> verify active membership -> establish device sessions -> encrypt locally -> submit idempotent ciphertext -> server persists and publishes realtime event -> recipient fetches and decrypts locally -> authenticated delivery/read receipts. Handle offline retries, out-of-order events, duplicates, revoked devices and disappearing-message expiry.

## File workflow
Select -> check client limits -> reserve server quota -> locally encrypt -> upload ciphertext privately -> server checks ciphertext size and authorized path -> finalize -> send key envelope via E2EE message -> recipient fetches/decrypts. Server cannot safely sniff original plaintext MIME or inspect E2EE media; optionally verify original file in trusted client and be clear that client claims can be forged. For stronger malware inspection, require explicit user consent to an alternative non-E2EE processing route, with clear privacy disclosure.

## Story workflow
Select audience -> choose 10/20/30 seconds -> trim/validate client-side -> optional trusted processing of plaintext only with informed opt-in -> encrypt -> upload -> publish -> enforce per-viewer access and 24h expiry -> delete after retention period. When only encrypted media is visible server-side, server cannot independently validate actual video duration; enforce ciphertext size and metadata and clearly disclose the limitation.

## Admin workflow
Admin signs in with MFA -> server checks permissions -> view aggregate health and reports -> change file policy/status durations -> append immutable audit event -> publish settings version. Admin can view only voluntarily submitted report evidence, not private message plaintext. Separate support and security roles.

## Release checklist
Threat-model review; independent cryptographic review; RLS negative tests; storage authorization tests; CSP/XSS audit; MFA; load and abuse tests; backups/restore drill; data deletion and retention tests; privacy/terms; logging and incident response; dependency scanning; penetration test; monitoring and alerts. Maintain staging and production separation.
