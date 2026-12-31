/** F04 Conversation components: MessageBubble, MessageActions, AttachmentComposer,
 * Suggestions, ExecutionState, ChatLauncher. */
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'

import {
  AttachmentComposer,
  ChatLauncher,
  ExecutionState,
  MessageActions,
  MessageBubble,
  Suggestions,
  type AttachmentItem,
  type ExecutionStateValue,
  type MessageActionItem,
  type SuggestionItem,
} from '../src/index'
import { parseCss, readUi } from './helpers/cssTokens'

const base = readUi('src/styles/base.css')
const rules = parseCss(base).filter((rule) => !rule.media)
function declarations(selector: string): Map<string, string> {
  const merged = new Map<string, string>()
  for (const rule of rules) {
    if (rule.selectors.includes(selector)) {
      for (const [key, value] of rule.declarations) merged.set(key, value)
    }
  }
  return merged
}

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('MessageBubble', () => {
  test.each([
    ['user', 'outgoing'],
    ['assistant', 'incoming'],
    ['system', 'incoming'],
    ['tool', 'incoming'],
  ] as const)('variant %s maps to side %s by default', (variant, side) => {
    const wrapper = mount(MessageBubble, {
      props: { variant },
      slots: { default: () => 'Hello' },
    })
    expect(wrapper.attributes('data-variant')).toBe(variant)
    expect(wrapper.attributes('data-side')).toBe(side)
    expect(wrapper.classes()).toContain(`convui-message-bubble--${side}`)
    wrapper.unmount()
  })

  test('explicit side overrides the default mapping', () => {
    const wrapper = mount(MessageBubble, {
      props: { variant: 'user', side: 'incoming' },
      slots: { default: () => 'x' },
    })
    expect(wrapper.attributes('data-side')).toBe('incoming')
    wrapper.unmount()
  })

  test.each(['filled', 'outline', 'plain'] as const)(
    'appearance %s is exposed as data attribute',
    (appearance) => {
      const wrapper = mount(MessageBubble, {
        props: { appearance },
        slots: { default: () => 'x' },
      })
      expect(wrapper.attributes('data-appearance')).toBe(appearance)
      wrapper.unmount()
    },
  )

  test.each(['single', 'continued'] as const)('group %s is exposed as data attribute', (group) => {
    const wrapper = mount(MessageBubble, {
      props: { group },
      slots: { default: () => 'x' },
    })
    expect(wrapper.attributes('data-group')).toBe(group)
    wrapper.unmount()
  })

  test('status streaming shows StreamingIndicator', () => {
    const wrapper = mount(MessageBubble, {
      props: { status: 'streaming' },
      slots: { default: () => '…' },
    })
    expect(wrapper.find('[data-convui-streaming]').exists()).toBe(true)
    expect(wrapper.find('.convui-streaming').exists()).toBe(true)
    wrapper.unmount()
  })

  test.each([
    ['error', 'Error'],
    ['cancelled', 'Cancelled'],
  ] as const)('status %s shows fallback text', (status, text) => {
    const wrapper = mount(MessageBubble, {
      props: { status },
      slots: { default: () => 'x' },
    })
    const statusEl = wrapper.find('.convui-message-bubble__status-text')
    expect(statusEl.text()).toBe(text)
    expect(statusEl.attributes('data-tone')).toBe(status)
    wrapper.unmount()
  })

  test('author and timestamp render in default meta as spans', () => {
    const wrapper = mount(MessageBubble, {
      props: { author: 'Ada', timestamp: '10:30' },
      slots: { default: () => 'Hi' },
    })
    expect(wrapper.find('.convui-message-bubble__author').text()).toBe('Ada')
    const time = wrapper.find('.convui-message-bubble__time')
    expect(time.element.tagName).toBe('SPAN')
    expect(time.text()).toBe('10:30')
    wrapper.unmount()
  })

  test('group single sets origin-corner radius tokens; continued does not', () => {
    expect(
      declarations(".convui-message-bubble[data-group='single'][data-side='incoming']").get(
        '--convui-message-bubble-radius-end-start',
      ),
    ).toBe('var(--convui-radius-sm)')
    expect(
      declarations(".convui-message-bubble[data-group='single'][data-side='outgoing']").get(
        '--convui-message-bubble-radius-end-end',
      ),
    ).toBe('var(--convui-radius-sm)')
    expect(
      declarations(".convui-message-bubble[data-group='continued'][data-side='incoming']").size,
    ).toBe(0)
    expect(
      declarations(".convui-message-bubble[data-group='continued'][data-side='outgoing']").size,
    ).toBe(0)
  })

  test('slots: default, meta, actions, status, header', () => {
    const wrapper = mount(MessageBubble, {
      props: { author: 'ignored', status: 'error' },
      slots: {
        default: () => h('span', { class: 'body-slot' }, 'body'),
        meta: () => h('span', { class: 'meta-slot' }, 'meta'),
        actions: () => h('span', { class: 'actions-slot' }, 'actions'),
        status: () => h('span', { class: 'status-slot' }, 'status'),
        header: () => h('span', { class: 'header-slot' }, 'header'),
      },
    })
    expect(wrapper.find('.body-slot').text()).toBe('body')
    expect(wrapper.find('.meta-slot').text()).toBe('meta')
    expect(wrapper.find('.actions-slot').text()).toBe('actions')
    expect(wrapper.find('.status-slot').text()).toBe('status')
    expect(wrapper.find('.header-slot').text()).toBe('header')
    expect(wrapper.find('.convui-message-bubble__author').exists()).toBe(false)
    expect(wrapper.find('.convui-message-bubble__status-text').exists()).toBe(false)
    wrapper.unmount()
  })

  test('maxWidth sets the CSS custom property', () => {
    const wrapper = mount(MessageBubble, {
      props: { maxWidth: '32rem' },
      slots: { default: () => 'x' },
    })
    expect(wrapper.attributes('style')).toContain('--convui-message-bubble-max-width: 32rem')
    wrapper.unmount()
  })

  test('long content does not throw', () => {
    const long = 'word '.repeat(5000)
    expect(() => {
      const wrapper = mount(MessageBubble, { slots: { default: () => long } })
      expect(wrapper.text().length).toBeGreaterThan(10000)
      wrapper.unmount()
    }).not.toThrow()
  })
})

