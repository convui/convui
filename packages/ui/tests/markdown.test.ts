import type { Block } from '@convui/protocol'
import { mount } from '@vue/test-utils'
import { describe, expect, test } from 'vitest'

import { MarkdownBlock } from '../src/index'
import { parseSafeMarkdown } from '../src/utils/safeMarkdown'

describe('parseSafeMarkdown', () => {
  test('parses bold, italic, code, and lists', () => {
    const ast = parseSafeMarkdown(
      'Hello **bold** and *italic* and `code`\n\n- one\n- two\n\n1. a\n2. b',
    )
    expect(ast.some((b) => b.type === 'paragraph')).toBe(true)
    expect(ast.some((b) => b.type === 'ul')).toBe(true)
    expect(ast.some((b) => b.type === 'ol')).toBe(true)
  })

  test('keeps raw HTML as text nodes', () => {
    const ast = parseSafeMarkdown('<script>alert(1)</script>')
    const para = ast.find((b) => b.type === 'paragraph')
    expect(para?.type).toBe('paragraph')
    if (para?.type === 'paragraph') {
      const text = para.children.map((c) => (c.type === 'text' ? c.value : '')).join('')
      expect(text).toContain('<script>alert(1)</script>')
    }
  })
})

describe('MarkdownBlock', () => {
  test('does not inject script elements from content', () => {
    const block: Block = {
      id: 'blk_md',
      type: 'markdown',
      data: { content: '<script>alert(1)</script>\n\n**safe**' },
    }
    const wrapper = mount(MarkdownBlock, { props: { block } })
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.text()).toContain('<script>alert(1)</script>')
    expect(wrapper.find('strong').text()).toBe('safe')
    wrapper.unmount()
  })
})
