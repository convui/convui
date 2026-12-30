import { defineConfig } from 'vitepress'
import { resolve } from 'node:path'

export default defineConfig({
  title: 'Convui',
  description: 'Open-source infrastructure for conversational and generative UI',
  cleanUrls: true,
  lastUpdated: true,
  ignoreDeadLinks: true,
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
      { text: 'Components', link: '/components/' },
      { text: 'Architecture', link: '/guide/architecture' },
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
      ],
      '/components/': [
        {
          text: 'Components',
          items: [
            { text: 'Overview', link: '/components/' },
            { text: 'Button', link: '/components/button' },
            { text: 'IconButton', link: '/components/icon-button' },
            { text: 'TextField', link: '/components/text-field' },
            { text: 'StatusBadge', link: '/components/status-badge' },
            { text: 'Composer', link: '/components/composer' },
            { text: 'Message', link: '/components/message' },
            { text: 'Conversation', link: '/components/conversation' },
          ],
        },
      ],
    },
    socialLinks: [{ icon: 'github', link: 'https://github.com/convui/convui' }],
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Convui',
    },
    search: {
      provider: 'local',
    },
  },
  vite: {
    resolve: {
      alias: {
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
