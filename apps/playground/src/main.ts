import { createApp } from 'vue'

// Theme + base styles resolve via the @convui/ui → packages/ui/src alias
import '@convui/ui/fonts.css'
import '@convui/ui/themes/default.css'
import '@convui/ui/themes/dark.css'
import '@convui/ui/styles/base.css'
import './styles/playground.css'

import App from './App.vue'
import './playgroundRegistries'

createApp(App).mount('#app')
