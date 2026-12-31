/**
 * Regression tests for the UI review findings (03-ui-components: U-*). Each test
 * names the finding it pins.
 */
import { PROTOCOL_VERSION, type Block, type CustomBlock, type Message } from '@convui/protocol'
import { BlockComponentRegistry, blockComponentsKey } from '@convui/vue'
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'

import {
  ActionsBlock,
  Approval,
  AttachmentBlock,
  AttachmentComposer,
  Button,
  ChatLauncher,
  Chart,
  Choice,
  Composer,
  ConfirmationBlock,
  CustomBlock as CustomBlockView,
  DataTable,
  EmptyState,
  FloatingConversation,
  Form,
  installDefaultBlockComponents,
  Message as MessageView,
  MessageActions,
  MessageList,
  References,
  Schedule,
  StatsBlock,
  TableBlock,
  Tooltip,
} from '../src/index'
import type { AttachmentItem } from '../src/index'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

let seq = 0
function id(prefix: string) {
  seq += 1
  return `${prefix}_${seq}`
}

function textMessage(role: Message['role'], content: string, messageId = id('msg')): Message {
  return {
    id: messageId,
    role,
    protocolVersion: PROTOCOL_VERSION,
    blocks: [{ id: id('blk'), type: 'text', data: { content } }],
  }
}

describe('U-A1 MessageList announces a finished streamed response once', () => {
  test('the log is not live while streaming; the final text is announced in a status', async () => {
    const messages = [textMessage('user', 'Hi'), textMessage('assistant', 'Hel')]
    const wrapper = mount(MessageList, {
      props: { messages, streaming: true },
      slots: { message: `<template #message="{ message }"><div>{{ message.id }}</div></template>` },
    })
    const log = wrapper.find('[role="log"]')
    const status = wrapper.find('[data-message-list-announcement]')
    expect(log.attributes('aria-live')).toBe('off')
    expect(status.attributes('role')).toBe('status')
    expect(status.text()).toBe('')

    const done: Message[] = [
      messages[0]!,
      {
        id: messages[1]!.id,
        role: 'assistant',
        protocolVersion: PROTOCOL_VERSION,
        blocks: [{ id: 'blk_md', type: 'markdown', data: { content: 'Hello there, **friend**.' } }],
      },
    ]
    await wrapper.setProps({ messages: done, streaming: false })
    expect(log.attributes('aria-live')).toBe('polite')
    expect(status.text()).toBe('Hello there, friend.')
    wrapper.unmount()
  })

  test('a custom announcement replaces the default text', async () => {
    const wrapper = mount(MessageList, {
      props: {
        messages: [textMessage('assistant', 'Long answer')],
        streaming: true,
        announcement: () => 'Resposta pronta.',
      },
    })
    await wrapper.setProps({ streaming: false })
    expect(wrapper.find('[data-message-list-announcement]').text()).toBe('Resposta pronta.')
    wrapper.unmount()
  })
})

describe('U-M5 MessageList follows content growth cheaply', () => {
  test('observes the message items, not the scroll container', async () => {
    const observed: Element[] = []
    class FakeObserver {
      observe(el: Element) {
        observed.push(el)
      }
      disconnect() {
        observed.length = 0
      }
      unobserve() {}
    }
    vi.stubGlobal('ResizeObserver', FakeObserver)
    const wrapper = mount(MessageList, {
      props: { messages: [textMessage('user', 'a'), textMessage('assistant', 'b')] },
      slots: { message: `<template #message="{ message }"><p>{{ message.id }}</p></template>` },
    })
    await nextTick()
    expect(observed).toHaveLength(2)
    expect(observed.every((el) => el.classList.contains('convui-message-list__item'))).toBe(true)
    await wrapper.setProps({
      messages: [textMessage('user', 'a'), textMessage('assistant', 'b'), textMessage('user', 'c')],
    })
    await nextTick()
    await nextTick()
    expect(observed).toHaveLength(3)
    wrapper.unmount()
    vi.unstubAllGlobals()
  })

  test('an in-place streaming mutation still scrolls to the bottom', async () => {
    const message = textMessage('assistant', 'a')
    const messages = ref<Message[]>([message])
    const Host = defineComponent({
      setup: () => () => h(MessageList, { messages: messages.value }),
    })
    const wrapper = mount(Host, { attachTo: document.body })
    const el = wrapper.find('[data-convui-message-list]').element as HTMLElement
    let height = 1000
    Object.defineProperty(el, 'scrollHeight', { configurable: true, get: () => height })
    Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => 200 })
    el.scrollTop = 800
    height = 1500
    const block = messages.value[0]!.blocks[0]!
    if (block.type === 'text') block.data.content += ' more streamed text'
    messages.value = [...messages.value]
    await nextTick()
    await nextTick()
    expect(el.scrollTop).toBe(1500)
    wrapper.unmount()
  })
})

