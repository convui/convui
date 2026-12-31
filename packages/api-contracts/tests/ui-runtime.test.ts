// @vitest-environment jsdom
/**
 * F03.1 R4 — runtime consumer contracts for @convui/ui and @convui/vue,
 * loaded from the compiled dist entrypoints: emitted event payloads and slot
 * props match the published declarations.
 */
import { ConversationEngine, MockTransport } from '@convui/core'
import type { ActionItem, Block, Message as MessageModel } from '@convui/protocol'
import {
  Button,
  Composer,
  ConfirmationBlock,
  Conversation,
  CustomBlock,
  ErrorState,
  Menu,
  Message,
  MessageList,
  Selection,
  Skeleton,
  Tooltip,
  installDefaultBlockComponents,
} from '@convui/ui'
import {
  ConversationProvider,
  createBlockComponentRegistry,
  type ConversationContext,
} from '@convui/vue'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import { describe, expect, test } from 'vitest'

const actionItem: ActionItem = { id: 'approve', label: 'Approve', payload: { id: 1 } }
const actionsBlock: Block = {
  id: 'blk_actions',
  type: 'actions',
  data: { items: [actionItem] },
}
const confirmationBlock: Block = {
  id: 'blk_confirm',
  type: 'confirmation',
  data: { actionId: 'approve', title: 'Sure?' },
}
const message: MessageModel = {
  id: 'msg_1',
  role: 'assistant',
  protocolVersion: 1,
  blocks: [actionsBlock, confirmationBlock],
}

describe('@convui/ui emits (dist)', () => {
  test('Composer emits update:modelValue and submit with string payloads', async () => {
    const wrapper = mount(Composer, { props: { modelValue: '' } })
    const textarea = wrapper.find('textarea')
    await textarea.setValue('  hello  ')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['  hello  '])
    await textarea.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('submit')).toEqual([['hello']])
    wrapper.unmount()
  })

  test('Selection emits update:modelValue with the checked boolean', async () => {
    const wrapper = mount(Selection, { props: { label: 'Agree', modelValue: false } })
    await wrapper.find('input').setValue(true)
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    wrapper.unmount()
  })

  test('Menu emits select with the item value; disabled items are inert', async () => {
    const wrapper = mount(Menu, {
      props: {
        items: [
          { label: 'Copy', value: 'copy' },
          { label: 'Delete', value: 'delete', disabled: true },
        ],
      },
    })
    const buttons = wrapper.findAll('button')
    await buttons[0]!.trigger('click')
    await buttons[1]!.trigger('click')
    expect(wrapper.emitted('select')).toEqual([['copy']])
    wrapper.unmount()
  })

  test('ConfirmationBlock emits confirm / cancel without payload', async () => {
    const wrapper = mount(ConfirmationBlock, { props: { block: confirmationBlock } })
    await wrapper.find('[data-confirmation-confirm]').trigger('click')
    await wrapper.find('[data-confirmation-cancel]').trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([[]])
    expect(wrapper.emitted('cancel')).toEqual([[]])
    wrapper.unmount()
  })

  test('Message re-emits block events with (item, block) / (block) payloads', async () => {
    const blockComponents = installDefaultBlockComponents(createBlockComponentRegistry())
    const engine = new ConversationEngine({ transport: new MockTransport({ delayMs: 0 }) })
    const wrapper = mount(ConversationProvider, {
      props: { engine, blockComponents },
      slots: { default: () => h(Message, { message }) },
    })
    const messageWrapper = wrapper.findComponent(Message)
    await wrapper.find('[data-action-id="approve"]').trigger('click')
    await wrapper.find('[data-confirmation-confirm]').trigger('click')
    await wrapper.find('[data-confirmation-cancel]').trigger('click')
    expect(messageWrapper.emitted('action')).toEqual([[actionItem, actionsBlock]])
    expect(messageWrapper.emitted('confirm')).toEqual([[confirmationBlock]])
    expect(messageWrapper.emitted('cancel')).toEqual([[confirmationBlock]])
    wrapper.unmount()
  })
})

describe('@convui/ui slots and props (dist)', () => {
  test('Conversation renders named slots', () => {
    const wrapper = mount(Conversation, {
      props: { theme: 'dark' },
      slots: {
        header: () => h('span', { id: 'h' }, 'header'),
        messages: () => h('span', { id: 'm' }, 'messages'),
        composer: () => h('span', { id: 'c' }, 'composer'),
        footer: () => h('span', { id: 'f' }, 'footer'),
      },
    })
    for (const id of ['h', 'm', 'c', 'f']) {
      expect(wrapper.find(`#${id}`).exists()).toBe(true)
    }
    expect(wrapper.classes()).toContain('convui-theme--dark')
    wrapper.unmount()
  })

  test('MessageList slot props: message per item, empty slot when empty', () => {
    const seen: string[] = []
    const list = mount(MessageList, {
      props: { messages: [message] },
      slots: {
        message: (props: { message: MessageModel }) => {
          seen.push(props.message.id)
          return h('span', props.message.id)
        },
      },
    })
    expect(seen).toEqual(['msg_1'])
    list.unmount()

    const empty = mount(MessageList, {
      props: { messages: [] },
      slots: { empty: () => h('span', { id: 'empty' }, 'none') },
    })
    expect(empty.find('#empty').exists()).toBe(true)
    empty.unmount()
  })

  test('Message block slot receives { block, message }', () => {
    const seen: Array<[string, string]> = []
    const wrapper = mount(Message, {
      props: { message },
      slots: {
        block: (props: { block: Block; message: MessageModel }) => {
          seen.push([props.block.id, props.message.id])
          return h('span')
        },
      },
    })
    expect(seen).toEqual([
      ['blk_actions', 'msg_1'],
      ['blk_confirm', 'msg_1'],
    ])
    wrapper.unmount()
  })

  test('CustomBlock default slot receives { block, payload }', () => {
    let payload: unknown
    const wrapper = mount(CustomBlock, {
      props: {
        block: { id: 'blk_c', type: 'custom', data: { name: 'product-card', payload: { t: 1 } } },
      },
      slots: {
        default: (props: { payload: unknown }) => {
          payload = props.payload
          return h('span')
        },
      },
    })
    expect(payload).toEqual({ t: 1 })
    wrapper.unmount()
  })

  test('ErrorState exposes a retry slot (no retry event)', () => {
    const wrapper = mount(ErrorState, {
      props: { title: 'Oops' },
      slots: { retry: () => h(Button, null, { default: () => 'Retry' }) },
    })
    expect(wrapper.text()).toContain('Retry')
    wrapper.unmount()
  })

  test('Composer send-label slot, Skeleton lines, Tooltip text', () => {
    const composer = mount(Composer, { slots: { 'send-label': () => 'Go' } })
    expect(composer.text()).toContain('Go')
    composer.unmount()

    const skeleton = mount(Skeleton, { props: { lines: 4 } })
    expect(skeleton.findAll('.convui-skeleton__line')).toHaveLength(4)
    skeleton.unmount()

    const tooltip = mount(Tooltip, { props: { text: 'Help' } })
    expect(tooltip.text()).toBe('Help')
    tooltip.unmount()
  })

  test('ConversationProvider default slot receives { conversation }', () => {
    let received: ConversationContext | undefined
    const wrapper = mount(ConversationProvider, {
      props: { transport: new MockTransport({ delayMs: 0 }), conversationId: 'slot-props' },
      slots: {
        default: (props: { conversation: ConversationContext }) => {
          received = props.conversation
          return h('span')
        },
      },
    })
    expect(received?.engine.conversationId).toBe('slot-props')
    wrapper.unmount()
  })
})
