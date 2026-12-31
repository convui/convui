import { isReservedBlockTypeName } from '@convui/protocol'
import { markRaw, shallowRef, warn, type Component } from 'vue'

import type { BlockRegistry } from '@convui/core'

import type { BlockSchema, RegisterBlockOptions } from '../types'

/** Per-registration options kept next to the component. */
export type BlockComponentOptions = {
  /**
   * The component owns its event vocabulary and reports user intents through
   * `interaction`; its local `action` / `confirm` / `cancel` are not forwarded
   * to the host. When omitted, `BlockRenderer` infers it from the component's
   * declared `emits` (including `mixins` / `extends`). Always set it for async
   * components (`defineAsyncComponent`), whose emits cannot be read up front.
   */
  interactive?: boolean
}

/** A registered component and its options. */
export type BlockComponentEntry = {
  component: Component
  interactive?: boolean
}

/** True for a `defineAsyncComponent` wrapper (its options live in the loaded module). */
export function isAsyncComponent(component: Component): boolean {
  return typeof component === 'object' && component !== null && '__asyncLoader' in component
}

/**
 * Maps block type keys (or custom block `data.name`) to Vue components.
 * Kept separate from `@convui/core` BlockRegistry schema metadata.
 *
 * Native type keys register built-in renderers. Custom names must not use a
 * reserved native type string — register those under a distinct `data.name`
 * and optionally also under the generic `'custom'` key as a fallback.
 *
 * The registry is marked raw (it is never made deeply reactive when stored in
 * a ref or a store), but its lookups are tracked: registering a component after
 * a `BlockRenderer` mounted re-renders that renderer.
 */
export class BlockComponentRegistry {
  private readonly byKey = new Map<string, BlockComponentEntry>()
  /** Bumped on every change so renderers that read the registry re-render. */
  private readonly version = shallowRef(0)

  constructor() {
    markRaw(this)
  }

  register(key: string, component: Component, options: BlockComponentOptions = {}): void {
    if (!key) {
      throw new Error('Block component key must be a non-empty string')
    }
    this.byKey.set(key, {
      component: markRaw(component),
      ...(options.interactive !== undefined ? { interactive: options.interactive } : {}),
    })
    this.version.value += 1
  }

  get(key: string): Component | undefined {
    return this.getEntry(key)?.component
  }

  /** Component and registration options for `key`. */
  getEntry(key: string): BlockComponentEntry | undefined {
    void this.version.value
    return this.byKey.get(key)
  }

  has(key: string): boolean {
    void this.version.value
    return this.byKey.has(key)
  }

  list(): ReadonlyArray<{ key: string; component: Component }> {
    void this.version.value
    return Array.from(this.byKey.entries()).map(([key, entry]) => ({
      key,
      component: entry.component,
    }))
  }

  unregister(key: string): boolean {
    const removed = this.byKey.delete(key)
    if (removed) this.version.value += 1
    return removed
  }

  clear(): void {
    if (this.byKey.size === 0) return
    this.byKey.clear()
    this.version.value += 1
  }
}

/**
 * Create an isolated Vue block-component registry.
 * Prefer one registry per application (or per SSR request) so registrations
 * do not collide across conversations or hosts.
 */
export function createBlockComponentRegistry(): BlockComponentRegistry {
  return new BlockComponentRegistry()
}

/**
 * Process-wide convenience default used when no registry is provided.
 * Mutating it is shared across callers — use `createBlockComponentRegistry`
 * for isolation (SSR, multi-tenant hosts, tests).
 */
const defaultBlockComponents = new BlockComponentRegistry()

export function getDefaultBlockComponentRegistry(): BlockComponentRegistry {
  return defaultBlockComponents
}

/**
 * Register a Vue component for a block type or custom block name.
 *
 * When `schemaRegistry` is passed, the core registration is updated too:
 * - with `schema`, the schema is stored together with `meta` (the given one,
 *   or the one already registered under `key`);
 * - without `schema`, an existing core registration is **kept**, so its
 *   schema keeps validating stream payloads (only `meta`, when given, is
 *   updated); a missing one is created with just `meta`.
 *
 * If `options.schema` is set, `key` must not be a reserved native block type
 * (enforced by `BlockRegistry`).
 */
export function registerBlock<TSchema extends BlockSchema = BlockSchema>(
  key: string,
  options: RegisterBlockOptions<TSchema>,
  schemaRegistry?: BlockRegistry,
  componentRegistry: BlockComponentRegistry = getDefaultBlockComponentRegistry(),
): void {
  if (options.schema && isReservedBlockTypeName(key)) {
    throw new Error(
      `Custom block name "${key}" collides with a native block type; choose a different name`,
    )
  }
  if (options.interactive === undefined && isAsyncComponent(options.component)) {
    warn(
      `registerBlock("${key}"): set \`interactive\` for async components; their emits ` +
        'cannot be inspected, so the legacy action / confirm / cancel vocabulary is used',
    )
  }

  if (schemaRegistry) {
    const existing = schemaRegistry.get(key)
    const meta = options.meta ?? existing?.meta
    if (options.schema) {
      schemaRegistry.register(key, { schema: options.schema, ...(meta ? { meta } : {}) })
    } else if (!existing || options.meta) {
      schemaRegistry.register(key, { ...existing, ...(meta ? { meta } : {}) })
    }
  }

  componentRegistry.register(
    key,
    options.component,
    options.interactive !== undefined ? { interactive: options.interactive } : {},
  )
}
