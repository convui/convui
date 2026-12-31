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

  test('parses ATX headings h1–h3 without leaving raw # syntax', () => {
    const ast = parseSafeMarkdown('## Editorial demo\n\nBody paragraph.')
    const heading = ast.find((b) => b.type === 'heading')
    expect(heading).toMatchObject({ type: 'heading', level: 2 })
    if (heading?.type === 'heading') {
      const text = heading.children.map((c) => (c.type === 'text' ? c.value : '')).join('')
      expect(text).toBe('Editorial demo')
      expect(text.includes('##')).toBe(false)
    }
    expect(ast.some((b) => b.type === 'paragraph')).toBe(true)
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

  test('renders headings as semantic elements', () => {
    const block: Block = {
      id: 'blk_md_h',
      type: 'markdown',
      data: { content: '## Editorial demo\n\nNext line.' },
    }
    const wrapper = mount(MarkdownBlock, { props: { block } })
    expect(wrapper.find('h2').text()).toBe('Editorial demo')
    expect(wrapper.text()).not.toContain('##')
    wrapper.unmount()
  })
})
