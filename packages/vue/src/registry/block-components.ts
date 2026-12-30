import type { Component } from 'vue'

import type { BlockRegistry } from '@convui/core'

import type { RegisterBlockOptions } from '../types'

/**
 * Maps block type keys (or custom block `data.name`) to Vue components.
 * Kept separate from `@convui/core` BlockRegistry schema metadata.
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

/** Process-wide default used when no registry is provided. */
const defaultBlockComponents = new BlockComponentRegistry()

export function getDefaultBlockComponentRegistry(): BlockComponentRegistry {
  return defaultBlockComponents
}

/**
 * Register a Vue component for a block type or custom block name.
 * When `schemaRegistry` is passed, also stores optional schema metadata there.
 */
export function registerBlock(
  key: string,
  options: RegisterBlockOptions,
  schemaRegistry?: BlockRegistry,
  componentRegistry: BlockComponentRegistry = getDefaultBlockComponentRegistry(),
): void {
  componentRegistry.register(key, options.component)
  if (schemaRegistry) {
    schemaRegistry.register(key, options.schema ? { schema: options.schema } : {})
  }
}
