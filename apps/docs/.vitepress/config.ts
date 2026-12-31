import { defineConfig, postcssIsolateStyles } from 'vitepress'
import { resolve } from 'node:path'
import { themeClassNames } from '../../../packages/ui/src/theme'

/**
 * Overlapping guides are canonical under `apps/docs/guide/`.
 * Repo-root `docs/*.md` symlinks to those files. Links between pages use
 * VitePress routes (no `.md`, site-absolute paths), so they resolve on the site,
 * not when the files are browsed on GitHub; the README links the sources directly.
 * VitePress-only pages (getting-started, theming, components) stay here.
 *
 * `CONVUI_DOCS_BASE` selects the public base path:
 * - unified `pnpm dev` proxy → `/docs/`
 * - standalone `pnpm docs:dev` → `/`
 * - GitHub Pages (future) → project path via the same env
 *
 * `CONVUI_PLAYGROUND_URL` selects the Playground link (same-tab navigation):
 * - unified `pnpm dev` → `/` (playground root; do not append `/docs/`)
 * - standalone docs → `http://localhost:5173/` by default
 * - production → set explicitly (absolute or site-relative)
 */
const base = process.env.CONVUI_DOCS_BASE || '/'
/**
 * Playground href for the custom nav component (must NOT go through VitePress
 * `nav.link` resolution — with `base: '/docs/'`, `link: '/'` becomes `/docs/`).
 */
/**
 * One sidebar for the Design System and the component catalog, so Foundations and
 * every primitive page are reachable from each other (F04 Primitives).
 */
const foundationItems = [
  { text: 'Overview', link: '/design-system/foundations' },
  { text: 'Colors', link: '/design-system/colors' },
  { text: 'Themes', link: '/design-system/themes' },
  { text: 'Typography', link: '/design-system/typography' },
  { text: 'Spacing & Sizing', link: '/design-system/spacing-sizing' },
  { text: 'Borders & Radius', link: '/design-system/borders-radius' },
  { text: 'Elevation', link: '/design-system/elevation' },
  { text: 'Motion', link: '/design-system/motion' },
  { text: 'Accessibility', link: '/design-system/accessibility' },
  { text: 'Design Tokens', link: '/design-system/design-tokens' },
]

const primitiveItems = [
  { text: 'Button', link: '/components/button' },
  { text: 'IconButton', link: '/components/icon-button' },
  { text: 'Icon', link: '/components/icon' },
  { text: 'TextField', link: '/components/text-field' },
  { text: 'Selection', link: '/components/selection' },
  { text: 'StatusBadge', link: '/components/status-badge' },
  { text: 'Menu', link: '/components/menu' },
  { text: 'Tooltip', link: '/components/tooltip' },
  { text: 'Skeleton', link: '/components/skeleton' },
]

const conversationItems = [
  { text: 'Conversation', link: '/components/conversation' },
  { text: 'Message', link: '/components/message' },
  { text: 'Composer', link: '/components/composer' },
  { text: 'MessageBubble', link: '/components/message-bubble' },
  { text: 'MessageActions', link: '/components/message-actions' },
  { text: 'AttachmentComposer', link: '/components/attachment-composer' },
  { text: 'Suggestions', link: '/components/suggestions' },
  { text: 'ExecutionState', link: '/components/execution-state' },
  { text: 'ChatLauncher', link: '/components/chat-launcher' },
  { text: 'FloatingConversation', link: '/components/floating-conversation' },
]

const protocolBlockItems = [
  { text: 'Overview', link: '/design-system/protocol-blocks' },
  { text: 'TextBlock', link: '/components/text-block' },
  { text: 'MarkdownBlock', link: '/components/markdown-block' },
  { text: 'StatsBlock', link: '/components/stats-block' },
  { text: 'ListBlock', link: '/components/list-block' },
  { text: 'TableBlock', link: '/components/table-block' },
  { text: 'ProgressBlock', link: '/components/progress-block' },
  { text: 'ChecklistBlock', link: '/components/checklist-block' },
  { text: 'ActionsBlock', link: '/components/actions-block' },
  { text: 'ConfirmationBlock', link: '/components/confirmation-block' },
  { text: 'FallbackBlock', link: '/components/fallback-block' },
  { text: 'CustomBlock', link: '/components/custom-block' },
]

const generativeBlockItems = [
  { text: 'Overview', link: '/design-system/generative-blocks' },
  { text: 'EntityCard', link: '/components/entity-card' },
  { text: 'Chart', link: '/components/chart' },
  { text: 'Form', link: '/components/form-block' },
  { text: 'Choice', link: '/components/choice' },
  { text: 'Attachment', link: '/components/attachment-block' },
  { text: 'References', link: '/components/references' },
  { text: 'Steps', link: '/components/steps' },
  { text: 'Approval', link: '/components/approval' },
  { text: 'Schedule', link: '/components/schedule' },
  { text: 'DataTable', link: '/components/data-table' },
  { text: 'CustomRenderer', link: '/components/custom-renderer' },
  { text: 'Skeleton (generative)', link: '/components/skeleton#generative-blocks' },
]

const designSystemSidebar = [
  {
    text: 'Design System',
    items: [
      { text: 'Overview', link: '/design-system/' },
      { text: 'Foundations', collapsed: false, items: foundationItems },
    ],
  },
  {
    text: 'Primitives',
    collapsed: false,
    items: primitiveItems,
  },
  {
    text: 'Conversation',
    collapsed: false,
    items: conversationItems,
  },
  {
    text: 'Protocol Blocks',
    collapsed: true,
    items: protocolBlockItems,
  },
  {
    text: 'Generative Blocks',
    collapsed: true,
    items: generativeBlockItems,
  },
  // Add the Composition group here as its pages ship.
]

