/**
 * F04 Primitives — SSR and hydration. Each primitive is rendered to HTML on the
 * "server", then hydrated in jsdom; Vue reports any mismatch through
 * `console.warn` / `console.error`, which fails the test.
 */
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

import {
  AttachmentComposer,
  Button,
  ChatLauncher,
  ExecutionState,
  FloatingConversation,
  Icon,
  IconButton,
  Menu,
  MessageActions,
  MessageBubble,
  Selection,
  Skeleton,
  StatusBadge,
  Suggestions,
  TextField,
  Tooltip,
} from '../src/index'

type Case = [string, Component, Record<string, unknown>, Record<string, () => unknown>?]

const CASES: Case[] = [
  [
    'Button',
    Button,
    { iconStart: 'send', state: 'loading', loadingLabel: 'Saving' },
    { default: () => 'Save' },
  ],
  ['IconButton', IconButton, { label: 'Copy', icon: 'copy', variant: 'solid' }],
  ['Icon', Icon, { name: 'alert', label: 'Warning' }],
  [
    'TextField',
    TextField,
    { label: 'Email', description: 'Help', modelValue: 'a@b.c', iconEnd: 'check' },
  ],
  ['Selection', Selection, { label: 'Agree', modelValue: true }],
  ['StatusBadge', StatusBadge, { status: 'success', icon: true }, { default: () => 'Complete' }],
  ['Menu', Menu, { items: [{ label: 'Copy', value: 'copy', icon: 'copy' }], label: 'Actions' }],
  [
    'Tooltip',
    Tooltip,
    { text: 'Copy message' },
    { default: () => h(IconButton, { label: 'Copy', icon: 'copy' }) },
  ],
  ['Skeleton', Skeleton, { lines: 3, title: true }],
  [
    'MessageBubble',
    MessageBubble,
    { variant: 'assistant', author: 'Ada', timestamp: '10:30' },
    { default: () => 'Hello' },
  ],
  [
    'Suggestions',
    Suggestions,
    { items: [{ id: '1', label: 'Book a flight' }], heading: 'Try asking' },
  ],
  ['ExecutionState', ExecutionState, { state: 'processing', progress: 40 }],
  ['ChatLauncher', ChatLauncher, { open: false, unreadCount: 2, controls: 'chat' }],
  [
    'FloatingConversation',
    FloatingConversation,
    { defaultOpen: false, unreadCount: 2, placement: 'contained' },
  ],
  [
    'MessageActions',
    MessageActions,
    {
      actions: [
        { id: 'copy', label: 'Copy', icon: 'copy' as const },
        { id: 'inspect', label: 'Inspect', icon: 'code' as const, overflow: true },
      ],
    },
  ],
]

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('primitives render on the server and hydrate without mismatches', () => {
  test.each(CASES)('%s', async (_name, component, props, slots) => {
    const make = () => createSSRApp({ render: () => h(component, props, slots) })
    const html = await renderToString(make())
    expect(html.length).toBeGreaterThan(0)

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = make()
    app.mount(container)
    const messages = [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]))
    expect(messages.filter((message) => /hydration|mismatch/i.test(message))).toEqual([])
    app.unmount()
  })
})

describe('conversation components SSR', () => {
  test('AttachmentComposer renderToString does not throw', async () => {
    const app = createSSRApp({
      render: () => h(AttachmentComposer, { attachLabel: 'Attach' }),
    })
    await expect(renderToString(app)).resolves.toMatch(/convui-attachment-composer/)
  })

  test('MessageActions hydrates with overflow menu closed', async () => {
    const props = {
      actions: [
        { id: 'copy', label: 'Copy', icon: 'copy' as const },
        { id: 'inspect', label: 'Inspect', icon: 'code' as const, overflow: true },
      ],
      moreLabel: 'More actions',
    }
    const make = () => createSSRApp({ render: () => h(MessageActions, props) })
    const html = await renderToString(make())
    expect(html).toMatch(/convui-message-actions/)
    expect(html).not.toMatch(/role="menu"/)

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = make()
    app.mount(container)
    const messages = [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]))
    expect(messages.filter((message) => /hydration|mismatch/i.test(message))).toEqual([])
    expect(container.querySelector('[role="menu"]')).toBeNull()
    app.unmount()
  })

  /**
   * AttachmentComposer uses File / object URLs after mount. Full hydration of a
   * post-selection chip list is not covered here; SSR HTML for the empty shell is.
   */
  test('AttachmentComposer empty shell hydrates without mismatch', async () => {
    const make = () =>
      createSSRApp({ render: () => h(AttachmentComposer, { attachLabel: 'Attach' }) })
    const html = await renderToString(make())
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.appendChild(container)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = make()
    app.mount(container)
    const messages = [...warn.mock.calls, ...error.mock.calls].map((call) => String(call[0]))
    expect(messages.filter((message) => /hydration|mismatch/i.test(message))).toEqual([])
    app.unmount()
  })
})
