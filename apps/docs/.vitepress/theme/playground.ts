/**
 * Props playground schema for the component pages (F04 Primitives).
 *
 * Each control edits one public prop of the real component; `slot` controls edit
 * the text of a slot. The generated snippet omits values equal to the default.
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
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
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

/** Vue template snippet reproducing the current playground values. */
export function snippet(
  component: string,
  controls: readonly PlaygroundControl[],
  values: PlaygroundValues,
  extraAttrs = '',
): string {
  const attrs: string[] = []
  let slotText = ''
  for (const control of controls) {
    const value = values[control.prop]
    if (control.type === 'text' && control.slot) {
      slotText = String(value ?? '')
      continue
    }
    if (value === undefined || value === control.default) continue
    const name = kebab(control.prop)
    if (control.type === 'boolean') attrs.push(value ? name : `:${name}="false"`)
    else if (control.type === 'number') attrs.push(`:${name}="${value}"`)
    else if (value !== '') attrs.push(`${name}="${escapeAttr(String(value))}"`)
  }
  if (extraAttrs) attrs.unshift(extraAttrs)
  const open = attrs.length ? `<${component} ${attrs.join(' ')}` : `<${component}`
  return slotText ? `${open}>${escapeText(slotText)}</${component}>` : `${open} />`
}