const playgroundUrl =
  process.env.CONVUI_PLAYGROUND_URL ||
  (process.env.CONVUI_DOCS_BASE === '/docs/' ? '/' : 'http://localhost:5173/')

export default defineConfig({
  title: 'Convui',
  description: 'Open-source infrastructure for conversational and generative UI',
  base,
  cleanUrls: true,
  lastUpdated: true,
  markdown: {
    theme: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
  },
  transformPageData(page) {
    const catalog =
      page.relativePath.startsWith('design-system/') ||
      primitiveItems.some((item) => `${item.link.slice(1)}.md` === page.relativePath) ||
      conversationItems.some((item) => `${item.link.slice(1)}.md` === page.relativePath) ||
      protocolBlockItems.some((item) => `${item.link.slice(1)}.md` === page.relativePath) ||
      generativeBlockItems.some((item) => {
        const path = item.link.split('#')[0] ?? item.link
        return `${path.slice(1)}.md` === page.relativePath
      })
    if (catalog) page.frontmatter.pageClass = 'convui-catalog'
  },
  // Dead internal links fail the build (F02.1). VitePress also reports localhost
  // links as dead, which keeps dev-only URLs out of the published docs.
  head: [
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap',
      },
    ],
    // VitePress does not prefix `head` URLs with `base`.
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }],
    [
      'link',
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: `${base}favicon-dark.svg`,
        media: '(prefers-color-scheme: dark)',
      },
    ],
  ],
  /**
   * The VitePress shell palette (`theme/custom.css`) reads the Ardósia primitives,
   * which `@convui/ui` scopes to `.convui-theme`. Put the class on `<html>` in the
   * static HTML so pages are styled before hydration (the theme `setup()` adds it
   * in dev, where there is no SSR).
   */
  transformHtml(code) {
    const classes = themeClassNames('default')
    return code.replace(/<html(?![^>]*\bclass=)([^>]*)>/, `<html$1 class="${classes}">`)
  },
  themeConfig: {
    siteTitle: false,
    logo: {
      light: '/brand/logo-light.svg',
      dark: '/brand/logo-dark.svg',
      alt: 'Convui',
    },
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      {
        text: 'Design System',
        link: '/design-system/',
        activeMatch: '^/design-system/',
      },
      { text: 'Components', link: '/components/', activeMatch: '^/components/' },
      { text: 'Architecture', link: '/guide/architecture' },
      // Custom component avoids VitePress base-joining of `/` → `/docs/`.
      { component: 'PlaygroundNavLink' },
      {
        text: 'GitHub',
        link: 'https://github.com/convui/convui',
      },
    ],
    sidebar: {
      '/guide/': [
        {
          text: 'Guide',
          items: [
            { text: 'Getting started', link: '/guide/getting-started' },
            { text: 'Architecture', link: '/guide/architecture' },
            { text: 'Lifecycle', link: '/guide/lifecycle' },
            { text: 'Protocol', link: '/guide/protocol' },
            { text: 'Usage', link: '/guide/usage' },
            { text: 'Theming', link: '/guide/theming' },
            { text: 'Security', link: '/guide/security' },
            { text: 'Loading & Feedback', link: '/guide/loading-feedback' },
            { text: 'Playground V2', link: '/guide/playground' },
            { text: 'Contributing to the catalog', link: '/guide/contributing' },
            { text: 'Roadmap', link: '/guide/roadmap' },
          ],
        },
        {
          text: 'API & TypeScript',
          items: [
            { text: 'Public API', link: '/guide/public-api' },
            { text: 'TypeScript', link: '/guide/typescript' },
            { text: 'Vue integration', link: '/guide/vue-integration' },
            { text: 'Custom blocks', link: '/guide/custom-blocks' },
            { text: 'Custom actions', link: '/guide/custom-actions' },
            { text: 'Custom transports', link: '/guide/custom-transports' },
          ],
        },
      ],

      '/design-system/': designSystemSidebar,
      '/components/': designSystemSidebar,
    },
    // GitHub is a top-level nav link (Figma header); no duplicate social icon.
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Convui',
    },
    search: {
      provider: 'local',
    },
  },
  vite: {
    css: {
      postcss: {
        plugins: [postcssIsolateStyles({ includeFiles: [/vitepress.*vp-doc\.css$/] })],
      },
    },
    define: {
      // Consumed by PlaygroundNavLink (client). Prefer explicit env; fallback above.
      'import.meta.env.VITE_CONVUI_PLAYGROUND_URL': JSON.stringify(playgroundUrl),
    },
    server: {
      port: 5174,
      strictPort: true,
      host: '127.0.0.1',
    },
    resolve: {
      alias: {
        // Raw theme sources for the Foundations explorer (`?raw`); must precede `@convui/ui`.
        '@convui/ui/styles': resolve(__dirname, '../../../packages/ui/src/styles'),
        '@convui/ui/themes': resolve(__dirname, '../../../packages/ui/src/themes'),
        '@convui/ui/fonts.css': resolve(
          __dirname,
          '../../../packages/ui/src/assets/fonts/fonts.css',
        ),
        '@convui/ui': resolve(__dirname, '../../../packages/ui/src/index.ts'),
        '@convui/vue': resolve(__dirname, '../../../packages/vue/src/index.ts'),
        '@convui/core': resolve(__dirname, '../../../packages/core/src/index.ts'),
        '@convui/protocol': resolve(__dirname, '../../../packages/protocol/src/index.ts'),
      },
    },
  },
})
