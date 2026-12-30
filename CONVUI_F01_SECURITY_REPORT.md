# CONVUI F01 — Security and Protocol Hardening Report

**Phase:** F01 — Security and Protocol Hardening  
**Reference:** `CONVUI_TECHNICAL_AUDIT.md`  
**Date:** 2026-12-30  
**Status:** Complete — awaiting independent review before F02  
**Constraint honored:** Existing architecture and package layering (`protocol` / `core` / `vue` / `ui`) preserved. No rewrite, no new block types, no npm publish, no push/merge.

---

## 1. Summary

F01 removes the protocol security blockers identified in the technical audit before a first open-source release:

| Audit blocker | Outcome |
|---|---|
| Zod GHSA-mrhx-c7xc-m3w5 (`<4.6.6`) | Migrated to **Zod 4.6.7**; `pnpm audit --prod` clean |
| Missing centralized size/structure limits | Expanded `PROTOCOL_LIMITS` + `inspectUntrustedJson` / `sanitizePatch` |
| Streaming / NDJSON resource risk | Budgets, line/buffer caps, UTF-8 chunk handling, post-merge revalidation |
| Custom block registry/lookup inconsistency | Schema + component lookup aligned; strict/lenient documented; fallback tested |
| Action authorization confusion | Host `ActionRegistry` is sole execution gate; LLM flags are UI hints only |
| Prettier / CI gaps | Format cleaned; CI runs `format:check` + high/critical audit gate |

---

## 2. Modified files (F01 scope)

### Protocol (`packages/protocol`)

- `package.json` — Zod `^4.6.7`
- `src/limits.ts` — expanded `PROTOCOL_LIMITS`, `DANGEROUS_KEYS`
- `src/safe-data.ts` — **new**: `inspectUntrustedJson`, `sanitizePatch`, `isDangerousKey`, `omitDangerousKeys`
- `src/sanitize.ts` — byte estimation helpers
- `src/streaming.ts` — raw-input patch validation (avoids Zod `z.record` dropping `__proto__`)
- `src/message.ts`, `src/action.ts`, `src/validate.ts`, `src/events.ts`
- `src/blocks/actions.ts`, `src/blocks/custom.ts`, other block schemas as needed for limits
- `src/index.ts` — public exports for safe-data / limits
- `tests/security.test.ts` — **new** regression suite
- Existing tests updated for Zod 4 / identity rules

### Core (`packages/core`)

- `package.json` — Zod `^4.6.7`
- `src/conversation/apply-stream.ts` — sanitize patches, revalidate after merge/replace, identity immutability, custom schema path
- `src/transport/http-ndjson.ts` — NDJSON buffer/line limits, event/byte budgets, fragmented UTF-8
- `src/registries/action-registry.ts` — host `authorize` / `requiresConfirmation` / `payloadSchema`
- `src/conversation/engine.ts`, registries, types/index as needed
- `tests/security.test.ts` — **new**
- `tests/streaming.test.ts`, `tests/actions.test.ts`, related updates

### Vue / UI

- `packages/vue/src/components/BlockRenderer.ts` — custom name → `'custom'` fallback lookup
- `packages/vue/tests/BlockRenderer.test.ts` — unregistered custom visual fallback
- `packages/ui/src/installDefaultBlockComponents.ts` / related wiring as needed for consistent custom default

### Docs & CI

- `docs/security.md`, `docs/protocol.md`, `docs/usage.md`, `docs/progress.md`, `README.md`, `CONTRIBUTING.md`
- `.github/workflows/ci.yml` — `format:check` + `pnpm audit --prod --audit-level=high`
- Root `package.json` — `audit:prod` script
- Prettier applied across the monorepo (format gate green)

### Lockfile

- `pnpm-lock.yaml` — consistent Zod 4.6.7 resolution for protocol/core

---

## 3. Fixes implemented

### 3.1 Zod migration (GHSA-mrhx-c7xc-m3w5)

