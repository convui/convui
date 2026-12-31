/**
 * Default size / count limits for protocol validation of untrusted input.
 *
 * Frozen at runtime: schemas capture these values at import time, so mutating
 * the object would only change some checks and leave the rest inconsistent.
 */
export const PROTOCOL_LIMITS = Object.freeze({
  maxBlocksPerMessage: 50,
  maxStringLength: 50_000,
  maxListItems: 200,
  maxTableRows: 100,
  maxTableColumns: 30,
  maxStatsItems: 24,
  maxChecklistItems: 100,
  maxActions: 20,
  /** Approximate via JSON.stringify length of custom block payload. */
  maxCustomPayloadBytes: 100_000,
  /** Approximate via JSON.stringify length of action request / action-item payloads. */
  maxActionPayloadBytes: 100_000,
  /** Approximate via JSON.stringify length of ActionResult.data. */
  maxActionResultDataBytes: 100_000,
  maxIdLength: 128,
  /** Max nesting depth for message.meta and similar JSON trees. */
  maxMetaDepth: 4,
  maxMetaKeys: 64,
  /** Whole message envelope approximate JSON size. */
  maxMessageBytes: 512_000,
  /** Single stream event approximate JSON size. */
  maxStreamEventBytes: 256_000,
  /**
   * block.update patch limits. A patch is merged into `block.data`, so depth and
   * size must allow every field the block schemas accept: the deepest is
   * `actions.items[].payload` (patch → items → item → payload → maxMetaDepth = 7).
   * The merged block is always re-validated against its full schema.
   */
  maxPatchKeys: 64,
  maxPatchDepth: 7,
  maxPatchBytes: 256_000,
  /** Nested object key count at any single level for untrusted JSON trees. */
  maxObjectKeys: 64,
  /** NDJSON transport line / buffer budgets (used by core transport; defined here for one source of truth). */
  maxNdjsonLineBytes: 256_000,
  maxNdjsonBufferBytes: 512_000,
  /** Per-response stream budgets (used by core transport). */
  maxStreamEventsPerResponse: 500,
  maxStreamBytesPerResponse: 2_000_000,
} as const)

export type ProtocolLimits = typeof PROTOCOL_LIMITS

/** Property names rejected on untrusted protocol objects. */
export const DANGEROUS_KEYS = Object.freeze(['__proto__', 'constructor', 'prototype'] as const)

export type DangerousKey = (typeof DANGEROUS_KEYS)[number]
