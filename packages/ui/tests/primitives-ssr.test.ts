/**
 * F04 Primitives — SSR and hydration. Each primitive is rendered to HTML on the
 * "server", then hydrated in jsdom; Vue reports any mismatch through
 * `console.warn` / `console.error`, which fails the test.
 */
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createSSRApp, h, type Component } from 'vue'
import { renderToString } from 'vue/server-renderer'

import {
  Button,
  Icon,
  IconButton,
  Menu,
  Selection,
  Skeleton,
  StatusBadge,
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
