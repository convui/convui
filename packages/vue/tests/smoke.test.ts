import { expect, test } from 'vitest'

import {
  VUE_PACKAGE,
  useConversation,
  useMessage,
  useConversationContext,
  useBlockRegistry,
  useActionRegistry,
  registerBlock,
  BlockComponentRegistry,
  createBlockComponentRegistry,
  BlockRenderer,
  MessageRenderer,
  ConversationProvider,
} from '../src/index'

test('VUE_PACKAGE export', () => {
  expect(VUE_PACKAGE).toBe('@convui/vue')
})

test('public API surface is defined', () => {
  expect(typeof useConversation).toBe('function')
  expect(typeof useMessage).toBe('function')
  expect(typeof useConversationContext).toBe('function')
  expect(typeof useBlockRegistry).toBe('function')
  expect(typeof useActionRegistry).toBe('function')
  expect(typeof registerBlock).toBe('function')
  expect(typeof createBlockComponentRegistry).toBe('function')
  expect(BlockComponentRegistry).toBeTypeOf('function')
  expect(BlockRenderer).toBeTruthy()
  expect(MessageRenderer).toBeTruthy()
  expect(ConversationProvider).toBeTruthy()
})
