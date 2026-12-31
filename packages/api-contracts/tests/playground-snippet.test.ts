/**
 * F04.1 R13 — PropsPlayground snippet generation lives in apps/docs theme.
 * Tests run here so @convui/ui does not depend on apps/docs internals.
 * Snippets are validated with the Vue template compiler (duplicate attrs fail).
 */
import { compileTemplate } from 'vue/compiler-sfc'
import { describe, expect, test } from 'vitest'

import {
  componentProps,
  initialValues,
  snippet,
  type PlaygroundControl,
} from '../../../apps/docs/.vitepress/theme/playground'

const controls: readonly PlaygroundControl[] = [
  {
    prop: 'variant',
    type: 'select',
    options: ['', 'solid', 'secondary', 'ghost'],
    default: 'solid',
  },
  { prop: 'disabled', type: 'boolean', default: false },
  { prop: 'count', type: 'number', default: 1, min: 0, max: 9 },
  { prop: 'label', type: 'text', default: 'Save', slot: true },
  { prop: 'placeholder', type: 'text', default: '' },
]

function assertCompiles(code: string) {
  const result = compileTemplate({
    source: code,
    filename: 'PlaygroundSnippet.vue',
    id: 'playground-snippet',
  })
  const messages = result.errors.map((error) => (typeof error === 'string' ? error : error.message))
  expect(messages, `snippet failed to compile:\n${code}\n${messages.join('\n')}`).toEqual([])
}

describe('PropsPlayground snippet helpers', () => {
  test('initialValues maps each control default', () => {
    expect(initialValues(controls)).toEqual({
      variant: 'solid',
      disabled: false,
      count: 1,
      label: 'Save',
      placeholder: '',
    })
  })

  test('componentProps omits slot controls and empty optional strings/selects', () => {
    const values = {
      variant: '',
      disabled: true,
      count: 2,
      label: 'Ignore',
      placeholder: '',
    }
    expect(componentProps(controls, values)).toEqual({
      disabled: true,
      count: 2,
    })
  })

  test('snippet renders booleans, numbers, kebab attrs and slot text', () => {
    const values = initialValues(controls)
    values.disabled = true
    values.count = 3
    values.label = 'Go'
    const code = snippet('Button', controls, values)
    expect(code).toBe('<Button variant="solid" :disabled="true" :count="3">Go</Button>')
    assertCompiles(code)
  })

  test('snippet escapes reserved characters in attributes and slot text', () => {
    const values = {
      variant: 'solid',
      disabled: false,
      count: 1,
      label: 'A <B> & {c}',
      placeholder: 'say "hi" & <bye>',
    }
    const textControls: readonly PlaygroundControl[] = [
      { prop: 'placeholder', type: 'text', default: '' },
      { prop: 'label', type: 'text', default: '', slot: true },
    ]
    // escapeText escapes &, < and {; ">" is left literal (safe after &lt;).
    const code = snippet('Button', textControls, values)
    expect(code).toBe(
      '<Button placeholder="say &quot;hi&quot; &amp; &lt;bye>">A &lt;B> &amp; &#123;c}</Button>',
    )
    assertCompiles(code)
  })

  test('fixedAttrs are written first and stay when controls change', () => {
    const values = initialValues(controls)
    const fixed = [':message="message"', 'class="demo"'] as const
    const code = snippet('Message', controls, values, '', fixed)
    expect(code.startsWith('<Message :message="message" class="demo"')).toBe(true)
    expect(code).toContain('variant="solid"')
    expect(code).toContain('>Save</Message>')
    assertCompiles(code)
  })

  test('fixedAttrs win over a control of the same name (no duplicate attrs)', () => {
    const local: readonly PlaygroundControl[] = [
      { prop: 'class', type: 'text', default: 'from-control' },
    ]
    const code = snippet('Button', local, { class: 'from-control' }, '', ['class="fixed"'])
    expect(code).toBe('<Button class="fixed" />')
    expect(code).not.toContain('from-control')
    assertCompiles(code)
  })

  test('fixed Vue binding wins over a colliding static control (normalized name)', () => {
    const local: readonly PlaygroundControl[] = [
      { prop: 'message', type: 'text', default: 'ignored' },
    ]
    const code = snippet('MessageBubble', local, { message: 'ignored' }, '', [':message="message"'])
    expect(code).toBe('<MessageBubble :message="message" />')
    expect(code.match(/\bmessage\b/g)?.length).toBe(2) // binding + expression only
    assertCompiles(code)
  })

  test('camelCase control collides with kebab-case fixed attr', () => {
    const local: readonly PlaygroundControl[] = [
      { prop: 'iconStart', type: 'text', default: 'from-control' },
    ]
    const code = snippet('Button', local, { iconStart: 'from-control' }, '', ['icon-start="fixed"'])
    expect(code).toBe('<Button icon-start="fixed" />')
    assertCompiles(code)
  })

  test('duplicate fixedAttrs keep the first occurrence only', () => {
    const code = snippet('Button', [], {}, '', ['class="first"', 'class="second"'])
    expect(code).toBe('<Button class="first" />')
    assertCompiles(code)
  })

  test('boolean control is skipped when fixed already claims the prop', () => {
    const local: readonly PlaygroundControl[] = [
      { prop: 'disabled', type: 'boolean', default: true },
    ]
    const code = snippet('Button', local, { disabled: true }, '', [':disabled="isDisabled"'])
    expect(code).toBe('<Button :disabled="isDisabled" />')
    assertCompiles(code)
  })

  test('self-closing when there is no slot text', () => {
    const noSlot: readonly PlaygroundControl[] = [
      { prop: 'disabled', type: 'boolean', default: false },
    ]
    const code = snippet('IconButton', noSlot, { disabled: false })
    expect(code).toBe('<IconButton :disabled="false" />')
    assertCompiles(code)
  })

  test('reset via initialValues restores the authored defaults', () => {
    const values = initialValues(controls)
    values.variant = 'ghost'
    values.disabled = true
    values.label = 'Changed'
    const reset = initialValues(controls)
    const code = snippet('Button', controls, reset)
    expect(code).toBe('<Button variant="solid" :disabled="false" :count="1">Save</Button>')
    assertCompiles(code)
  })
})
