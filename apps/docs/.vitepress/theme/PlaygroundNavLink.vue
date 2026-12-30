<script setup lang="ts">
import { computed, inject } from 'vue'

/**
 * Playground control that leaves the VitePress SPA entirely.
 *
 * VitePress captures same-origin <a> clicks (unless `target` is set) and calls
 * router.go(href). With `base: '/docs/'`, go('/') resolves to Not Found (404).
 *
 * `VITE_CONVUI_PLAYGROUND_URL` is inlined from config (`/` in unified proxy mode).
 * When docs are opened directly on :5174, `/` only redirects back to `/docs/`, so
 * we fall back to the playground origin on :5173.
 */
const props = defineProps<{
  /** Passed by VitePress when rendering inside the mobile drawer. */
  screenMenu?: boolean
}>()

const configuredUrl = (import.meta as ImportMeta & { env: Record<string, string> }).env
  .VITE_CONVUI_PLAYGROUND_URL

const href = computed(() => {
  const configured =
    typeof configuredUrl === 'string' && configuredUrl.length > 0 ? configuredUrl : '/'
  if (typeof window === 'undefined') return configured
  // Standalone / direct VitePress port: root is not the playground.
  if (window.location.port === '5174' && (configured === '/' || configured === '')) {
    return `${window.location.protocol}//${window.location.hostname}:5173/`
  }
  return configured
})

const closeScreen = inject<() => void>('close-screen', () => undefined)

function onNavigate(event: MouseEvent) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }
  // Always hard-navigate so VitePress cannot SPA-route this href into a 404.
  event.preventDefault()
  if (props.screenMenu) closeScreen()
  window.location.assign(href.value)
}
</script>

<template>
  <a
    class="VPLink link convui-nav-playground"
    :class="screenMenu ? 'VPNavScreenMenuLink' : 'VPNavBarMenuLink'"
    :href="href"
    target="_self"
    @click="onNavigate"
  >
    <span>Playground</span>
  </a>
</template>
