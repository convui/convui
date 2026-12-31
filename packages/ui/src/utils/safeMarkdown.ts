/**
 * Minimal safe markdown → HTML-less structure for Vue render functions.
 * Supports paragraphs, ATX headings (h1–h3), **bold**, *italic*, `code`,
 * fenced code, and lists. Never interprets raw HTML — angle brackets stay
 * as text. Links and blockquotes are intentionally unsupported in F05.
 */

export type MdInline =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: MdInline[] }
  | { type: 'italic'; children: MdInline[] }
  | { type: 'code'; value: string }

export type MdHeadingLevel = 1 | 2 | 3

export type MdBlock =
  | { type: 'paragraph'; children: MdInline[] }
  | { type: 'heading'; level: MdHeadingLevel; children: MdInline[] }
  | { type: 'code'; value: string }
  | { type: 'ul'; items: MdInline[][] }
  | { type: 'ol'; items: MdInline[][] }

function parseInline(input: string): MdInline[] {
  const nodes: MdInline[] = []
  let i = 0

  const pushText = (value: string) => {
    if (!value) return
    const last = nodes[nodes.length - 1]
    if (last?.type === 'text') {
      last.value += value
    } else {
      nodes.push({ type: 'text', value })
    }
  }

  while (i < input.length) {
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1)
      if (end !== -1) {
        nodes.push({ type: 'code', value: input.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }

    if (input.startsWith('**', i)) {
      const end = input.indexOf('**', i + 2)
      if (end !== -1) {
        nodes.push({ type: 'bold', children: parseInline(input.slice(i + 2, end)) })
        i = end + 2
        continue
      }
    }

    if (input[i] === '*' && input[i + 1] !== '*') {
      const end = input.indexOf('*', i + 1)
      if (end !== -1 && input[end + 1] !== '*') {
        nodes.push({ type: 'italic', children: parseInline(input.slice(i + 1, end)) })
        i = end + 1
        continue
      }
    }

    pushText(input[i] ?? '')
    i += 1
  }

  return nodes
}

function isUnorderedItem(line: string): string | null {
  const match = /^[-*]\s+(.+)$/.exec(line)
  return match?.[1] ?? null
}

function isOrderedItem(line: string): string | null {
  const match = /^\d+\.\s+(.+)$/.exec(line)
  return match?.[1] ?? null
}

/** Parse a markdown subset into a safe AST (no HTML). */
export function parseSafeMarkdown(source: string): MdBlock[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const blocks: MdBlock[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i] ?? ''

    if (line.startsWith('```')) {
      i += 1
      const body: string[] = []
      while (i < lines.length && !(lines[i] ?? '').startsWith('```')) {
        body.push(lines[i] ?? '')
        i += 1
      }
      if (i < lines.length) i += 1
      blocks.push({ type: 'code', value: body.join('\n') })
      continue
    }

    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    if (heading) {
      const level = Math.min(3, heading[1]!.length) as MdHeadingLevel
      blocks.push({ type: 'heading', level, children: parseInline(heading[2]!.trim()) })
      i += 1
      continue
    }

    const ulText = isUnorderedItem(line)
    if (ulText !== null) {
      const items: MdInline[][] = [parseInline(ulText)]
      i += 1
      while (i < lines.length) {
        const next = isUnorderedItem(lines[i] ?? '')
        if (next === null) break
        items.push(parseInline(next))
        i += 1
      }
      blocks.push({ type: 'ul', items })
      continue
    }

    const olText = isOrderedItem(line)
    if (olText !== null) {
      const items: MdInline[][] = [parseInline(olText)]
      i += 1
      while (i < lines.length) {
        const next = isOrderedItem(lines[i] ?? '')
        if (next === null) break
        items.push(parseInline(next))
        i += 1
      }
      blocks.push({ type: 'ol', items })
      continue
    }

    if (line.trim() === '') {
      i += 1
      continue
    }

    const para: string[] = [line]
    i += 1
    while (i < lines.length) {
      const next = lines[i] ?? ''
      if (
        next.trim() === '' ||
        next.startsWith('```') ||
        /^(#{1,3})\s+/.test(next) ||
        isUnorderedItem(next) !== null ||
        isOrderedItem(next) !== null
      ) {
        break
      }
      para.push(next)
      i += 1
    }
    blocks.push({ type: 'paragraph', children: parseInline(para.join(' ')) })
  }

  return blocks
}