- Upgraded `@convui/protocol` and `@convui/core` to **zod ^4.6.7** (resolved **4.6.7**).
- Adapted Zod 3 → 4 API differences; kept public protocol types stable via explicit unions where Zod 4 inference would widen (`StreamEvent`, `ProtocolEvent`).
- Confirmed advisory path closed: production audit reports **no known vulnerabilities**.

### 3.2 Defensive validation

Central limits live in `PROTOCOL_LIMITS` (single source of truth), including:

- Message / stream-event byte caps
- Patch key count, depth, and bytes
- Action payloads and `ActionResult.data`
- Custom block payloads
- Nested object key counts
- NDJSON line/buffer and per-response event/byte budgets

`inspectUntrustedJson`:

- Runs cheap finite-size gate first for DoS
- Walks for circular refs, non-JSON types, dangerous keys (`__proto__`, `constructor`, `prototype`), depth, and key counts
- Prefers specific codes (e.g. `circular`) when `JSON.stringify` fails

`sanitizePatch` + stream patch schema validate **raw** input before any record coercion (Zod `z.record` silently drops `__proto__` own properties).

### 3.3 Secure streaming

`HttpNdjsonTransport`:

- Caps incomplete buffer and per-line size before `JSON.parse`
- Handles UTF-8 fragmented chunks via `TextDecoder`
- Configurable per-response event and byte budgets (defaults from `PROTOCOL_LIMITS`)
- Validates each event with protocol validators before yield

`applyStreamEvent`:

- Sanitizes patches; revalidates resulting block after update/replace
- Rejects identity mutations (`id` / `type`) on update and replace
- Consistent ignore + error behavior for invalid/duplicate events
- Engine generation / abort semantics unchanged: stale generations do not mutate after cancel or newer send

### 3.4 Custom blocks

- Protocol schema validation + host `BlockRegistry` schema by `data.name`
- Applied consistently on message parse, append, update, replace, and manual injection paths
- **strict:** invalid registered schema → reject / ignore event  
- **lenient:** invalid registered schema → `fallback` block  
- No host schema → protocol validation only  
- Vue: resolve component by `data.name`, else default `'custom'` renderer, else built-in headless custom preview  
- Explicit test for unregistered custom name → default custom renderer

### 3.5 Action security

- Backend/LLM may declare actions; **never** grants execution
- Execution only via host-registered handlers
- Host controls `authorize`, `payloadSchema`, and `requiresConfirmation`
- Protocol `requiresConfirmation` / inbound `confirmed` are **not** trusted as authorization
- Tests cover unknown, unauthorized, invalid payload, required confirmation, and duplicate-call handling expectations
- Docs state backend ACL responsibility for privileged ops

### 3.6 Quality gates

- Expanded security regression tests (protocol + core + vue custom fallback)
- CI includes lint, **format:check**, typecheck, build, test, and **prod audit at high**
- High vulnerabilities are **not** ignored to greenwash CI

---

## 4. Technical decisions and rationale

| Decision | Why |
|---|---|
| Zod 4.6.7 (not stay on 3.x) | Only patched line for GHSA-mrhx-c7xc-m3w5; aligns with audit P0 |
| Validate patches on raw input | Zod record construction drops `__proto__`; raw `Reflect.ownKeys` is required |
| Finite byte check before walk; walk before classifying Infinity | Fast DoS reject for huge JSON; accurate `circular` / type errors when stringify fails |
| Block `id`/`type` immutable under update **and** replace | Prevents stream-time type confusion / renderer swap attacks |
| Host ActionRegistry as client gate only | Separates declaration from authorization; backend remains source of truth for privileged effects |
| Keep layering; no new frameworks/deps beyond Zod bump | F01 scope; architecture already approved |
| `PROTOCOL_LIMITS` owns transport budgets | One place to tune; core reads defaults, allows override |

---

## 5. Public contract changes

