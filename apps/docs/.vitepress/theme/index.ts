import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import { installDefaultBlockComponents, themeClassNames } from '@convui/ui'
import '@convui/ui/fonts.css'
import './custom.css'
import DemoFrame from './DemoFrame.vue'
import FoundationsExplorer from './FoundationsExplorer.vue'
import PlaygroundNavLink from './PlaygroundNavLink.vue'
import PropsPlayground from './PropsPlayground.vue'
import ThemeCompare from './ThemeCompare.vue'
import TokenSwatches from './TokenSwatches.vue'

installDefaultBlockComponents()

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('DemoFrame', DemoFrame)
    app.component('PlaygroundNavLink', PlaygroundNavLink)
    app.component('TokenSwatches', TokenSwatches)
    app.component('FoundationsExplorer', FoundationsExplorer)
    app.component('ThemeCompare', ThemeCompare)
    app.component('PropsPlayground', PropsPlayground)
  },
  setup() {
    if (typeof document !== 'undefined') {
      for (const className of themeClassNames('default').split(' ')) {
        document.documentElement.classList.add(className)
      }
    }
  },
} satisfies Theme