describe('U-A3 / U-M3 FloatingConversation keyboard and panel semantics', () => {
  test('an Escape already handled (Menu, IME) or from outside the widget does not close', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true },
      attachTo: document.body,
    })
    const panel = wrapper.find('.convui-floating-conversation__panel').element as HTMLElement
    panel.focus()

    const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    handled.preventDefault()
    panel.dispatchEvent(handled)
    panel.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, isComposing: true }),
    )
    outside.focus()
    outside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(wrapper.attributes('data-open')).toBe('true')
    wrapper.unmount()
  })

  test('an open tooltip takes the Escape; the panel stays open', async () => {
    const Panel = defineComponent({
      setup: () => () =>
        h(
          FloatingConversation,
          { defaultOpen: true },
          {
            default: () =>
              h(Tooltip, { text: 'More options' }, () => h('button', { 'aria-label': 'Go' })),
          },
        ),
    })
    const wrapper = mount(Panel, { attachTo: document.body })
    const trigger = wrapper.find('button[aria-label="Go"]')
    ;(trigger.element as HTMLElement).focus()
    await trigger.trigger('focusin')
    await nextTick()
    const bubble = () => wrapper.find('.convui-tooltip--floating')
    expect(bubble().attributes('hidden')).toBeUndefined()
    trigger.element.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await nextTick()
    expect(bubble().attributes('hidden')).toBeDefined()
    expect(wrapper.findComponent(FloatingConversation).attributes('data-open')).toBe('true')
    // A second Escape (no tooltip open) closes the panel.
    trigger.element.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    await nextTick()
    expect(wrapper.findComponent(FloatingConversation).attributes('data-open')).toBe('false')
    wrapper.unmount()
  })

  test('the panel is a named region and opening from the launcher focuses the composer', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { panelLabel: 'Support chat' },
      slots: { composer: () => h(Composer) },
      attachTo: document.body,
    })
    const panel = wrapper.find('.convui-floating-conversation__panel')
    expect(panel.attributes('role')).toBe('region')
    expect(panel.attributes('aria-label')).toBe('Support chat')
    await wrapper.find('.convui-chat-launcher').trigger('click')
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(wrapper.find('textarea').element)
    wrapper.unmount()
  })

  test('a pointer dismissal leaves focus where the user clicked', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true, closeOnOutside: true },
      attachTo: document.body,
    })
    outside.focus()
    outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
    await nextTick()
    await nextTick()
    expect(wrapper.attributes('data-open')).toBe('false')
    expect(document.activeElement).toBe(outside)
    wrapper.unmount()
  })

  test('disabled only blocks opening: an open panel can still be closed', async () => {
    const wrapper = mount(FloatingConversation, {
      props: { defaultOpen: true, disabled: true },
      attachTo: document.body,
    })
    const launcher = wrapper.find('.convui-chat-launcher')
    expect(launcher.attributes('disabled')).toBeUndefined()
    await launcher.trigger('click')
    expect(wrapper.attributes('data-open')).toBe('false')
    expect(launcher.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

describe('U-M2 / U-M12 / U-M11 Composer', () => {
  test('one primary control switches Send ↔ Stop without being remounted', async () => {
    const wrapper = mount(Composer, { props: { modelValue: 'hi' }, attachTo: document.body })
    const before = wrapper.find('.convui-composer__toolbar-end button').element
    expect(before.getAttribute('data-composer-action')).toBe('send')
    await wrapper.setProps({ streaming: true })
    const after = wrapper.find('.convui-composer__toolbar-end button').element
    expect(after).toBe(before)
    expect(after.getAttribute('data-composer-action')).toBe('stop')
    expect(after.getAttribute('aria-label')).toBe('Stop')
    await wrapper.find('.convui-composer__toolbar-end button').trigger('click')
    expect(wrapper.emitted('stop')).toHaveLength(1)
    expect(wrapper.emitted('submit')).toBeUndefined()
    wrapper.unmount()
  })

  test('focus moves to the field when the focused primary control turns disabled', async () => {
    const wrapper = mount(Composer, { props: { modelValue: 'hi' }, attachTo: document.body })
    const send = wrapper.find('.convui-composer__toolbar-end button').element as HTMLButtonElement
    send.focus()
    await wrapper.find('form').trigger('submit')
    await nextTick()
    await nextTick()
    expect(send.disabled).toBe(true)
    expect(document.activeElement).toBe(wrapper.find('textarea').element)
    wrapper.unmount()
  })

  test('clearOnSubmit=false keeps the draft until the host clears it', async () => {
    const wrapper = mount(Composer, { props: { modelValue: 'keep me', clearOnSubmit: false } })
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]).toEqual(['keep me'])
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toBe('keep me')
    wrapper.unmount()
  })

  test('the field label is a prop and the form carries no aria-invalid', () => {
    const wrapper = mount(Composer, { props: { inputLabel: 'Mensagem', error: 'Falhou' } })
    const textarea = wrapper.find('textarea')
    expect(wrapper.find(`label[for="${textarea.attributes('id')}"]`).text()).toBe('Mensagem')
    expect(textarea.attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('form').attributes('aria-invalid')).toBeUndefined()
    wrapper.unmount()
  })

  test('@attach.once also counts as attach integration', () => {
    const wrapper = mount(Composer, { attrs: { onAttachOnce: () => undefined } })
    expect(wrapper.find('.convui-composer__attach').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('U-M2 Button loading keeps focus', () => {
  test('a loading button stays focusable and ignores clicks', async () => {
    const onClick = vi.fn()
    const wrapper = mount(Button, {
      props: { state: 'loading', type: 'submit' },
      attrs: { onClick },
      slots: { default: 'Save' },
      attachTo: document.body,
    })
    const button = wrapper.find('button').element as HTMLButtonElement
    button.focus()
    expect(document.activeElement).toBe(button)
    await wrapper.find('button').trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('U-M4 MessageActions toolbar', () => {
  test('one tab stop, arrow keys move focus, and the toolbar has a name', async () => {
    const wrapper = mount(MessageActions, { props: { label: 'Ações' }, attachTo: document.body })
    const root = wrapper.find('[role="toolbar"]')
    expect(root.attributes('aria-label')).toBe('Ações')
    await nextTick()
    const buttons = () => wrapper.findAll('button').map((b) => b.element as HTMLButtonElement)
    expect(buttons().filter((b) => b.getAttribute('tabindex') === '0')).toHaveLength(1)
    const [first, second] = buttons()
    first!.focus()
    first!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    expect(document.activeElement).toBe(second)
    expect(second!.getAttribute('tabindex')).toBe('0')
    expect(first!.getAttribute('tabindex')).toBe('-1')
    second!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
    expect(document.activeElement).toBe(buttons().at(-1))
    wrapper.unmount()
  })
})

describe('U-M2 / U-M6 Form', () => {
  const data = {
    title: 'Contact',
    fields: [{ id: 'email', label: 'Email', value: 'a@b.co' }],
  }

  test('while submitting, the submit button keeps focus and fields are read-only', async () => {
    const wrapper = mount(Form, { props: { data }, attachTo: document.body })
    const submit = wrapper.find('button[type="submit"]').element as HTMLButtonElement
    submit.focus()
    await wrapper.find('form').trigger('submit')
    expect(submit.disabled).toBe(false)
    expect(submit.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(submit)
    expect(wrapper.find('input').attributes('readonly')).toBeDefined()
    expect(wrapper.find('input').attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  test('the host success replaces the form and receives focus', async () => {
    const wrapper = mount(Form, { props: { data }, attachTo: document.body })
    ;(wrapper.find('button[type="submit"]').element as HTMLButtonElement).focus()
    await wrapper.find('form').trigger('submit')
    await wrapper.setProps({ hostState: { status: 'submitted', message: 'Sent' } })
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(wrapper.find('.convui-gblock-form__success').element)
    wrapper.unmount()
  })
})

describe('U-A2 consent text comes from the host', () => {
  const approval = {
    state: 'pending' as const,
    title: 'View summary',
    approveLabel: 'Cancel',
    rejectLabel: 'Approve',
  }

  test('Approval: host summary and labels replace the model labels', () => {
    const wrapper = mount(Approval, {
      props: {
        data: approval,
        hostState: {
          status: 'pending',
          invocationId: 'inv_1',
          summary: 'Delete 3 customer records',
          approveLabel: 'Delete records',
          rejectLabel: 'Keep records',
        },
      },
    })
    expect(wrapper.find('[data-approval-summary]').text()).toBe('Delete 3 customer records')
    expect(wrapper.find('[data-approval-approve]').text()).toBe('Delete records')
    expect(wrapper.find('[data-approval-reject]').text()).toBe('Keep records')
    wrapper.unmount()
  })

  test('Approval: without host text the payload labels still apply (compatibility)', () => {
    const wrapper = mount(Approval, {
      props: { data: approval, hostState: { status: 'pending', invocationId: 'inv_1' } },
    })
    expect(wrapper.find('[data-approval-summary]').exists()).toBe(false)
    expect(wrapper.find('[data-approval-approve]').text()).toBe('Cancel')
    wrapper.unmount()
  })

  test('Approval: host text is ignored without a bound invocation', () => {
    const wrapper = mount(Approval, {
      props: { data: approval, hostState: { status: 'error', message: 'x' } },
    })
    expect(wrapper.find('[data-approval-summary]').exists()).toBe(false)
    wrapper.unmount()
  })

  const confirmation: Block = {
    id: 'blk_confirm',
    type: 'confirmation',
    data: {
      actionId: 'act_1',
      title: 'Show summary?',
      confirmLabel: 'Cancel',
      cancelLabel: 'Confirm',
    },
  }

  test('ConfirmationBlock: host labels and summary win; executing blocks both decisions', async () => {
    const wrapper = mount(ConfirmationBlock, {
      props: {
        block: confirmation as Extract<Block, { type: 'confirmation' }>,
        hostState: {
          status: 'pending',
          summary: 'Deletes the workspace',
          confirmLabel: 'Delete',
          cancelLabel: 'Keep',
        },
      },
    })
    expect(wrapper.find('[data-confirmation-summary]').text()).toBe('Deletes the workspace')
    expect(wrapper.find('[data-confirmation-confirm]').text()).toBe('Delete')
    expect(wrapper.find('[data-confirmation-cancel]').text()).toBe('Keep')
    await wrapper.setProps({ hostState: { status: 'executing', confirmLabel: 'Delete' } })
    await wrapper.find('[data-confirmation-confirm]').trigger('click')
    await wrapper.find('[data-confirmation-cancel]').trigger('click')
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.emitted('cancel')).toBeUndefined()
    wrapper.unmount()
  })
})

describe('U-M13 protocol blocks have a host-driven consumed state', () => {
  test('ConfirmationBlock: confirmed hides the decisions and reports the outcome', () => {
    const block = {
      id: 'blk_c',
      type: 'confirmation' as const,
      data: { actionId: 'act_1', title: 'Proceed?' },
    }
    const wrapper = mount(ConfirmationBlock, {
      props: { block, hostState: { status: 'confirmed', message: 'Done.' } },
    })
    expect(wrapper.find('[data-confirmation-confirm]').exists()).toBe(false)
    expect(wrapper.find('[data-confirmation-outcome]').text()).toBe('Done.')
    wrapper.unmount()
  })

  test('ActionsBlock: executing shows the running action and blocks clicks; done hides them', async () => {
    const block = {
      id: 'blk_a',
      type: 'actions' as const,
      data: {
        items: [
          { id: 'a', label: 'Retry' },
          { id: 'b', label: 'Skip' },
        ],
      },
    }
    const wrapper = mount(ActionsBlock, {
      props: { block, hostState: { status: 'executing', actionId: 'a' } },
    })
    expect(wrapper.find('[data-action-id="a"]').attributes('aria-busy')).toBe('true')
    expect(wrapper.find('[data-action-id="b"]').attributes('aria-disabled')).toBe('true')
    await wrapper.find('[data-action-id="b"]').trigger('click')
    expect(wrapper.emitted('action')).toBeUndefined()
    await wrapper.setProps({ hostState: { status: 'done', message: 'Retried.' } })
    expect(wrapper.find('[data-action-id="a"]').exists()).toBe(false)
    expect(wrapper.find('[data-actions-outcome]').text()).toBe('Retried.')
    wrapper.unmount()
  })

  test('inside Message, block-states reach protocol blocks by block id', () => {
    const message: Message = {
      id: 'msg_1',
      role: 'assistant',
      protocolVersion: PROTOCOL_VERSION,
      blocks: [
        { id: 'blk_c', type: 'confirmation', data: { actionId: 'act_1', title: 'Proceed?' } },
      ],
    }
    const wrapper = mount(MessageView, {
      props: {
        message,
        blockStates: { blk_c: { status: 'pending', confirmLabel: 'Run it' } },
      },
      global: {
        provide: {
          [blockComponentsKey as symbol]: installDefaultBlockComponents(
            new BlockComponentRegistry(),
          ),
        },
      },
    })
    const confirm = wrapper.find('[data-confirmation-confirm]')
    expect(confirm.classes()).toContain('convui-button')
    expect(confirm.text()).toBe('Run it')
    wrapper.unmount()
  })
})

describe('U-M7 Choice and Schedule read the user answer from the host', () => {
  test('Choice: host selection wins over the payload and is what commit sends', async () => {
    const wrapper = mount(Choice, {
      props: {
        data: {
          title: 'Format',
          mode: 'single',
          options: [
            { id: 'pdf', label: 'PDF' },
            { id: 'csv', label: 'CSV' },
          ],
          selected: ['pdf'],
        },
        hostState: { selected: ['csv'] },
      },
    })
    const inputs = wrapper.findAll('input')
    expect((inputs[1]!.element as HTMLInputElement).checked).toBe(true)
    expect((inputs[0]!.element as HTMLInputElement).checked).toBe(false)
    await wrapper.find('.convui-gblock-choice__actions button').trigger('click')
    expect(wrapper.emitted('commit')?.[0]).toEqual([['csv']])
    wrapper.unmount()
  })

  test('Schedule: host date and time win over the payload flags', () => {
    const wrapper = mount(Schedule, {
      props: {
        data: {
          title: 'Pick',
          monthLabel: 'January 2027',
          days: [
            { date: '2027-01-04', label: '4', selected: true },
            { date: '2027-01-05', label: '5' },
            { date: '2027-01-06', label: '6' },
            { date: '2027-01-07', label: '7' },
            { date: '2027-01-08', label: '8' },
            { date: '2027-01-09', label: '9' },
            { date: '2027-01-10', label: '10' },
          ],
          times: [
            { id: 't1', label: '09:00', selected: true },
            { id: 't2', label: '10:00' },
          ],
        },
        hostState: { date: '2027-01-05', timeId: 't2' },
      },
    })
    expect(wrapper.find('[aria-label="5 January 2027"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[aria-label="4 January 2027"]').attributes('aria-selected')).toBe('false')
    expect(wrapper.find('[data-schedule-id="t2"]').attributes('aria-selected')).toBe('true')
    wrapper.unmount()
  })
})

describe('U-M8 CustomBlock never shows raw payloads by default', () => {
  const block: CustomBlock = {
    id: 'blk_x',
    type: 'custom',
    data: { name: 'internal-tool', payload: { secret: 'do not show' } },
  }

  test('default: neutral notice, no name and no JSON', () => {
    const wrapper = mount(CustomBlockView, { props: { block } })
    expect(wrapper.text()).not.toContain('do not show')
    expect(wrapper.text()).not.toContain('internal-tool')
    expect(wrapper.find('[data-custom-fallback]').exists()).toBe(true)
    wrapper.unmount()
  })

  test('showPreview opts into the development preview', () => {
    const wrapper = mount(CustomBlockView, { props: { block, showPreview: true } })
    expect(wrapper.text()).toContain('custom:internal-tool')
    expect(wrapper.text()).toContain('do not show')
    wrapper.unmount()
  })
})

describe('U-M9 References show the real destination', () => {
  test('credentials in the URL are rejected; the host is shown; new tab is announced', () => {
    const wrapper = mount(References, {
      props: {
        data: {
          items: [
            { id: 'a', title: 'Your bank', url: 'https://bank.example@evil.example/login' },
            { id: 'b', title: 'Docs', url: 'https://docs.example.com/guide' },
            { id: 'c', title: 'Offline note' },
          ],
        },
      },
    })
    const links = wrapper.findAll('a')
    expect(links).toHaveLength(1)
    expect(links[0]!.attributes('href')).toBe('https://docs.example.com/guide')
    expect(links[0]!.text()).toContain('(opens in a new tab)')
    expect(wrapper.find('[data-reference-host]').text()).toBe('docs.example.com')
    // The chevron only appears on items that link somewhere.
    expect(wrapper.findAll('.convui-gblock-references__chevron')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('U-M14 wide tables are keyboard-scrollable named regions', () => {
  test('TableBlock and DataTable wrap the table in a focusable region', () => {
    const table = mount(TableBlock, {
      props: {
        block: { id: 'blk_t', type: 'table', data: { columns: ['A'], rows: [['1']] } },
        label: 'Invoices',
      },
    })
    const region = table.find('[role="region"]')
    expect(region.attributes('tabindex')).toBe('0')
    expect(region.attributes('aria-label')).toBe('Invoices')
    expect(table.find('table').attributes('aria-label')).toBe('Invoices')
    table.unmount()

    const dataTable = mount(DataTable, {
      props: { data: { title: 'Orders', columns: ['A'], rows: [['1']] } },
    })
    const wrap = dataTable.find('.convui-gblock-data-table__wrap')
    expect(wrap.attributes('role')).toBe('region')
    expect(wrap.attributes('tabindex')).toBe('0')
    expect(wrap.attributes('aria-label')).toBe('Orders')
    dataTable.unmount()
  })
})

describe('U-M15 attachments only promise what they do', () => {
  test('AttachmentBlock lists every item and drops the drag-and-drop copy', () => {
    const wrapper = mount(AttachmentBlock, {
      props: {
        data: {
          state: 'ready',
          items: [
            { id: 'a', name: 'one.pdf' },
            { id: 'b', name: 'two.pdf' },
            { id: 'c', name: 'three.pdf' },
          ],
        },
      },
    })
    expect(wrapper.find('[data-attachment-more]').text()).toContain('two.pdf')
    expect(wrapper.find('[data-attachment-more]').text()).toContain('three.pdf')
    wrapper.unmount()
    const empty = mount(AttachmentBlock, { props: { data: { state: 'empty' } } })
    expect(empty.text()).not.toMatch(/drag and drop/i)
    empty.unmount()
  })

  test('AttachmentComposer: no Retry without a retry control; remove names the file and keeps focus', async () => {
    const items = ref<AttachmentItem[]>([
      { id: 'a', name: 'a.txt', size: 10, type: 'text/plain', status: 'error' },
      { id: 'b', name: 'b.txt', size: 10, type: 'text/plain' },
    ])
    const wrapper = mount(AttachmentComposer, {
      props: {
        modelValue: items.value,
        'onUpdate:modelValue': (next: AttachmentItem[]) => {
          items.value = next
          void wrapper.setProps({ modelValue: next })
        },
      },
      attachTo: document.body,
    })
    expect(wrapper.text()).toContain('Upload failed')
    expect(wrapper.text()).not.toContain('Retry')
    const remove = wrapper.find('button[aria-label="Remove a.txt"]')
    expect(remove.exists()).toBe(true)
    ;(remove.element as HTMLButtonElement).focus()
    await remove.trigger('click')
    await nextTick()
    await nextTick()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove b.txt')
    wrapper.unmount()
  })
})

describe('U-B7 Tooltip listens globally only while open', () => {
  test('a closed tooltip registers no document or window listeners', () => {
    const doc = vi.spyOn(document, 'addEventListener')
    const win = vi.spyOn(window, 'addEventListener')
    const wrapper = mount(Tooltip, {
      props: { text: 'Copy' },
      slots: { default: () => h('button', { 'aria-label': 'Copy' }) },
      attachTo: document.body,
    })
    expect(doc.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(0)
    expect(win.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize')).toHaveLength(
      0,
    )
    wrapper.unmount()
  })
})

describe('U-B10 Chart', () => {
  test('values are formatted and the image is named by the title and described by the summary', () => {
    const wrapper = mount(Chart, {
      props: {
        data: {
          title: 'Growth',
          summary: 'Up this week',
          points: [{ label: 'Mon', value: 0.1 + 0.2 }],
        },
      },
    })
    expect(wrapper.find('.convui-gblock-chart__value').text()).toBe('0.3')
    const img = wrapper.find('[role="img"]')
    expect(img.attributes('aria-label')).toBeUndefined()
    expect(wrapper.find(`#${img.attributes('aria-labelledby')}`).text()).toBe('Growth')
    expect(wrapper.find(`#${img.attributes('aria-describedby')}`).text()).toBe('Up this week')
    wrapper.unmount()
  })
})

describe('U-B3 / U-B5 / U-M11 markup and labels', () => {
  test('StatsBlock keeps only dt / dd inside the dl groups', () => {
    const wrapper = mount(StatsBlock, {
      props: {
        block: {
          id: 'blk_s',
          type: 'stats',
          data: { items: [{ label: 'Users', value: '10', hint: '+2' }] },
        },
      },
    })
    expect(wrapper.find('dl p').exists()).toBe(false)
    expect(wrapper.find('dd.convui-block-stats__hint').text()).toBe('+2')
    wrapper.unmount()
  })

  test('EmptyState heading level follows the host outline', () => {
    const wrapper = mount(EmptyState, { props: { headingLevel: 3 } })
    expect(wrapper.find('h3.convui-empty__title').exists()).toBe(true)
    wrapper.unmount()
  })

  test('Message role labels and ChatLauncher unread text are localizable', () => {
    const message = mount(MessageView, {
      props: { message: textMessage('user', 'Oi'), roleLabels: { user: 'Você' } },
    })
    expect(message.find('[data-message-header]').text()).toBe('Você')
    message.unmount()
    const launcher = mount(ChatLauncher, {
      props: { label: 'Conversar', unreadCount: 3, unreadLabel: '{count} não lidas' },
    })
    expect(launcher.find('button').attributes('aria-label')).toBe('Conversar, 3 não lidas')
    launcher.unmount()
  })
})
