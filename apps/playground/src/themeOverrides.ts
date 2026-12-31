/**
 * Inline semantic-token overrides made in the Theme inspector.
 *
 * The App owns the overrides (one record), so every way of changing the theme
 * clears them the same way, and they are re-applied when the conversation
 * element they target is re-created (composition change, Floating reopened).
 */
export type TokenKey =
  | '--convui-primary'
  | '--convui-accent'
  | '--convui-background'
  | '--convui-foreground'
  | '--convui-surface'
  | '--convui-border'

export type ThemeOverrides = Partial<Record<TokenKey, string>>

export const TOKEN_DEFS: readonly { key: TokenKey; label: string }[] = [
  { key: '--convui-primary', label: 'primary' },
  { key: '--convui-accent', label: 'accent' },
  { key: '--convui-background', label: 'background' },
  { key: '--convui-foreground', label: 'foreground' },
  { key: '--convui-surface', label: 'surface' },
  { key: '--convui-border', label: 'border' },
]

/** True when the browser accepts `value` as a CSS color. */
export function isCssColor(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
    return CSS.supports('color', trimmed)
  }
  // Environments without CSS.supports (some test DOMs): hex and rgb() only.
  return /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed) || /^rgba?\(/i.test(trimmed)
}

export function applyThemeOverrides(target: HTMLElement, overrides: ThemeOverrides): void {
  for (const { key } of TOKEN_DEFS) {
    const value = overrides[key]
    if (value) target.style.setProperty(key, value)
    else target.style.removeProperty(key)
  }
}

export function clearThemeOverrides(target: HTMLElement): void {
  for (const { key } of TOKEN_DEFS) target.style.removeProperty(key)
}
