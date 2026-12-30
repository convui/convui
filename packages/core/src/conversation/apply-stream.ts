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
 * Identity rule: id is immutable; type is immutable except for lenient
 * validation recovery that materializes a `fallback` block with the same id.
 */
function assertBlockIdentity(existing: Block, next: Block): ValidationError | null {
  if (existing.id !== next.id) {
    return validationError('block.id', 'identity_mutation', 'block id is immutable')
  }
  if (existing.type !== next.type && next.type !== 'fallback') {
    return validationError(
      'block.type',
      'identity_mutation',
      'block type is immutable (except recovery to fallback)',
    )
  }
  return null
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
      if (message.blocks.some((b) => b.id === event.block.id)) {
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

      const revalidated = validateIncomingBlock(patched, mode)
      errors.push(...revalidated.errors)
      if (!revalidated.block) {
        return { messages: next, ignored: true, errors }
      }

      const identityAfterValidate = assertBlockIdentity(current, revalidated.block)
      if (identityAfterValidate) {
        errors.push(identityAfterValidate)
        return { messages: next, ignored: true, errors }
      }

      const customChecked = applyCustomSchema(revalidated.block, mode, options.blockRegistry)
      errors.push(...customChecked.errors)
      if (!customChecked.block) {
        return { messages: next, ignored: true, errors }
      }

      const identityAfterCustom = assertBlockIdentity(current, customChecked.block)
      if (identityAfterCustom) {
        errors.push(identityAfterCustom)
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
        const identityErr = assertBlockIdentity(existing, customChecked.block)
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
