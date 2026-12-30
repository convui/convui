import { PROTOCOL_VERSION, type ActionItem, type Block, type Message } from '@convui/protocol'
import { createId } from '@convui/core'
import { defineComponent, h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'

import {
  BlockRenderer,
  MessageRenderer,
  registerBlock,
  BlockComponentRegistry,
  ConversationProvider,
} from '../src/index'
import { MockTransport } from '@convui/core'

function textBlock(content: string): Block {
  return {
    id: createId('blk'),
    type: 'text',
    data: { content },
  }
}

describe('BlockRenderer', () => {
  test('renders text block content', () => {
    const block = textBlock('Hello world')
    const wrapper = mount(BlockRenderer, { props: { block } })
    expect(wrapper.text()).toContain('Hello world')
    expect(wrapper.find('[data-block-type="text"]').exists()).toBe(true)
  })

  test('renders fallback reason', () => {
    const block: Block = {
      id: createId('blk'),
      type: 'fallback',
      data: { reason: 'unknown_type', message: 'could not parse' },
    }
    const wrapper = mount(BlockRenderer, { props: { block } })
    expect(wrapper.find('[data-fallback-reason]').text()).toBe('unknown_type')
    expect(wrapper.find('[data-fallback-message]').text()).toBe('could not parse')
  })

  test('emits action from actions block', async () => {
    const item: ActionItem = {
      id: createId('act'),
      label: 'Buy',
      variant: 'primary',
    }
    const block: Block = {
      id: createId('blk'),
      type: 'actions',
      data: { items: [item] },
    }
    const wrapper = mount(BlockRenderer, { props: { block } })
    await wrapper.find(`[data-action-id="${item.id}"]`).trigger('click')
    expect(wrapper.emitted('action')?.[0]?.[0]).toEqual(item)
  })

  test('emits confirm and cancel from confirmation block', async () => {
    const block: Block = {
      id: createId('blk'),
      type: 'confirmation',
      data: {
        actionId: createId('act'),
        title: 'Delete?',
        confirmLabel: 'Yes',
        cancelLabel: 'No',
      },
    }
    const wrapper = mount(BlockRenderer, { props: { block } })
    await wrapper.find('[data-confirmation-confirm]').trigger('click')
    await wrapper.find('[data-confirmation-cancel]').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  test('markdown is rendered as plain text, not HTML', () => {
    const block: Block = {
      id: createId('blk'),
      type: 'markdown',
      data: { content: '<script>alert(1)</script>' },
    }
    const wrapper = mount(BlockRenderer, { props: { block } })
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.text()).toContain('<script>alert(1)</script>')
  })

  test('MessageRenderer iterates blocks', () => {
    const message: Message = {
      id: createId('msg'),
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [textBlock('A'), textBlock('B')],
    }
    const wrapper = mount(MessageRenderer, { props: { message } })
    expect(wrapper.findAll('[data-block-type="text"]')).toHaveLength(2)
    expect(wrapper.text()).toContain('A')
    expect(wrapper.text()).toContain('B')
    expect(wrapper.find('[data-message-role="assistant"]').exists()).toBe(true)
  })
})

describe('custom block via provider registry', () => {
  test('custom component renders for registered custom block', () => {
    const components = new BlockComponentRegistry()
    const ProductCard = defineComponent({
      name: 'ProductCard',
      props: {
        block: { type: Object, required: true },
      },
      setup(props) {
        return () =>
          h(
            'div',
            { 'data-product-card': true },
            String(
              (props.block as { data: { name: string; payload: { title: string } } }).data.payload
                .title,
            ),
          )
      },
    })

    registerBlock('product-card', { component: ProductCard }, undefined, components)

    const block: Block = {
      id: createId('blk'),
      type: 'custom',
      data: {
        name: 'product-card',
        payload: { title: 'Widget' },
      },
    }

    const Child = defineComponent({
      setup() {
        return () => h(BlockRenderer, { block })
      },
    })

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              ConversationProvider,
              {
                transport: new MockTransport({ delayMs: 0 }),
                blockComponents: components,
              },
              { default: () => h(Child) },
            )
        },
      }),
    )

    expect(wrapper.find('[data-product-card]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Widget')
    wrapper.unmount()
  })

  test('unregistered custom name falls back to default custom renderer', () => {
    const components = new BlockComponentRegistry()
    const DefaultCustom = defineComponent({
      name: 'DefaultCustom',
      props: {
        block: { type: Object, required: true },
      },
      setup(props) {
        return () =>
          h(
            'div',
            { 'data-default-custom': true },
            String((props.block as { data: { name: string } }).data.name),
          )
      },
    })
    registerBlock('custom', { component: DefaultCustom }, undefined, components)

    const block: Block = {
      id: createId('blk'),
      type: 'custom',
      data: {
        name: 'unknown-widget',
        payload: { x: 1 },
      },
    }

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              ConversationProvider,
              {
                transport: new MockTransport({ delayMs: 0 }),
                blockComponents: components,
              },
              {
                default: () => h(BlockRenderer, { block }),
              },
            )
        },
      }),
    )

    expect(wrapper.find('[data-default-custom]').exists()).toBe(true)
    expect(wrapper.text()).toContain('unknown-widget')
    wrapper.unmount()
  })

  test('custom name colliding with native type does not use native renderer (F01-R4)', () => {
    const components = new BlockComponentRegistry()
    const TextComp = defineComponent({
      name: 'TextComp',
      props: { block: { type: Object, required: true } },
      setup: () => () => h('div', { 'data-native-text': true }, 'NATIVE'),
    })
    const DefaultCustom = defineComponent({
      name: 'DefaultCustom',
      props: { block: { type: Object, required: true } },
      setup: (props) => () =>
        h(
          'div',
          { 'data-default-custom': true },
          String((props.block as { data: { name: string } }).data.name),
        ),
    })
    registerBlock('text', { component: TextComp }, undefined, components)
    registerBlock('custom', { component: DefaultCustom }, undefined, components)

    // Bypass protocol schema to simulate a hostile/legacy payload that used a reserved name.
    const block = {
      id: createId('blk'),
      type: 'custom',
      data: { name: 'text', payload: { content: 'nope' } },
    } as Block

    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              ConversationProvider,
              {
                transport: new MockTransport({ delayMs: 0 }),
                blockComponents: components,
              },
              { default: () => h(BlockRenderer, { block }) },
            )
        },
      }),
    )

    expect(wrapper.find('[data-native-text]').exists()).toBe(false)
    expect(wrapper.find('[data-default-custom]').exists()).toBe(true)
    wrapper.unmount()
  })
})