**Additive / clarifying (preferred):**

- New exports: `DANGEROUS_KEYS`, `inspectUntrustedJson`, `sanitizePatch`, `isDangerousKey`, `omitDangerousKeys`, related types
- Expanded `PROTOCOL_LIMITS` fields (new keys; existing keys retained)
- `ActionRegistration` documents/uses host `authorize`, `requiresConfirmation`, `payloadSchema`
- `HttpNdjsonTransportOptions` budget overrides
- Explicit `StreamEvent` / `ProtocolEvent` TypeScript unions under Zod 4

**Behavioral tightenings (intentional security):**

- Patches with dangerous or identity keys (`id`, `type`) are rejected
- `block.replace` that changes type of an existing block id is rejected (`identity_mutation`)
- Oversized / non-JSON / circular payloads fail validation where previously they might have been accepted or failed less specifically

**Preserved:**

- Message / block / stream event shapes for valid bounded payloads
- Package boundaries and public Vue/UI component surface for known blocks
- `ValidationMode` `'strict' | 'lenient'` semantics (documented more precisely for custom schemas)

No npm publish in this phase.

---

## 6. Test results (executed 2026-12-30)

Commands run from repo root after F01 fixes + Prettier:

| Command | Result |
|---|---|
| `pnpm build` | **Pass** (protocol, core, vue, ui) |
| `pnpm typecheck` | **Pass** (packages + playground) |
| `pnpm lint` | **Pass** |
| `pnpm test` | **Pass** — protocol 40, core 39, vue 20, ui 15 (**114** unit tests) |
| `pnpm format:check` | **Pass** (after `pnpm format`) |
| `pnpm audit --prod` | **Pass** — No known vulnerabilities found |
| `pnpm audit:prod` (`--audit-level=high`) | **Pass** |

Resolved Zod version under protocol: **4.6.7**.

---

## 7. Remaining vulnerabilities

- **Production dependency audit:** none reported at high/critical (or any severity) as of this run.
- **No accepted high vulns** left in the lockfile path for Zod advisory GHSA-mrhx-c7xc-m3w5.

Supply-chain posture can still change over time; CI gate should keep failing on new high/critical findings.

---

## 8. Known limitations

1. **Client-side ActionRegistry is not a server ACL** — privileged operations must still be authorized on the backend.
2. **Markdown safety** — MVP uses a constrained safe AST; not a full HTML sanitizer (DOMPurify etc.). Hosts rendering HTML elsewhere must sanitize.
3. **Limits are approximate** — byte caps use `JSON.stringify` length (UTF-16 code units), not exact wire encoding.
4. **Zod record quirks** — any future schemas using `z.record` on untrusted objects must continue to inspect raw keys (documented pattern in streaming patches).
5. **No CSP presets / message signing** — still out of scope for MVP (see `docs/security.md`).
6. **Transport auth** — HTTPS and auth headers are host responsibilities when using `HttpNdjsonTransport`.
7. **Workspace has no git metadata in this environment** — report cannot cite commit SHAs; review should be done against the working tree / next commit.

---

## 9. Pending for independent review

Before starting **F02**, reviewers should confirm:

1. Zod 4 migration and public type stability are acceptable for pre-1.0 consumers.
2. Identity immutability on `block.replace` (type change rejected) matches product intent.
3. `PROTOCOL_LIMITS` defaults are appropriate for first OSS publish (or document recommended overrides).
4. Action security model wording in `docs/security.md` / `docs/usage.md` is clear for integrators.
5. CI audit gate policy (`--audit-level=high`) matches release policy.
6. No residual bypass: patches, custom payloads, NDJSON lines, and action payloads all go through dangerous-key / size checks.
7. Whether additional fuzzing or property tests should be scheduled for F02+ (not done in F01).

---

## 10. Phase boundary

**F01 development is stopped.**  
Do not start F02 until this report is reviewed and approved.

---

*End of F01 security report.*
