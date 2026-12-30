<script setup lang="ts">
import { inject } from 'vue'

/**
 * Playground control that bypasses VitePress `base` joining.
 * A plain `nav.link: '/'` under `base: '/docs/'` becomes `/docs/` — wrong for the
 * unified playground root. `VITE_CONVUI_PLAYGROUND_URL` is inlined from config.
 */
defineProps<{
  /** Passed by VitePress when rendering inside the mobile drawer. */
  screenMenu?: boolean
}>()

const playgroundUrl = (import.meta as ImportMeta & { env: Record<string, string> }).env
  .VITE_CONVUI_PLAYGROUND_URL

const href = typeof playgroundUrl === 'string' && playgroundUrl.length > 0 ? playgroundUrl : '/'

const closeScreen = inject<() => void>('close-screen', () => undefined)
</script>

<template>
  <a
    class="VPLink link convui-nav-playground"
    :class="screenMenu ? 'VPNavScreenMenuLink' : 'VPNavBarMenuLink'"
    :href="href"
    @click="screenMenu ? closeScreen() : undefined"
  >
    <span>Playground</span>
  </a>
</template>
