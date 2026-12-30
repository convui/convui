/** Opt-in theme root class — apply on a scoped container, not necessarily html/body. */
export const THEME_CLASS = 'convui-theme' as const

/** Theme variant modifiers used with THEME_CLASS. */
export const THEME_VARIANTS = {
  default: 'convui-theme--default',
  dark: 'convui-theme--dark',
} as const

export type ThemeName = keyof typeof THEME_VARIANTS

export function themeClassNames(theme: ThemeName = 'default'): string {
  return `${THEME_CLASS} ${THEME_VARIANTS[theme]}`
}
