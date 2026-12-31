import {
  PROTOCOL_LIMITS,
  PROTOCOL_VERSION,
  createFallbackBlock,
  estimateTrustedJsonBytes,
  sanitizePatch,
  type Block,
  type CustomBlock,
  type Message,
  type StreamEvent,
  type ValidationError,
  validateBlock,
  validationError,
} from '@convui/protocol'

import type { BlockRegistry } from '../registries/block-registry'
import type { ApplyStreamOptions, ApplyStreamResult } from './types'

function cloneMessages(messages: readonly Message[]): Message[] {
  return messages.map((m) => ({
    ...m,
    blocks: m.blocks.map((b) => ({ ...b, data: { ...b.data } }) as Block),
    ...(m.meta !== undefined ? { meta: { ...m.meta } } : {}),
  }))
}

function findMessageIndex(messages: readonly Message[], messageId: string): number {
  return messages.findIndex((m) => m.id === messageId)
}

function patchBlockData(block: Block, patch: Record<string, unknown>): Block {
  return {
    ...block,
    data: {
      ...block.data,
      ...patch,
    },
  } as Block
}

function validateIncomingBlock(
  block: unknown,
  mode: 'strict' | 'lenient',
): { block?: Block; errors: ValidationError[] } {
  const result = validateBlock(block, mode)
  if (result.success) {
    return { block: result.data, errors: [] }
  }
  return { errors: result.errors }
}

/**
 * Fields that act as a block's identity beyond `id` / `type`:
 * - `custom.data.name` selects the renderer and host schema (the effective type)
 * - `confirmation.data.actionId` selects the action the user would confirm
 */
function semanticIdentity(block: Block): string | undefined {
  if (block.type === 'custom') return block.data.name
  if (block.type === 'confirmation') return block.data.actionId
  return undefined
}

function semanticIdentityError(existing: Block, next: Block): ValidationError | null {
  if (existing.type !== next.type) return null
  if (semanticIdentity(existing) === semanticIdentity(next)) return null
  return validationError(
    existing.type === 'custom' ? 'block.data.name' : 'block.data.actionId',
    'identity_mutation',
    existing.type === 'custom'
      ? 'custom block name is immutable'
      : 'confirmation block actionId is immutable',
  )
}

/** Order-independent JSON fingerprint of trusted (already validated) data. */
function stableFingerprint(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const obj = v as Record<string, unknown>
      const sorted: Record<string, unknown> = {}
      for (const key of Object.keys(obj).sort()) {
        sorted[key] = obj[key]
      }
      return sorted
    }
    return v
  })
}

/**
 * Identity rule: `id` is always immutable. `type` is immutable except when
 * `allowLenientFallbackRecovery` is set for **internal** lenient validation
 * recovery (host/schema/protocol produced a `fallback` with the same id).
 *
 * Explicit stream payloads that claim `type: 'fallback'` while replacing another
 * type must not pass this flag — that would bypass identity in strict/lenient.
 */
function assertBlockIdentity(
  existing: Block,
  next: Block,
  options: { allowLenientFallbackRecovery?: boolean } = {},
): ValidationError | null {
  if (existing.id !== next.id) {
    return validationError('block.id', 'identity_mutation', 'block id is immutable')
  }
  if (existing.type === next.type) {
    return semanticIdentityError(existing, next)
  }
  if (options.allowLenientFallbackRecovery && next.type === 'fallback') {
    return null
  }
  return validationError(
    'block.type',
    'identity_mutation',
    'block type is immutable (except internal lenient recovery to fallback)',
  )
}

/**
 * Enforce aggregate message limits before committing stream mutations.
 * Uses structural byte estimates (no getters / toJSON).
 */
export function checkMessageAggregateLimits(message: Message): ValidationError[] {
  const errors: ValidationError[] = []
  if (message.blocks.length > PROTOCOL_LIMITS.maxBlocksPerMessage) {
    errors.push(
      validationError(
        'blocks',
        'too_big',
        `blocks exceeds maxBlocksPerMessage (${PROTOCOL_LIMITS.maxBlocksPerMessage})`,
      ),
    )
  }
  const sized = estimateTrustedJsonBytes(message, {
    maxDepth: PROTOCOL_LIMITS.maxMetaDepth + 8,
    maxKeys: PROTOCOL_LIMITS.maxObjectKeys,
    maxBytes: PROTOCOL_LIMITS.maxMessageBytes,
  })
  if (!sized.ok) {
    errors.push(...sized.errors)
  }
  return errors
}

