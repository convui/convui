import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import { installDefaultBlockComponents, themeClassNames } from '@convui/ui'
import '@convui/ui/fonts.css'
import './custom.css'
import DemoFrame from './DemoFrame.vue'
import PlaygroundNavLink from './PlaygroundNavLink.vue'
import TokenSwatches from './TokenSwatches.vue'

installDefaultBlockComponents()

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('DemoFrame', DemoFrame)
    app.component('PlaygroundNavLink', PlaygroundNavLink)
    app.component('TokenSwatches', TokenSwatches)
  },
  setup() {
    if (typeof document !== 'undefined') {
      for (const className of themeClassNames('default').split(' ')) {
        document.documentElement.classList.add(className)
      }
    }
  },
} satisfies Theme
