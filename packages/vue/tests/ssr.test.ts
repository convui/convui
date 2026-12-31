/** Server rendering and hydration of the headless adapter (M7). */
import { MockTransport } from '@convui/core'
import { PROTOCOL_VERSION, type Message } from '@convui/protocol'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

import {
  ConversationProvider,
  createBlockComponentRegistry,
  MessageRenderer,
  registerBlock,
} from '../src/index'

afterEach(() => vi.restoreAllMocks())

const message: Message = {
  id: 'msg_ssr',
  role: 'assistant',
  protocolVersion: PROTOCOL_VERSION,
  blocks: [
    { id: 'blk_t', type: 'text', data: { content: 'Hello' } },
    { id: 'blk_p', type: 'progress', data: { value: 30, label: 'Upload' } },
    { id: 'blk_k', type: 'confirmation', data: { actionId: 'act_1', title: 'Delete?' } },
    { id: 'blk_c', type: 'custom', data: { name: 'badge', payload: {} } },
  ],
}

/** A fresh app per render, as on a server handling one request. */
function createApp() {
  const blockComponents = createBlockComponentRegistry()
  registerBlock(
    'badge',
    {
      component: defineComponent({
        props: { block: { type: Object, required: true }, hostState: { type: Object } },
        setup: (props) => () =>
          h('span', { class: 'badge' }, props.hostState ? 'approved' : 'unverified'),
      }),
    },
    undefined,
    blockComponents,
  )
  return createSSRApp(
    defineComponent({
      setup() {
        const transport = new MockTransport({ delayMs: 0 })
        return () =>
          h(
            ConversationProvider,
            { transport, blockComponents, conversationId: 'ssr' },
            {
              default: () =>
                h(MessageRenderer, { message, blockStates: { blk_c: { approved: true } } }),
            },
          )
      },
    }),
  )
}

describe('server rendering', () => {
  test('renders the provider, messages and blocks to a string', async () => {
    const html = await renderToString(createApp())
    expect(html).toContain('data-message-id="msg_ssr"')
    expect(html).toContain('Hello')
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-label="Upload"')
    expect(html).toContain('approved')
  })

  test('hydrates without mismatches', async () => {
    const html = await renderToString(createApp())
    const container = document.createElement('div')
    container.innerHTML = html
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = createApp()
    app.mount(container)
    const messages = [...warn.mock.calls, ...error.mock.calls].flat().join(' ')
    expect(messages).not.toMatch(/hydration/i)
    expect(container.querySelector('.badge')?.textContent).toBe('approved')
    app.unmount()
  })
})