/**
 * Host-registered custom schemas are checked for custom blocks.
 *
 * - No registration / no schema: protocol validation alone is enough.
 * - Schema present + fail + strict: block rejected.
 * - Schema present + fail + lenient: block replaced with fallback (same id).
 */
export function applyCustomSchema(
  block: Block,
  mode: 'strict' | 'lenient',
  blockRegistry?: BlockRegistry,
): { block?: Block; errors: ValidationError[] } {
  if (!blockRegistry || block.type !== 'custom') {
    return { block, errors: [] }
  }

  const custom = block as CustomBlock
  const reg = blockRegistry.get(custom.data.name)
  if (!reg?.schema) {
    return { block, errors: [] }
  }

  const parsed = reg.schema.safeParse(custom.data.payload)
  if (parsed.success) {
    return { block, errors: [] }
  }

  const errors = parsed.error.issues.map((issue) =>
    validationError(
      issue.path.length === 0
        ? 'block.data.payload'
        : `block.data.payload.${issue.path.map(String).join('.')}`,
      String(issue.code),
      issue.message,
    ),
  )

  if (mode === 'strict') {
    return { errors }
  }

  const fallback = createFallbackBlock(custom.id, 'invalid_custom_payload', {
    originalType: `custom:${custom.data.name}`,
    message: errors[0]?.message ?? 'Custom block payload failed schema validation',
  })
  return { block: fallback, errors }
}

/**
 * Apply a validated StreamEvent to a messages array (immutable).
 */
