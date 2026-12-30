import { PROTOCOL_VERSION, type ActionItem, type Block, type Message } from '@convui/protocol'
import { BlockComponentRegistry } from '@convui/vue'
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'

import {
  ActionsBlock,
  Composer,
  ConfirmationBlock,
  Conversation,
  EmptyState,
  ErrorState,
  installDefaultBlockComponents,
  MessageList,
  ProgressBlock,
  StreamingIndicator,
  THEME_CLASS,
  UI_PACKAGE,
} from '../src/index'

function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

describe('package exports', () => {
  test('UI_PACKAGE export', () => {
    expect(UI_PACKAGE).toBe('@convui/ui')
  })

  test('installDefaultBlockComponents registers built-ins', () => {
    const registry = new BlockComponentRegistry()
    installDefaultBlockComponents(registry)
    expect(registry.has('text')).toBe(true)
    expect(registry.has('markdown')).toBe(true)
    expect(registry.has('actions')).toBe(true)
    expect(registry.has('confirmation')).toBe(true)
    expect(registry.has('progress')).toBe(true)
  })
})

describe('Conversation + EmptyState', () => {
  test('renders themed shell with empty state', () => {
    const shell = mount({
      components: { Conversation, EmptyState },
      template: `
        <Conversation theme="default">
          <template #messages>
            <EmptyState title="Start here" />
          </template>
        </Conversation>
      `,
    })

    expect(shell.find('[data-convui-conversation]').exists()).toBe(true)
    expect(shell.find(`.${THEME_CLASS}`).exists()).toBe(true)
    expect(shell.find('[data-convui-empty]').exists()).toBe(true)
    expect(shell.find('[data-convui-empty]').attributes('role')).toBe('status')
    expect(shell.text()).toContain('Start here')
    shell.unmount()
  })
})

describe('Composer', () => {
  test('submit emits trimmed value and clears input', async () => {
    const wrapper = mount(Composer, {
      props: { modelValue: 'hello' },
    })

    const input = wrapper.find('textarea')
    expect(input.attributes('aria-label')).toBeTruthy()

    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]).toEqual(['hello'])
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([''])
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('')
    wrapper.unmount()
  })

  test('Enter submits; Shift+Enter does not', async () => {
    const wrapper = mount(Composer, { props: { modelValue: 'line' } })
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter', shiftKey: true })
    expect(wrapper.emitted('submit')).toBeUndefined()
    await wrapper.find('textarea').trigger('keydown', { key: 'Enter', shiftKey: false })
    expect(wrapper.emitted('submit')?.[0]).toEqual(['line'])
    wrapper.unmount()
  })

  test('disabled while streaming-like disabled prop', () => {
    const wrapper = mount(Composer, {
      props: { modelValue: 'x', disabled: true },
    })
    expect(wrapper.find('textarea').attributes('disabled')).toBeDefined()
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('MessageList a11y', () => {
  test('has aria-live polite region', () => {
    const messages: Message[] = [
      {
        id: createId('msg'),
        role: 'user',
        protocolVersion: PROTOCOL_VERSION,
        blocks: [{ id: createId('blk'), type: 'text', data: { content: 'Hi' } }],
      },
    ]
    const wrapper = mount(MessageList, {
      props: { messages },
      slots: {
        message: `<template #message="{ message }"><div>{{ message.id }}</div></template>`,
      },
    })
    const root = wrapper.find('[data-convui-message-list]')
    expect(root.attributes('aria-live')).toBe('polite')
    expect(root.attributes('role')).toBe('log')
    wrapper.unmount()
  })
})

describe('ActionsBlock', () => {
  test('click emits action with aria-label', async () => {
    const item: ActionItem = {
      id: createId('act'),
      label: 'Buy now',
      variant: 'primary',
    }
    const block: Block = {
      id: createId('blk'),
      type: 'actions',
      data: { items: [item] },
    }
    const wrapper = mount(ActionsBlock, { props: { block } })
    const button = wrapper.find(`[data-action-id="${item.id}"]`)
    expect(button.attributes('aria-label')).toBe('Buy now')
    await button.trigger('click')
    expect(wrapper.emitted('action')?.[0]?.[0]).toEqual(item)
    wrapper.unmount()
  })
})

describe('ConfirmationBlock', () => {
  test('confirm and cancel emit with labels', async () => {
    const block: Block = {
      id: createId('blk'),
      type: 'confirmation',
      data: {
        actionId: createId('act'),
        title: 'Delete item?',
        message: 'This cannot be undone.',
        confirmLabel: 'Delete',
        cancelLabel: 'Keep',
      },
    }
    const wrapper = mount(ConfirmationBlock, { props: { block } })
    expect(wrapper.find('[data-confirmation-confirm]').attributes('aria-label')).toBe('Delete')
    expect(wrapper.find('[data-confirmation-cancel]').attributes('aria-label')).toBe('Keep')
    await wrapper.find('[data-confirmation-confirm]').trigger('click')
    await wrapper.find('[data-confirmation-cancel]').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('ProgressBlock', () => {
  test('exposes progressbar role and valuemin/max', () => {
    const block: Block = {
      id: createId('blk'),
      type: 'progress',
      data: { value: 40, label: 'Uploading' },
    }
    const wrapper = mount(ProgressBlock, { props: { block } })
    const el = wrapper.find('[data-block-type="progress"]')
    expect(el.attributes('role')).toBe('progressbar')
    expect(el.attributes('aria-valuenow')).toBe('40')
    expect(el.attributes('aria-valuemin')).toBe('0')
    expect(el.attributes('aria-valuemax')).toBe('100')
    expect(el.attributes('aria-label')).toBe('Uploading')
    wrapper.unmount()
  })
})

describe('StreamingIndicator + ErrorState a11y', () => {
  test('streaming indicator is busy status', () => {
    const wrapper = mount(StreamingIndicator)
    const el = wrapper.find('[data-convui-streaming]')
    expect(el.attributes('role')).toBe('status')
    expect(el.attributes('aria-busy')).toBe('true')
    expect(el.attributes('aria-live')).toBe('polite')
    wrapper.unmount()
  })

  test('error state uses alert role', () => {
    const wrapper = mount(ErrorState, {
      props: { message: 'Network failed' },
    })
    expect(wrapper.find('[data-convui-error]').attributes('role')).toBe('alert')
    expect(wrapper.text()).toContain('Network failed')
    wrapper.unmount()
  })
})