describe('MessageActions', () => {
  test('default actions render copy, retry, feedback and inspect', () => {
    const wrapper = mount(MessageActions)
    const labels = wrapper.findAll('button').map((b) => b.attributes('aria-label'))
    expect(labels).toEqual(['Copy', 'Retry', 'Helpful', 'Not helpful', 'Inspect'])
    wrapper.unmount()
  })

  test('density icon uses IconButton+Tooltip; labeled uses Button', () => {
    const icon = mount(MessageActions, {
      props: { actions: [{ id: 'copy', label: 'Copy', icon: 'copy' }], density: 'icon' },
    })
    expect(icon.find('.convui-tooltip').exists()).toBe(true)
    expect(icon.find('.convui-icon-button').exists()).toBe(true)
    expect(icon.find('.convui-button').exists()).toBe(false)
    icon.unmount()

    const labeled = mount(MessageActions, {
      props: { actions: [{ id: 'copy', label: 'Copy', icon: 'copy' }], density: 'labeled' },
    })
    expect(labeled.find('.convui-button').exists()).toBe(true)
    expect(labeled.find('.convui-icon-button').exists()).toBe(false)
    expect(labeled.text()).toContain('Copy')
    labeled.unmount()
  })

  test('click emits action with the item', async () => {
    const item: MessageActionItem = { id: 'copy', label: 'Copy', icon: 'copy' }
    const wrapper = mount(MessageActions, { props: { actions: [item] } })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('action')?.[0]).toEqual([item])
    wrapper.unmount()
  })

  test('disabled blocks emits (toolbar and per-item)', async () => {
    const item: MessageActionItem = { id: 'copy', label: 'Copy', icon: 'copy' }
    const disabled = mount(MessageActions, { props: { actions: [item], disabled: true } })
    expect(disabled.attributes('aria-disabled')).toBe('true')
    await disabled.find('button').trigger('click')
    expect(disabled.emitted('action')).toBeUndefined()
    disabled.unmount()

    const itemDisabled = mount(MessageActions, {
      props: { actions: [{ ...item, disabled: true }] },
    })
    await itemDisabled.find('button').trigger('click')
    expect(itemDisabled.emitted('action')).toBeUndefined()
    itemDisabled.unmount()
  })

  test('active sets aria-pressed', () => {
    const wrapper = mount(MessageActions, {
      props: {
        actions: [{ id: 'helpful', label: 'Helpful', icon: 'check', active: true }],
      },
    })
    expect(wrapper.find('button').attributes('aria-pressed')).toBe('true')
    wrapper.unmount()
  })

  test('overflow items open Menu; select emits; Escape closes', async () => {
    const primary: MessageActionItem = { id: 'copy', label: 'Copy', icon: 'copy' }
    const overflow: MessageActionItem = {
      id: 'inspect',
      label: 'Inspect',
      icon: 'code',
      overflow: true,
    }
    const wrapper = mount(MessageActions, {
      props: { actions: [primary, overflow], moreLabel: 'More actions' },
      attachTo: document.body,
    })
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    const more = wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'More actions')
    expect(more).toBeDefined()
    await more!.trigger('click')
    await nextTick()
    const menu = wrapper.find('[role="menu"]')
    expect(menu.exists()).toBe(true)
    await menu.find('[role="menuitem"]').trigger('click')
    expect(wrapper.emitted('action')?.[0]).toEqual([overflow])
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    await more!.trigger('click')
    await nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
    await wrapper.find('[role="menu"]').trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    wrapper.unmount()
  })

  test('overflow Menu closes on outside pointerdown without stealing focus', async () => {
    const wrapper = mount(MessageActions, {
      props: {
        actions: [
          { id: 'copy', label: 'Copy', icon: 'copy' },
          { id: 'inspect', label: 'Inspect', icon: 'code', overflow: true },
        ],
        moreLabel: 'More actions',
      },
      attachTo: document.body,
    })
    const more = wrapper
      .findAll('button')
      .find((b) => b.attributes('aria-label') === 'More actions')!
    await more.trigger('click')
    await nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)

    const outside = document.createElement('button')
    outside.textContent = 'outside'
    document.body.appendChild(outside)
    outside.focus()
    expect(document.activeElement).toBe(outside)

    outside.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, composed: true }),
    )
    await nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(outside)

    outside.remove()
    wrapper.unmount()
  })

  test('unmount while Menu is open removes the document pointer listener', async () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    const wrapper = mount(MessageActions, {
      props: {
        actions: [{ id: 'inspect', label: 'Inspect', icon: 'code', overflow: true }],
        moreLabel: 'More actions',
      },
      attachTo: document.body,
    })
    await wrapper.find('button[aria-label="More actions"]').trigger('click')
    await nextTick()
    expect(add).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)
    wrapper.unmount()
    expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function), true)
  })

  test('IconButtons are focusable buttons', () => {
    const wrapper = mount(MessageActions, {
      props: { actions: [{ id: 'copy', label: 'Copy', icon: 'copy' }] },
      attachTo: document.body,
    })
    const button = wrapper.find('button').element as HTMLButtonElement
    expect(button.tagName).toBe('BUTTON')
    expect(button.disabled).toBe(false)
    button.focus()
    expect(document.activeElement).toBe(button)
    wrapper.unmount()
  })
})

