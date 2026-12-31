/**
 * Reads the `--convui-*` declarations of a theme file's top-level rules.
 *
 * Declarations inside at-rule blocks (`@media (prefers-reduced-motion)`,
 * `@supports`, …) are conditional overrides, not the token's definition, so
 * the whole block is skipped by matching braces. Everything after such a block
 * is still read.
 */
export function themeDeclarations(css: string): Map<string, string> {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const result = new Map<string, string>()
  let index = 0
  while (index < source.length) {
    const open = source.indexOf('{', index)
    if (open === -1) break
    let prelude = source.slice(index, open)
    // Drop statements such as `@import …;` that precede the block.
    if (prelude.includes(';')) prelude = prelude.slice(prelude.lastIndexOf(';') + 1)
    let depth = 1
    let close = open + 1
    while (close < source.length && depth > 0) {
      if (source[close] === '{') depth += 1
      else if (source[close] === '}') depth -= 1
      close += 1
    }
    if (!prelude.trim().startsWith('@')) {
      const body = source.slice(open + 1, close - 1)
      for (const [, name, value] of body.matchAll(/(--convui-[\w-]+)\s*:\s*([^;]+);?/g)) {
        result.set(name!, value!.trim())
      }
    }
    index = close
  }
  return result
}
