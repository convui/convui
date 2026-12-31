import { defineConfig } from 'vitepress'
import { resolve } from 'node:path'

/**
 * Overlapping guides are canonical under `apps/docs/guide/`.
 * Repo-root `docs/*.md` symlinks to those files for GitHub browsing.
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
const designSystemSidebar = [
  {
    text: 'Design System',
    items: [
      { text: 'Foundations', link: '/design-system/foundations' },
      { text: 'Components overview', link: '/components/' },
    ],
  },
  {
    text: 'Primitives',
    items: [
      { text: 'Button', link: '/components/button' },
      { text: 'IconButton', link: '/components/icon-button' },
      { text: 'Icon', link: '/components/icon' },
      { text: 'TextField', link: '/components/text-field' },
      { text: 'Selection', link: '/components/selection' },
      { text: 'StatusBadge', link: '/components/status-badge' },
      { text: 'Menu', link: '/components/menu' },
      { text: 'Tooltip', link: '/components/tooltip' },
      { text: 'Skeleton', link: '/components/skeleton' },
    ],
  },
  {
    text: 'Conversation',
    items: [
      { text: 'Conversation', link: '/components/conversation' },
      { text: 'Message', link: '/components/message' },
      { text: 'Composer', link: '/components/composer' },
    ],
  },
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
  // Dead internal links fail the build (F02.1). External remotes may 404 offline.
  ignoreDeadLinks: [/^https?:\/\/localhost/, /^https?:\/\/127\.0\.0\.1/],
  head: [
    [
      'link',
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&display=swap',
      },
    ],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
  ],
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
        link: '/design-system/foundations',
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
    socialLinks: [{ icon: 'github', link: 'https://github.com/convui/convui' }],
    footer: {
      message: `Released under the MIT License. Playground: ${playgroundUrl}`,
      copyright: 'Convui',
    },
    search: {
      provider: 'local',
    },
  },
  vite: {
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
