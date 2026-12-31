import type { InjectionKey } from 'vue'

import type { ConversationContext } from './types'
import type { BlockComponentRegistry } from './registry/block-components'
import type { ActionRegistry, BlockRegistry } from '@convui/core'

/*
 * Keys come from the global symbol registry (`Symbol.for`), so a provider and
 * a consumer still meet when a bundle ends up with two copies of @convui/vue.
 * Keep one copy anyway: the process-wide default component registry is per copy.
 */

export const conversationContextKey: InjectionKey<ConversationContext> =
  Symbol.for('convui.conversation')

export const blockRegistryKey: InjectionKey<BlockRegistry> = Symbol.for('convui.blockRegistry')

export const actionRegistryKey: InjectionKey<ActionRegistry> = Symbol.for('convui.actionRegistry')

export const blockComponentsKey: InjectionKey<BlockComponentRegistry> =
  Symbol.for('convui.blockComponents')
