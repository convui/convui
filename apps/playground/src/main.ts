import { createApp } from 'vue'
import { registerBlock } from '@convui/vue'
import { installDefaultBlockComponents } from '@convui/ui'

// Theme + base styles resolve via the @convui/ui → packages/ui/src alias
import '@convui/ui/fonts.css'
import '@convui/ui/themes/default.css'
import '@convui/ui/themes/dark.css'
import '@convui/ui/styles/base.css'
import './styles/playground.css'

import App from './App.vue'
import ProductCard from './components/ProductCard.vue'

installDefaultBlockComponents()
registerBlock('product-card', { component: ProductCard })

createApp(App).mount('#app')
