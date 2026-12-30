import { isReservedBlockTypeName } from '@convui/protocol'
import type { Component } from 'vue'

import type { BlockRegistry } from '@convui/core'

import type { RegisterBlockOptions } from '../types'

/**
 * Maps block type keys (or custom block `data.name`) to Vue components.
 * Kept separate from `@convui/core` BlockRegistry schema metadata.
 *
 * Native type keys register built-in renderers. Custom names must not use a
 * reserved native type string — register those under a distinct `data.name`
 * and optionally also under the generic `'custom'` key as a fallback.
 */
export class BlockComponentRegistry {
  private readonly byKey = new Map<string, Component>()

  register(key: string, component: Component): void {
    if (!key) {
      throw new Error('Block component key must be a non-empty string')
    }
    this.byKey.set(key, component)
  }

  get(key: string): Component | undefined {
    return this.byKey.get(key)
  }

  has(key: string): boolean {
    return this.byKey.has(key)
  }

  list(): ReadonlyArray<{ key: string; component: Component }> {
    return Array.from(this.byKey.entries()).map(([key, component]) => ({
      key,
      component,
    }))
  }

  unregister(key: string): boolean {
    return this.byKey.delete(key)
  }

  clear(): void {
    this.byKey.clear()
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
 * When `schemaRegistry` is passed, also stores optional schema metadata there.
 *
 * If `options.schema` is set, `key` must not be a reserved native block type
 * (enforced by `BlockRegistry`).
 */
export function registerBlock(
  key: string,
  options: RegisterBlockOptions,
  schemaRegistry?: BlockRegistry,
  componentRegistry: BlockComponentRegistry = getDefaultBlockComponentRegistry(),
): void {
  if (options.schema && isReservedBlockTypeName(key)) {
    throw new Error(
      `Custom block name "${key}" collides with a native block type; choose a different name`,
    )
  }
  componentRegistry.register(key, options.component)
  if (schemaRegistry) {
    schemaRegistry.register(key, options.schema ? { schema: options.schema } : {})
  }
}