describe('AttachmentComposer', () => {
  function makeFile(name: string, type: string, size = 16): File {
    const blob = new Blob([new Uint8Array(size)], { type })
    return new File([blob], name, { type })
  }

  function setInputFiles(input: HTMLInputElement, files: File[]) {
    Object.defineProperty(input, 'files', {
      configurable: true,
      get: () => {
        const list = {
          length: files.length,
          item: (index: number) => files[index] ?? null,
          *[Symbol.iterator]() {
            yield* files
          },
        }
        files.forEach((file, index) => {
          Object.defineProperty(list, index, { value: file })
        })
        return list as unknown as FileList
      },
    })
  }

  test('Attach click opens the file input', async () => {
    const wrapper = mount(AttachmentComposer, { attachTo: document.body })
    const input = wrapper.find('input[type="file"]').element as HTMLInputElement
    const click = vi.spyOn(input, 'click').mockImplementation(() => undefined)
    await wrapper.find('.convui-button').trigger('click')
    expect(click).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  test('hidden file input is not in the tab order; Attach button is', () => {
    const wrapper = mount(AttachmentComposer, {
      props: { attachLabel: 'Attach' },
      attachTo: document.body,
    })
    const input = wrapper.find('input[type="file"]').element as HTMLInputElement
    const attach = wrapper.find('.convui-button').element as HTMLButtonElement
    expect(input.tabIndex).toBe(-1)
    expect(input.getAttribute('tabindex')).toBe('-1')
    expect(attach.disabled).toBe(false)
    expect(attach.tabIndex).toBeGreaterThanOrEqual(0)

    const focusable = Array.from(
      wrapper.element.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]',
      ),
    ).filter((el) => {
      const tab = (el as HTMLElement).tabIndex
      return tab >= 0
    })
    expect(focusable).toEqual([attach])
    wrapper.unmount()
  })

  test('uncontrolled selection shows chips and supports remove', async () => {
    const wrapper = mount(AttachmentComposer, { attachTo: document.body })
    const input = wrapper.find('input[type="file"]')
    setInputFiles(input.element as HTMLInputElement, [makeFile('solo.txt', 'text/plain')])
    await input.trigger('change')
    expect(wrapper.findAll('.convui-attachment-composer__chip')).toHaveLength(1)
    expect(wrapper.find('.convui-attachment-composer__name').text()).toBe('solo.txt')
    await wrapper.find('button[aria-label^="Remove "]').trigger('click')
    expect(wrapper.findAll('.convui-attachment-composer__chip')).toHaveLength(0)
    expect(wrapper.emitted('remove')?.[0]).toEqual([expect.any(String)])
    wrapper.unmount()
  })

  test('controlled host can reject updates by ignoring update:modelValue', async () => {
    const frozen: AttachmentItem[] = []
    const wrapper = mount(AttachmentComposer, {
      props: { modelValue: frozen },
    })
    const input = wrapper.find('input[type="file"]')
    setInputFiles(input.element as HTMLInputElement, [makeFile('ignored.txt', 'text/plain')])
    await input.trigger('change')
    expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toHaveLength(1)
    expect(wrapper.findAll('.convui-attachment-composer__chip')).toHaveLength(0)
    wrapper.unmount()
  })

  test('multiple false rejects extras with code count without replacing', async () => {
    const model = ref<AttachmentItem[]>([])
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(AttachmentComposer, {
              modelValue: model.value,
              multiple: false,
              'onUpdate:modelValue': (next: AttachmentItem[]) => {
                model.value = next
              },
            })
        },
      }),
    )
    const composer = wrapper.findComponent(AttachmentComposer)
    const input = composer.find('input[type="file"]')

    setInputFiles(input.element as HTMLInputElement, [
      makeFile('one.txt', 'text/plain'),
      makeFile('two.txt', 'text/plain'),
    ])
    await input.trigger('change')
    expect(model.value).toHaveLength(1)
    expect(model.value[0]!.name).toBe('one.txt')
    expect(composer.emitted('reject')?.at(-1)?.[0]).toMatchObject({
      code: 'count',
      files: [expect.objectContaining({ name: 'two.txt' })],
    })

    setInputFiles(input.element as HTMLInputElement, [makeFile('three.txt', 'text/plain')])
    await input.trigger('change')
    expect(model.value).toHaveLength(1)
    expect(model.value[0]!.name).toBe('one.txt')
    expect(composer.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'count' })
    wrapper.unmount()
  })

  test('multiple false with existing modelValue does not remove host items', async () => {
    const existing: AttachmentItem[] = [
      { id: 'a', name: 'a.txt', size: 1, type: 'text/plain' },
      { id: 'b', name: 'b.txt', size: 1, type: 'text/plain' },
    ]
    const model = ref(existing)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(AttachmentComposer, {
              modelValue: model.value,
              multiple: false,
              'onUpdate:modelValue': (next: AttachmentItem[]) => {
                model.value = next
              },
            })
        },
      }),
    )
    const composer = wrapper.findComponent(AttachmentComposer)
    const input = composer.find('input[type="file"]')
    setInputFiles(input.element as HTMLInputElement, [makeFile('c.txt', 'text/plain')])
    await input.trigger('change')
    expect(model.value).toEqual(existing)
    expect(composer.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'count' })
    expect(composer.emitted('add')).toBeUndefined()
    wrapper.unmount()
  })

  test('maxFiles tighter than multiple false still applies', async () => {
    const wrapper = mount(AttachmentComposer, {
      props: { multiple: false, maxFiles: 0 },
    })
    const input = wrapper.find('input[type="file"]')
    setInputFiles(input.element as HTMLInputElement, [makeFile('x.txt', 'text/plain')])
    await input.trigger('change')
    expect(wrapper.emitted('add')).toBeUndefined()
    expect(wrapper.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'count' })
    wrapper.unmount()
  })

  test('mode switch controlled to uncontrolled keeps the last list', async () => {
    const item: AttachmentItem = {
      id: 'keep',
      name: 'keep.txt',
      size: 2,
      type: 'text/plain',
    }
    const wrapper = mount(AttachmentComposer, {
      props: { modelValue: [item] },
    })
    expect(wrapper.find('.convui-attachment-composer__name').text()).toBe('keep.txt')
    await wrapper.setProps({ modelValue: undefined })
    await nextTick()
    expect(wrapper.find('.convui-attachment-composer__name').text()).toBe('keep.txt')
    wrapper.unmount()
  })

  test('selecting files adds items and emits update:modelValue + add', async () => {
    const model = ref<AttachmentItem[]>([])
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(AttachmentComposer, {
              modelValue: model.value,
              'onUpdate:modelValue': (next: AttachmentItem[]) => {
                model.value = next
              },
            })
        },
      }),
    )
    const composer = wrapper.findComponent(AttachmentComposer)
    const input = composer.find('input[type="file"]')
    const file = makeFile('note.txt', 'text/plain', 32)
    setInputFiles(input.element as HTMLInputElement, [file])
    await input.trigger('change')
    expect(composer.emitted('update:modelValue')?.[0]?.[0]).toHaveLength(1)
    expect(composer.emitted('add')?.[0]?.[0]).toHaveLength(1)
    const added = composer.emitted('add')![0]![0] as AttachmentItem[]
    expect(added[0]!.name).toBe('note.txt')
    expect(added[0]!.type).toBe('text/plain')
    expect(model.value).toHaveLength(1)
    wrapper.unmount()
  })

  test('accept / maxFiles / maxFileSize validation emits reject with the correct code', async () => {
    const wrapper = mount(AttachmentComposer, {
      props: { accept: 'image/png', maxFiles: 1, maxFileSize: 100 },
    })
    const input = wrapper.find('input[type="file"]')

    setInputFiles(input.element as HTMLInputElement, [makeFile('a.pdf', 'application/pdf')])
    await input.trigger('change')
    expect(wrapper.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'type' })

    setInputFiles(input.element as HTMLInputElement, [makeFile('big.png', 'image/png', 200)])
    await input.trigger('change')
    expect(wrapper.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'size' })

    const ok = makeFile('ok.png', 'image/png', 10)
    setInputFiles(input.element as HTMLInputElement, [ok])
    await input.trigger('change')
    const items = wrapper.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
    await wrapper.setProps({ modelValue: items })

    setInputFiles(input.element as HTMLInputElement, [makeFile('two.png', 'image/png', 10)])
    await input.trigger('change')
    expect(wrapper.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'count' })
    wrapper.unmount()
  })

  test('remove emits remove and updates the model', async () => {
    const item: AttachmentItem = {
      id: 'a1',
      name: 'a.txt',
      size: 4,
      type: 'text/plain',
      status: 'pending',
    }
    const model = ref<AttachmentItem[]>([item])
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(AttachmentComposer, {
              modelValue: model.value,
              'onUpdate:modelValue': (next: AttachmentItem[]) => {
                model.value = next
              },
            })
        },
      }),
    )
    const composer = wrapper.findComponent(AttachmentComposer)
    await composer.find('button[aria-label^="Remove "]').trigger('click')
    expect(composer.emitted('remove')?.[0]).toEqual(['a1'])
    expect(model.value).toEqual([])
    wrapper.unmount()
  })

  test('image/png gets previewUrl; image/svg+xml does not get an active img preview', async () => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:preview'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    })
    const model = ref<AttachmentItem[]>([])
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(AttachmentComposer, {
              modelValue: model.value,
              'onUpdate:modelValue': (next: AttachmentItem[]) => {
                model.value = next
              },
            })
        },
      }),
    )
    const composer = wrapper.findComponent(AttachmentComposer)
    const input = composer.find('input[type="file"]')

    setInputFiles(input.element as HTMLInputElement, [makeFile('photo.png', 'image/png')])
    await input.trigger('change')
    const pngItems = composer.emitted('add')![0]![0] as AttachmentItem[]
    expect(pngItems[0]!.previewUrl).toBe('blob:preview')
    expect(URL.createObjectURL).toHaveBeenCalled()
    model.value = pngItems
    await nextTick()
    expect(composer.find('img.convui-attachment-composer__thumb').exists()).toBe(true)

    model.value = []
    await nextTick()
    setInputFiles(input.element as HTMLInputElement, [makeFile('icon.svg', 'image/svg+xml')])
    await input.trigger('change')
    const svgItems = composer.emitted('add')!.at(-1)![0] as AttachmentItem[]
    expect(svgItems[0]!.previewUrl).toBeUndefined()
    model.value = svgItems
    await nextTick()
    expect(composer.find('img.convui-attachment-composer__thumb').exists()).toBe(false)
    wrapper.unmount()
  })

  test('object URL cleanup on unmount', async () => {
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(() => 'blob:owned'),
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revoke,
    })
    const model = ref<AttachmentItem[]>([])
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(AttachmentComposer, {
              modelValue: model.value,
              'onUpdate:modelValue': (next: AttachmentItem[]) => {
                model.value = next
              },
            })
        },
      }),
    )
    const composer = wrapper.findComponent(AttachmentComposer)
    const input = composer.find('input[type="file"]')
    setInputFiles(input.element as HTMLInputElement, [makeFile('photo.png', 'image/png')])
    await input.trigger('change')
    model.value = composer.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
    await nextTick()
    wrapper.unmount()
    expect(revoke).toHaveBeenCalledWith('blob:owned')
  })

  describe('object URL lifecycle (R12)', () => {
    function stubObjectUrls(sequence: string[]) {
      const create = vi.fn(() => {
        const next = sequence.shift()
        if (!next) throw new Error('unexpected createObjectURL call')
        return next
      })
      const revoke = vi.fn()
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: create,
      })
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: revoke,
      })
      return { create, revoke }
    }

    test('accepted remove revokes the composer-owned image preview URL once', async () => {
      const { revoke } = stubObjectUrls(['blob:img-accepted-a', 'blob:img-accepted-b'])
      const model = ref<AttachmentItem[]>([])
      const wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(AttachmentComposer, {
                modelValue: model.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  model.value = next
                },
              })
          },
        }),
      )
      const composer = wrapper.findComponent(AttachmentComposer)
      const input = composer.find('input[type="file"]')
      setInputFiles(input.element as HTMLInputElement, [
        makeFile('alpha.png', 'image/png'),
        makeFile('beta.jpeg', 'image/jpeg'),
      ])
      await input.trigger('change')
      model.value = composer.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
      await nextTick()
      expect(model.value.map((item) => item.previewUrl)).toEqual([
        'blob:img-accepted-a',
        'blob:img-accepted-b',
      ])
      expect(composer.findAll('img.convui-attachment-composer__thumb')).toHaveLength(2)

      await composer.find('button[aria-label^="Remove "]').trigger('click')
      await nextTick()
      expect(model.value).toHaveLength(1)
      expect(model.value[0]!.previewUrl).toBe('blob:img-accepted-b')
      expect(revoke).toHaveBeenCalledTimes(1)
      expect(revoke).toHaveBeenCalledWith('blob:img-accepted-a')
      expect(revoke).not.toHaveBeenCalledWith('blob:img-accepted-b')
      wrapper.unmount()
    })

    test('rejected controlled remove keeps the image preview URL alive', async () => {
      const { revoke } = stubObjectUrls(['blob:img-keep'])
      const model = ref<AttachmentItem[]>([])
      const wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(AttachmentComposer, {
                modelValue: model.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  // Host rejects every remove by keeping the previous list.
                  if (next.length < model.value.length) return
                  model.value = next
                },
              })
          },
        }),
      )
      const composer = wrapper.findComponent(AttachmentComposer)
      const input = composer.find('input[type="file"]')
      setInputFiles(input.element as HTMLInputElement, [makeFile('keep.webp', 'image/webp')])
      await input.trigger('change')
      model.value = composer.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
      await nextTick()
      expect(composer.find('img.convui-attachment-composer__thumb').attributes('src')).toBe(
        'blob:img-keep',
      )

      await composer.find('button[aria-label^="Remove "]').trigger('click')
      await nextTick()
      expect(composer.emitted('remove')?.[0]).toEqual([model.value[0]!.id])
      expect(model.value).toHaveLength(1)
      expect(model.value[0]!.previewUrl).toBe('blob:img-keep')
      expect(revoke).not.toHaveBeenCalled()
      expect(composer.find('img.convui-attachment-composer__thumb').attributes('src')).toBe(
        'blob:img-keep',
      )
      wrapper.unmount()
    })

    test('rejected controlled add revokes provisional image object URLs', async () => {
      const { revoke } = stubObjectUrls(['blob:img-rejected-add'])
      const frozen: AttachmentItem[] = []
      const wrapper = mount(AttachmentComposer, {
        props: { modelValue: frozen },
      })
      const input = wrapper.find('input[type="file"]')
      setInputFiles(input.element as HTMLInputElement, [makeFile('nope.gif', 'image/gif')])
      await input.trigger('change')
      expect(wrapper.emitted('update:modelValue')?.[0]?.[0]).toHaveLength(1)
      expect(
        (wrapper.emitted('update:modelValue')![0]![0] as AttachmentItem[])[0]!.previewUrl,
      ).toBe('blob:img-rejected-add')
      expect(wrapper.findAll('.convui-attachment-composer__chip')).toHaveLength(0)
      await nextTick()
      expect(revoke).toHaveBeenCalledTimes(1)
      expect(revoke).toHaveBeenCalledWith('blob:img-rejected-add')
      wrapper.unmount()
      // Unmount must not double-revoke the already-orphaned URL.
      expect(revoke).toHaveBeenCalledTimes(1)
    })

    test('host-supplied external previewUrl is never revoked', async () => {
      const revoke = vi.fn()
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: revoke,
      })
      const external: AttachmentItem = {
        id: 'ext-1',
        name: 'remote.png',
        size: 12,
        type: 'image/png',
        previewUrl: 'https://cdn.example/remote.png',
        status: 'ready',
      }
      const model = ref<AttachmentItem[]>([external])
      const wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(AttachmentComposer, {
                modelValue: model.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  model.value = next
                },
              })
          },
        }),
      )
      const composer = wrapper.findComponent(AttachmentComposer)
      expect(composer.find('img.convui-attachment-composer__thumb').attributes('src')).toBe(
        'https://cdn.example/remote.png',
      )
      await composer.find('button[aria-label^="Remove "]').trigger('click')
      await nextTick()
      expect(model.value).toEqual([])
      expect(revoke).not.toHaveBeenCalled()
      wrapper.unmount()
      expect(revoke).not.toHaveBeenCalled()
    })

    test('disabled blocks default remove without revoking the image preview', async () => {
      const { revoke } = stubObjectUrls(['blob:img-disabled-default'])
      const model = ref<AttachmentItem[]>([])
      const disabled = ref(false)
      const wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(AttachmentComposer, {
                modelValue: model.value,
                disabled: disabled.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  model.value = next
                },
              })
          },
        }),
      )
      const composer = wrapper.findComponent(AttachmentComposer)
      const input = composer.find('input[type="file"]')
      setInputFiles(input.element as HTMLInputElement, [makeFile('locked.png', 'image/png')])
      await input.trigger('change')
      model.value = composer.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
      await nextTick()

      disabled.value = true
      await nextTick()
      const removeBtn = composer.find('button[aria-label^="Remove "]')
      expect((removeBtn.element as HTMLButtonElement).disabled).toBe(true)
      await removeBtn.trigger('click')
      await nextTick()
      expect(composer.emitted('remove')).toBeUndefined()
      expect(model.value).toHaveLength(1)
      expect(model.value[0]!.previewUrl).toBe('blob:img-disabled-default')
      expect(revoke).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    test('disabled slot remove is a no-op and keeps the image preview URL', async () => {
      const { revoke } = stubObjectUrls(['blob:img-disabled-slot'])
      const model = ref<AttachmentItem[]>([])
      const disabled = ref(false)
      const wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(
                AttachmentComposer,
                {
                  modelValue: model.value,
                  disabled: disabled.value,
                  'onUpdate:modelValue': (next: AttachmentItem[]) => {
                    model.value = next
                  },
                },
                {
                  item: ({ item, remove }: { item: AttachmentItem; remove: () => void }) =>
                    h('div', { class: 'custom-chip' }, [
                      h('span', item.name),
                      h(
                        'button',
                        { type: 'button', class: 'slot-remove', onClick: () => remove() },
                        ['slot-remove'],
                      ),
                    ]),
                },
              )
          },
        }),
      )
      const composer = wrapper.findComponent(AttachmentComposer)
      const input = composer.find('input[type="file"]')
      setInputFiles(input.element as HTMLInputElement, [makeFile('slot.png', 'image/png')])
      await input.trigger('change')
      model.value = composer.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
      await nextTick()

      disabled.value = true
      await nextTick()
      await composer.find('button.slot-remove').trigger('click')
      await nextTick()
      expect(composer.emitted('remove')).toBeUndefined()
      expect(model.value).toHaveLength(1)
      expect(model.value[0]!.previewUrl).toBe('blob:img-disabled-slot')
      expect(revoke).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    test('unmount revokes distinct owned image URLs and skips externals', async () => {
      const { revoke } = stubObjectUrls(['blob:img-unmount-a', 'blob:img-unmount-b'])
      const model = ref<AttachmentItem[]>([])
      const wrapper = mount(
        defineComponent({
          setup() {
            return () =>
              h(AttachmentComposer, {
                modelValue: model.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  model.value = next
                },
              })
          },
        }),
      )
      const composer = wrapper.findComponent(AttachmentComposer)
      const input = composer.find('input[type="file"]')
      setInputFiles(input.element as HTMLInputElement, [
        makeFile('a.png', 'image/png'),
        makeFile('b.jpeg', 'image/jpeg'),
      ])
      await input.trigger('change')
      const added = composer.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
      model.value = [
        ...added,
        {
          id: 'ext',
          name: 'ext.png',
          size: 1,
          type: 'image/png',
          previewUrl: 'https://cdn.example/ext.png',
        },
      ]
      await nextTick()
      wrapper.unmount()
      expect(revoke).toHaveBeenCalledTimes(2)
      expect(revoke).toHaveBeenCalledWith('blob:img-unmount-a')
      expect(revoke).toHaveBeenCalledWith('blob:img-unmount-b')
      expect(revoke).not.toHaveBeenCalledWith('https://cdn.example/ext.png')
    })
  })

  test('disabled rejects new files and blocks the picker', async () => {
    const wrapper = mount(AttachmentComposer, {
      props: { disabled: true, dragAndDrop: true },
      attachTo: document.body,
    })
    const input = wrapper.find('input[type="file"]').element as HTMLInputElement
    const click = vi.spyOn(input, 'click').mockImplementation(() => undefined)
    await wrapper.find('.convui-button').trigger('click')
    expect(click).not.toHaveBeenCalled()

    const file = makeFile('a.txt', 'text/plain')
    await wrapper.trigger('drop', {
      dataTransfer: {
        files: {
          length: 1,
          0: file,
          item: (i: number) => (i === 0 ? file : null),
          *[Symbol.iterator]() {
            yield file
          },
        },
        dropEffect: 'none',
      },
    })
    expect(wrapper.emitted('reject')?.[0]?.[0]).toMatchObject({ code: 'disabled' })
    expect(wrapper.emitted('add')).toBeUndefined()
    wrapper.unmount()
  })

  test('drag-drop adds files when dragAndDrop is true', async () => {
    const wrapper = mount(AttachmentComposer, { props: { dragAndDrop: true } })
    const file = makeFile('drop.txt', 'text/plain')
    const dataTransfer = {
      files: {
        length: 1,
        0: file,
        item: (i: number) => (i === 0 ? file : null),
        *[Symbol.iterator]() {
          yield file
        },
      } as unknown as FileList,
      dropEffect: 'none',
    }
    await wrapper.trigger('drop', { dataTransfer })
    expect(wrapper.emitted('add')?.[0]?.[0]).toHaveLength(1)
    expect((wrapper.emitted('add')![0]![0] as AttachmentItem[])[0]!.name).toBe('drop.txt')
    expect(wrapper.find('.convui-attachment-composer__name').text()).toBe('drop.txt')
    wrapper.unmount()
  })

  test('drag-drop with multiple false rejects successive drops with count', async () => {
    const wrapper = mount(AttachmentComposer, {
      props: { multiple: false, dragAndDrop: true },
    })
    const first = makeFile('first.txt', 'text/plain')
    const second = makeFile('second.txt', 'text/plain')
    const asList = (file: File) =>
      ({
        files: {
          length: 1,
          0: file,
          item: (i: number) => (i === 0 ? file : null),
          *[Symbol.iterator]() {
            yield file
          },
        } as unknown as FileList,
        dropEffect: 'none',
      }) as DragEvent['dataTransfer']

    await wrapper.trigger('drop', { dataTransfer: asList(first) })
    expect(wrapper.findAll('.convui-attachment-composer__chip')).toHaveLength(1)
    await wrapper.trigger('drop', { dataTransfer: asList(second) })
    expect(wrapper.findAll('.convui-attachment-composer__chip')).toHaveLength(1)
    expect(wrapper.find('.convui-attachment-composer__name').text()).toBe('first.txt')
    expect(wrapper.emitted('reject')?.at(-1)?.[0]).toMatchObject({ code: 'count' })
    wrapper.unmount()
  })

  test('uploading status shows host progress without inventing a value', () => {
    const wrapper = mount(AttachmentComposer, {
      props: {
        modelValue: [
          {
            id: 'u1',
            name: 'report.pdf',
            size: 420_000,
            type: 'application/pdf',
            status: 'uploading',
            progress: 45,
          },
          {
            id: 'u2',
            name: 'notes.txt',
            size: 12,
            type: 'text/plain',
            status: 'uploading',
          },
        ],
      },
    })
    const chips = wrapper.findAll('.convui-attachment-composer__chip')
    expect(chips[0]!.attributes('data-status')).toBe('uploading')
    expect(chips[0]!.text()).toContain('Uploading · 45%')
    expect(chips[0]!.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('45')
    expect(
      chips[0]!.find('.convui-attachment-composer__progress-bar').attributes('style'),
    ).toContain('width: 45%')
    expect(chips[1]!.text()).toContain('Uploading…')
    expect(
      chips[1]!.find('.convui-attachment-composer__progress-bar--indeterminate').exists(),
    ).toBe(true)
    expect(chips[1]!.find('[role="progressbar"]').attributes('aria-valuenow')).toBeUndefined()
    wrapper.unmount()
  })

  test.each([
    { progress: -10, label: 'Uploading · 0%', aria: '0', width: 'width: 0%' },
    { progress: 150, label: 'Uploading · 100%', aria: '100', width: 'width: 100%' },
    { progress: 0, label: 'Uploading · 0%', aria: '0', width: 'width: 0%' },
    { progress: 100, label: 'Uploading · 100%', aria: '100', width: 'width: 100%' },
  ])('clamps finite progress $progress to 0–100', ({ progress, label, aria, width }) => {
    const wrapper = mount(AttachmentComposer, {
      props: {
        modelValue: [
          {
            id: 'clamp',
            name: 'file.bin',
            size: 1,
            type: 'application/octet-stream',
            status: 'uploading',
            progress,
          },
        ],
      },
    })
    const bar = wrapper.find('[role="progressbar"]')
    expect(wrapper.text()).toContain(label)
    expect(bar.attributes('aria-valuenow')).toBe(aria)
    expect(wrapper.find('.convui-attachment-composer__progress-bar').attributes('style')).toContain(
      width,
    )
    expect(wrapper.find('.convui-attachment-composer__progress-bar--indeterminate').exists()).toBe(
      false,
    )
    wrapper.unmount()
  })

  test.each([undefined, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    'treats non-finite progress %s as indeterminate',
    (progress) => {
      const wrapper = mount(AttachmentComposer, {
        props: {
          modelValue: [
            {
              id: 'indeterminate',
              name: 'file.bin',
              size: 1,
              type: 'application/octet-stream',
              status: 'uploading',
              progress,
            },
          ],
        },
      })
      const bar = wrapper.find('[role="progressbar"]')
      expect(wrapper.text()).toContain('Uploading…')
      expect(bar.attributes('aria-valuenow')).toBeUndefined()
      expect(
        wrapper.find('.convui-attachment-composer__progress-bar--indeterminate').exists(),
      ).toBe(true)
      const style = wrapper.find('.convui-attachment-composer__progress-bar').attributes('style')
      expect(style ?? '').not.toMatch(/NaN|Infinity/i)
      wrapper.unmount()
    },
  )

  test('exposes openPicker without casting', () => {
    const wrapper = mount(AttachmentComposer)
    expect(typeof wrapper.vm.openPicker).toBe('function')
    wrapper.vm.openPicker()
    wrapper.unmount()
  })

  test('two composers do not share attachment state', async () => {
    const a = ref<AttachmentItem[]>([])
    const b = ref<AttachmentItem[]>([])
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h('div', [
              h(AttachmentComposer, {
                modelValue: a.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  a.value = next
                },
                'data-test': 'a',
              }),
              h(AttachmentComposer, {
                modelValue: b.value,
                'onUpdate:modelValue': (next: AttachmentItem[]) => {
                  b.value = next
                },
                'data-test': 'b',
              }),
            ])
        },
      }),
    )
    const composers = wrapper.findAllComponents(AttachmentComposer)
    const inputA = composers[0]!.find('input[type="file"]')
    setInputFiles(inputA.element as HTMLInputElement, [makeFile('only-a.txt', 'text/plain')])
    await inputA.trigger('change')
    a.value = composers[0]!.emitted('update:modelValue')!.at(-1)![0] as AttachmentItem[]
    await nextTick()
    expect(a.value).toHaveLength(1)
    expect(b.value).toHaveLength(0)
    expect(composers[1]!.find('.convui-attachment-composer__chip').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('Suggestions', () => {
  const items: SuggestionItem[] = [
    { id: '1', label: 'Book a flight', description: 'Find flights', icon: 'send' },
    { id: '2', label: 'Disabled tip', disabled: true },
  ]

  test.each(['list', 'chips', 'cards'] as const)('variant %s renders', (variant) => {
    const wrapper = mount(Suggestions, { props: { items, variant } })
    expect(wrapper.attributes('data-variant')).toBe(variant)
    expect(wrapper.classes()).toContain(`convui-suggestions--${variant}`)
    expect(wrapper.findAll('button.convui-suggestions__item')).toHaveLength(2)
    if (variant === 'cards') {
      expect(wrapper.find('.convui-suggestions__description').text()).toBe('Find flights')
    }
    if (variant === 'list') {
      expect(wrapper.find('[data-icon="chevron-right"]').exists()).toBe(true)
    }
    if (variant === 'chips') {
      expect(wrapper.find('[data-icon="send"]').exists()).toBe(false)
    }
    wrapper.unmount()
  })

  test('select emit', async () => {
    const wrapper = mount(Suggestions, { props: { items } })
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([items[0]])
    wrapper.unmount()
  })

  test('disabled blocks select', async () => {
    const wrapper = mount(Suggestions, { props: { items, disabled: true } })
    // aria-disabled is not valid on a generic div (review U-B3): the buttons carry it.
    expect(wrapper.attributes('aria-disabled')).toBeUndefined()
    expect(wrapper.attributes('data-disabled')).toBe('true')
    expect(wrapper.findAll('button').every((b) => b.attributes('disabled') !== undefined)).toBe(
      true,
    )
    await wrapper.findAll('button')[0]!.trigger('click')
    expect(wrapper.emitted('select')).toBeUndefined()
    wrapper.unmount()
  })

  test('item.disabled blocks select', async () => {
    const wrapper = mount(Suggestions, { props: { items } })
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(wrapper.emitted('select')).toBeUndefined()
    wrapper.unmount()
  })

  test('heading renders', () => {
    const wrapper = mount(Suggestions, { props: { items, heading: 'Try asking' } })
    expect(wrapper.find('.convui-suggestions__heading').text()).toBe('Try asking')
    wrapper.unmount()
  })

  test('long labels render without throwing', () => {
    const long = 'a'.repeat(400)
    const wrapper = mount(Suggestions, {
      props: { items: [{ id: 'long', label: long }] },
    })
    expect(wrapper.find('.convui-suggestions__label').text()).toBe(long)
    wrapper.unmount()
  })
})

describe('ExecutionState', () => {
  const STATES: ExecutionStateValue[] = [
    'queued',
    'processing',
    'streaming',
    'awaiting-confirmation',
    'success',
    'error',
    'cancelled',
  ]
  const DEFAULT_LABELS: Record<ExecutionStateValue, string> = {
    queued: 'Queued',
    processing: 'Processing',
    streaming: 'Streaming',
    'awaiting-confirmation': 'Awaiting confirmation',
    success: 'Complete',
    error: 'Could not complete',
    cancelled: 'Cancelled',
  }

  test.each(STATES)('state %s renders with its default label', (state) => {
    const wrapper = mount(ExecutionState, { props: { state } })
    expect(wrapper.attributes('data-state')).toBe(state)
    expect(wrapper.classes()).toContain(`convui-execution-state--${state}`)
    expect(wrapper.find('.convui-execution-state__label').text()).toBe(DEFAULT_LABELS[state])
    wrapper.unmount()
  })

  test('custom label and description', () => {
    const wrapper = mount(ExecutionState, {
      props: { state: 'processing', label: 'Working', description: 'Please wait' },
    })
    expect(wrapper.find('.convui-execution-state__label').text()).toBe('Working')
    expect(wrapper.find('.convui-execution-state__description').text()).toBe('Please wait')
    wrapper.unmount()
  })

  test('progress determinate shows %; indeterminate does not invent a percentage', () => {
    const determinate = mount(ExecutionState, {
      props: { state: 'processing', progress: 42 },
    })
    expect(determinate.find('.convui-execution-state__progress-value').text()).toBe('42%')
    expect(determinate.find('.convui-execution-state__bar').attributes('style')).toContain(
      'width: 42%',
    )
    determinate.unmount()

    const indeterminate = mount(ExecutionState, {
      props: { state: 'processing', indeterminate: true },
    })
    expect(indeterminate.find('.convui-execution-state__progress-value').exists()).toBe(false)
    expect(indeterminate.find('.convui-execution-state__bar').classes()).toContain(
      'convui-execution-state__bar--indeterminate',
    )
    expect(indeterminate.text()).not.toMatch(/\d+%/)
    indeterminate.unmount()
  })

  test('showCancel / showRetry emit cancel and retry', async () => {
    const wrapper = mount(ExecutionState, {
      props: { state: 'error', showCancel: true, showRetry: true },
    })
    const buttons = wrapper.findAll('.convui-execution-state__actions button')
    expect(buttons).toHaveLength(2)
    await buttons[0]!.trigger('click')
    await buttons[1]!.trigger('click')
    expect(wrapper.emitted('cancel')).toEqual([[]])
    expect(wrapper.emitted('retry')).toEqual([[]])
    wrapper.unmount()
  })

  test('streaming uses aria-live=off; other states use polite', () => {
    const streaming = mount(ExecutionState, { props: { state: 'streaming' } })
    expect(streaming.attributes('aria-live')).toBe('off')
    // No aria-busy: it would also silence the processing label (review U-M1).
    expect(streaming.attributes('aria-busy')).toBeUndefined()
    streaming.unmount()

    const success = mount(ExecutionState, { props: { state: 'success' } })
    expect(success.attributes('aria-live')).toBe('polite')
    expect(success.attributes('aria-busy')).toBeUndefined()
    success.unmount()
  })

  test('success and error use tone classes', () => {
    const success = mount(ExecutionState, { props: { state: 'success' } })
    expect(success.classes()).toContain('convui-execution-state--success')
    success.unmount()
    const error = mount(ExecutionState, { props: { state: 'error' } })
    expect(error.classes()).toContain('convui-execution-state--error')
    error.unmount()
  })
})

describe('ChatLauncher', () => {
  test('toggle emits update:open and toggle', async () => {
    const wrapper = mount(ChatLauncher, { props: { open: false } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('update:open')).toEqual([[true]])
    expect(wrapper.emitted('toggle')).toEqual([[true]])
    wrapper.unmount()
  })

  test('open shows the close icon and closeLabel', () => {
    const wrapper = mount(ChatLauncher, {
      props: { open: true, shape: 'label', closeLabel: 'Close chat' },
    })
    expect(wrapper.find('[data-icon="close"]').exists()).toBe(true)
    expect(wrapper.find('.convui-chat-launcher__label').text()).toBe('Close chat')
    expect(wrapper.classes()).toContain('convui-chat-launcher--open')
    wrapper.unmount()
  })

  test('unread badge when closed; hidden when open; 99+', () => {
    const closed = mount(ChatLauncher, { props: { open: false, unreadCount: 3 } })
    expect(closed.find('.convui-chat-launcher__badge').text()).toBe('3')
    closed.unmount()

    const open = mount(ChatLauncher, { props: { open: true, unreadCount: 3 } })
    expect(open.find('.convui-chat-launcher__badge').exists()).toBe(false)
    open.unmount()

    const many = mount(ChatLauncher, { props: { open: false, unreadCount: 120 } })
    expect(many.find('.convui-chat-launcher__badge').text()).toBe('99+')
    many.unmount()
  })

  test('disabled blocks toggle', async () => {
    const wrapper = mount(ChatLauncher, { props: { disabled: true } })
    await wrapper.trigger('click')
    expect(wrapper.emitted('toggle')).toBeUndefined()
    expect(wrapper.emitted('update:open')).toBeUndefined()
    wrapper.unmount()
  })

  test.each(['inline', 'fixed-end', 'fixed-start'] as const)('placement %s class', (placement) => {
    const wrapper = mount(ChatLauncher, { props: { placement } })
    expect(wrapper.classes()).toContain(`convui-chat-launcher--${placement}`)
    wrapper.unmount()
  })

  test('aria-expanded, aria-controls and accessible name with unread', () => {
    const closed = mount(ChatLauncher, {
      props: { open: false, unreadCount: 2, controls: 'chat-panel', label: 'Chat with us' },
    })
    expect(closed.attributes('aria-expanded')).toBe('false')
    expect(closed.attributes('aria-controls')).toBe('chat-panel')
    expect(closed.attributes('aria-label')).toBe('Chat with us, 2 unread')
    closed.unmount()

    const open = mount(ChatLauncher, {
      props: { open: true, closeLabel: 'Close chat', controls: 'chat-panel' },
    })
    expect(open.attributes('aria-expanded')).toBe('true')
    expect(open.attributes('aria-label')).toBe('Close chat')
    open.unmount()
  })

  test('fixed-start / fixed-end use logical inset CSS', () => {
    expect(declarations('.convui-chat-launcher--fixed-end').get('inset-inline-end')).toBeTruthy()
    expect(
      declarations('.convui-chat-launcher--fixed-start').get('inset-inline-start'),
    ).toBeTruthy()
    expect(declarations('.convui-chat-launcher--fixed-end').has('right')).toBe(false)
    expect(declarations('.convui-chat-launcher--fixed-start').has('left')).toBe(false)
  })
})

describe('Conversation error / execution rail (R11)', () => {
  test('conversation-level ErrorState and ExecutionState share the content rail', () => {
    const errorRail = declarations('.convui-conversation__messages > .convui-error')
    const execRail = declarations('.convui-conversation__messages > .convui-execution-state')
    expect(errorRail.get('max-width')).toBe(
      'var(--convui-conversation-rail-width, var(--convui-message-max-width))',
    )
    expect(errorRail.get('margin-inline')).toBe('auto')
    expect(execRail.get('max-width')).toBe(
      'var(--convui-conversation-rail-width, var(--convui-message-max-width))',
    )
    expect(execRail.get('margin-inline')).toBe('auto')
  })
})
