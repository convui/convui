/**
 * Props playground schema for the component pages (F04 Primitives).
 *
 * Each control edits one public prop of the real component; `slot` controls edit
 * the text of a slot. The generated snippet includes the current controls, including initial values.
 */
export type PlaygroundControl =
  | {
      prop: string
      type: 'select'
      options: readonly string[]
      default: string
      label?: string
    }
  | { prop: string; type: 'boolean'; default: boolean; label?: string }
  | { prop: string; type: 'text'; default: string; label?: string; slot?: boolean }
  | {
      prop: string
      type: 'number'
      default: number
      min?: number
      max?: number
      label?: string
    }

export type PlaygroundValues = Record<string, string | number | boolean>

export function initialValues(controls: readonly PlaygroundControl[]): PlaygroundValues {
  return Object.fromEntries(controls.map((control) => [control.prop, control.default]))
}

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
}

function escapeAttr(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;')
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/{/g, '&#123;')
}

/**
 * Normalize a fixed attribute string or a control prop name to a collision key.
 * Strips Vue bind/on prefixes (`:`, `v-bind:`, `@`, `v-on:`) and kebab-cases
 * so `class`, `:class`, and `iconStart` / `icon-start` collide correctly.
 */
function attrKey(raw: string): string {
  const token = raw.trim().split(/[\s=]/, 1)[0] ?? ''
  const name = token.replace(/^(?:v-bind:|v-on:|:|@)/, '')
  return kebab(name)
}

/** Props bound to the live component (slot controls excluded). */
export function componentProps(
  controls: readonly PlaygroundControl[],
  values: PlaygroundValues,
): PlaygroundValues {
  const props: PlaygroundValues = {}
  for (const control of controls) {
    if (control.type === 'text' && control.slot) continue
    const value = values[control.prop]
    if (value === undefined) continue
    // Empty optional strings mean "not set".
    if (control.type === 'text' && value === '' && control.default === '') continue
    if (control.type === 'select' && value === '') continue
    props[control.prop] = value
  }
  return props
}

/**
 * Vue template snippet reproducing the current playground values.
 *
 * Attribute precedence (deterministic, no duplicates):
 * 1. `fixedAttrs` — required example bindings / static attrs, first-wins within
 *    the list; written first in the snippet.
 * 2. Editable controls — skipped when their kebab-normalized name collides with
 *    an already-claimed fixed attr (including `:prop` / `prop` / `propName` /
 *    `prop-name` forms).
 */
export function snippet(
  component: string,
  controls: readonly PlaygroundControl[],
  values: PlaygroundValues,
  content = '',
  /** Fixed attributes written first, e.g. `:message="message"` for required object props. */
  fixedAttrs: readonly string[] = [],
): string {
  const attrs: string[] = []
  const claimed = new Set<string>()

  for (const fixed of fixedAttrs) {
    const key = attrKey(fixed)
    if (!key || claimed.has(key)) continue
    claimed.add(key)
    attrs.push(fixed)
  }

  let slotText = content
  for (const control of controls) {
    const value = values[control.prop]
    if (control.type === 'text' && control.slot) {
      slotText = escapeText(String(value ?? ''))
      continue
    }
    if (value === undefined || (control.type === 'select' && value === '')) continue
    // Empty optional text matches componentProps: treat as unset.
    if (control.type === 'text' && value === '' && control.default === '') continue
    const name = kebab(control.prop)
    if (claimed.has(name)) continue
    claimed.add(name)
    if (control.type === 'boolean' || control.type === 'number') attrs.push(`:${name}="${value}"`)
    else attrs.push(`${name}="${escapeAttr(String(value))}"`)
  }
  const open = attrs.length ? `<${component} ${attrs.join(' ')}` : `<${component}`
  return slotText ? `${open}>${slotText}</${component}>` : `${open} />`
}
