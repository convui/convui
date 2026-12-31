import { isReservedBlockTypeName } from '@convui/protocol'
import type { ZodType } from 'zod'

/**
 * Block registration metadata. `TSchema` preserves the concrete schema type
 * (see `defineBlock` / `InferBlockPayload`); the registry stores it erased.
 */
export type BlockRegistration<TSchema extends ZodType = ZodType> = {
  /** Optional Zod schema for custom / extended payloads. */
  schema?: TSchema
  /** Host metadata (label, renderer hint, etc.). */
  meta?: Record<string, unknown>
}

/**
 * Registry for block types and custom block names.
 * Known protocol types may be registered for metadata;
 * `custom` blocks are looked up by their `data.name`.
 *
 * Registering a **schema** under a native block type name is rejected so custom
 * payloads cannot collide with built-in types.
 */
export class BlockRegistry {
  private readonly byKey = new Map<string, BlockRegistration>()

  register(type: string, registration: BlockRegistration = {}): void {
    if (!type) {
      throw new Error('Block type must be a non-empty string')
    }
    if (registration.schema && isReservedBlockTypeName(type)) {
      throw new Error(
        `Custom block name "${type}" collides with a native block type; choose a different name`,
      )
    }
    this.byKey.set(type, registration)
  }

  get(type: string): BlockRegistration | undefined {
    return this.byKey.get(type)
  }

  has(type: string): boolean {
    return this.byKey.has(type)
  }

  list(): ReadonlyArray<{ type: string; registration: BlockRegistration }> {
    return Array.from(this.byKey.entries()).map(([type, registration]) => ({
      type,
      registration,
    }))
  }

  unregister(type: string): boolean {
    return this.byKey.delete(type)
  }

  clear(): void {
    this.byKey.clear()
  }
}