export function applyStreamEvent(
  messages: readonly Message[],
  event: StreamEvent,
  options: ApplyStreamOptions = {},
): ApplyStreamResult {
  const mode = options.validationMode ?? 'strict'
  const next = cloneMessages(messages)
  const errors: ValidationError[] = []

  switch (event.type) {
    case 'message.start': {
      const existing = findMessageIndex(next, event.messageId)
      if (existing !== -1) {
        return { messages: next, ignored: true, errors }
      }
      next.push({
        id: event.messageId,
        role: event.role,
        protocolVersion: event.protocolVersion ?? PROTOCOL_VERSION,
        blocks: [],
      })
      return { messages: next, ignored: false, errors }
    }

    case 'block.append': {
      const idx = findMessageIndex(next, event.messageId)
      if (idx === -1) {
        errors.push(
          validationError(
            'messageId',
            'not_found',
            `No message with id ${event.messageId} for block.append`,
          ),
        )
        return { messages: next, ignored: true, errors }
      }

      const message = next[idx]!
      const duplicate = message.blocks.find((b) => b.id === event.block.id)
      if (duplicate) {
        // Exact replays are idempotent; a different block under a used id is reported.
        if (stableFingerprint(duplicate) !== stableFingerprint(event.block)) {
          errors.push(
            validationError(
              'block.id',
              'duplicate_id',
              `block.append reuses block id ${event.block.id} with different content (use block.replace)`,
            ),
          )
        }
        return { messages: next, ignored: true, errors }
      }

      const validated = validateIncomingBlock(event.block, mode)
      errors.push(...validated.errors)
      if (!validated.block) {
        return { messages: next, ignored: true, errors }
      }

      const customChecked = applyCustomSchema(validated.block, mode, options.blockRegistry)
      errors.push(...customChecked.errors)
      if (!customChecked.block) {
        return { messages: next, ignored: true, errors }
      }

      const candidate: Message = {
        ...message,
        blocks: [...message.blocks, customChecked.block],
      }
      const limitErrors = checkMessageAggregateLimits(candidate)
      if (limitErrors.length > 0) {
        errors.push(...limitErrors)
        return { messages: next, ignored: true, errors }
      }

      next[idx] = candidate
      return { messages: next, ignored: false, errors }
    }

    case 'block.update': {
      const idx = findMessageIndex(next, event.messageId)
      if (idx === -1) {
        errors.push(
          validationError(
            'messageId',
            'not_found',
            `No message with id ${event.messageId} for block.update`,
          ),
        )
        return { messages: next, ignored: true, errors }
      }

      const message = next[idx]!
      const blockIndex = message.blocks.findIndex((b) => b.id === event.blockId)
      if (blockIndex === -1) {
        errors.push(
          validationError(
            'blockId',
            'not_found',
            `No block with id ${event.blockId} for block.update`,
          ),
        )
        return { messages: next, ignored: true, errors }
      }

      const sanitized = sanitizePatch(event.patch)
      if (!sanitized.ok) {
        errors.push(...sanitized.errors)
        return { messages: next, ignored: true, errors }
      }

      const current = message.blocks[blockIndex]!
      const patched = patchBlockData(current, sanitized.patch)

      if (patched.id !== current.id || patched.type !== current.type) {
        errors.push(
          validationError(
            'block',
            'identity_mutation',
            'block.update must not change block id or type',
          ),
        )
        return { messages: next, ignored: true, errors }
      }

      // A patch never degrades an existing block into a fallback, in any mode:
      // invalid patches are rejected and the last valid state is kept.
      const revalidated = validateIncomingBlock(patched, 'strict')
      errors.push(...revalidated.errors)
      if (!revalidated.block) {
        return { messages: next, ignored: true, errors }
      }

      const identityAfterValidate = assertBlockIdentity(current, revalidated.block)
      if (identityAfterValidate) {
        errors.push(identityAfterValidate)
        return { messages: next, ignored: true, errors }
      }

      const customChecked = applyCustomSchema(revalidated.block, 'strict', options.blockRegistry)
      errors.push(...customChecked.errors)
      if (!customChecked.block) {
        return { messages: next, ignored: true, errors }
      }

      const blocks = [...message.blocks]
      blocks[blockIndex] = customChecked.block
      const candidate: Message = { ...message, blocks }
      const limitErrors = checkMessageAggregateLimits(candidate)
      if (limitErrors.length > 0) {
        errors.push(...limitErrors)
        return { messages: next, ignored: true, errors }
      }

      next[idx] = candidate
      return { messages: next, ignored: false, errors }
    }

    case 'block.replace': {
      const idx = findMessageIndex(next, event.messageId)
      if (idx === -1) {
        errors.push(
          validationError(
            'messageId',
            'not_found',
            `No message with id ${event.messageId} for block.replace`,
          ),
        )
        return { messages: next, ignored: true, errors }
      }

      const message = next[idx]!
      const validated = validateIncomingBlock(event.block, mode)
      errors.push(...validated.errors)
      if (!validated.block) {
        return { messages: next, ignored: true, errors }
      }

      const customChecked = applyCustomSchema(validated.block, mode, options.blockRegistry)
      errors.push(...customChecked.errors)
      if (!customChecked.block) {
        return { messages: next, ignored: true, errors }
      }

      const blockIndex = message.blocks.findIndex((b) => b.id === customChecked.block!.id)
      const blocks = [...message.blocks]
      if (blockIndex === -1) {
        blocks.push(customChecked.block)
      } else {
        const existing = blocks[blockIndex]!
        // Internal recovery only: validated type still matches existing, then
        // lenient custom/schema path materialized fallback. Explicit replace
        // payloads with type fallback (or any other type change) are rejected.
        const internalRecovery =
          mode === 'lenient' &&
          validated.block.type === existing.type &&
          validated.block.type !== 'fallback' &&
          customChecked.block.type === 'fallback'
        const identityErr = assertBlockIdentity(existing, customChecked.block, {
          allowLenientFallbackRecovery: internalRecovery,
        })
        if (identityErr) {
          errors.push(identityErr)
          return { messages: next, ignored: true, errors }
        }
        blocks[blockIndex] = customChecked.block
      }

      const candidate: Message = { ...message, blocks }
      const limitErrors = checkMessageAggregateLimits(candidate)
      if (limitErrors.length > 0) {
        errors.push(...limitErrors)
        return { messages: next, ignored: true, errors }
      }

      next[idx] = candidate
      return { messages: next, ignored: false, errors }
    }

    case 'message.complete':
    case 'error':
    case 'done':
      return { messages: next, ignored: false, errors }

    default: {
      const _exhaustive: never = event
      void _exhaustive
      return { messages: next, ignored: true, errors }
    }
  }
}
