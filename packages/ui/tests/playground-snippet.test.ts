/**
 * Snippet generation for the VitePress PropsPlayground (apps/docs theme).
 * Imported from the docs package so Vitest stays on the existing @convui/ui runner.
 */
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
    expect(snippet('Button', controls, values)).toBe(
      '<Button variant="solid" :disabled="true" :count="3">Go</Button>',
    )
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
    expect(snippet('Button', textControls, values)).toBe(
      '<Button placeholder="say &quot;hi&quot; &amp; &lt;bye>">A &lt;B> &amp; &#123;c}</Button>',
    )
  })

  test('fixedAttrs are written first and stay when controls change', () => {
    const values = initialValues(controls)
    const fixed = [':message="message"', 'class="demo"'] as const
    const code = snippet('Message', controls, values, '', fixed)
    expect(code.startsWith('<Message :message="message" class="demo"')).toBe(true)
    expect(code).toContain('variant="solid"')
    expect(code).toContain('>Save</Message>')
  })

  test('fixedAttrs are not overwritten by a control of the same name', () => {
    const local: readonly PlaygroundControl[] = [
      { prop: 'class', type: 'text', default: 'from-control' },
    ]
    const code = snippet('Button', local, { class: 'from-control' }, '', ['class="fixed"'])
    expect(code).toBe('<Button class="fixed" class="from-control" />')
  })

  test('self-closing when there is no slot text', () => {
    const noSlot: readonly PlaygroundControl[] = [
      { prop: 'disabled', type: 'boolean', default: false },
    ]
    expect(snippet('IconButton', noSlot, { disabled: false })).toBe(
      '<IconButton :disabled="false" />',
    )
  })

  test('reset via initialValues restores the authored defaults', () => {
    const values = initialValues(controls)
    values.variant = 'ghost'
    values.disabled = true
    values.label = 'Changed'
    const reset = initialValues(controls)
    expect(snippet('Button', controls, reset)).toBe(
      '<Button variant="solid" :disabled="false" :count="1">Save</Button>',
    )
  })
})
