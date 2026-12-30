import type { InjectionKey } from 'vue'

import type { ConversationContext } from './types'
import type { BlockComponentRegistry } from './registry/block-components'
import type { ActionRegistry, BlockRegistry } from '@convui/core'

export const conversationContextKey: InjectionKey<ConversationContext> =
  Symbol('convui.conversation')

export const blockRegistryKey: InjectionKey<BlockRegistry> = Symbol('convui.blockRegistry')

export const actionRegistryKey: InjectionKey<ActionRegistry> = Symbol('convui.actionRegistry')

export const blockComponentsKey: InjectionKey<BlockComponentRegistry> =
  Symbol('convui.blockComponents')
