<script setup lang="ts">
import type { ThemeName } from '@convui/ui'
import { computed } from 'vue'

const props = defineProps<{
  theme: ThemeName
  docsUrl: string
  githubUrl: string
}>()

const emit = defineEmits<{
  'toggle-theme': []
}>()

const isDark = computed(() => props.theme === 'dark')
const logoSrc = computed(() => (isDark.value ? '/brand/logo-dark.svg' : '/brand/logo-light.svg'))
const themeLabel = computed(() => (isDark.value ? 'Dark' : 'Light'))
</script>

<template>
  <header class="pg-nav">
    <!-- Page heading: "Convui Playground" (logo alt + identity). -->
    <h1 class="pg-nav__brand">
      <img class="pg-nav__logo" :src="logoSrc" alt="Convui" height="25" width="143" />
      <span class="pg-nav__identity"><span aria-hidden="true">/&nbsp;&nbsp;</span>Playground</span>
    </h1>
    <div class="pg-nav__spacer" aria-hidden="true" />
    <nav class="pg-nav__actions" aria-label="Playground links">
      <a class="pg-nav__link" :href="docsUrl" rel="noopener">Documentation</a>
      <a class="pg-nav__link" :href="githubUrl" target="_blank" rel="noopener noreferrer">
        GitHub
      </a>
      <button
        type="button"
        class="pg-chip"
        :aria-label="`Theme: ${themeLabel} (switch to ${isDark ? 'Light' : 'Dark'})`"
        @click="emit('toggle-theme')"
      >
        {{ themeLabel }}
      </button>
    </nav>
  </header>
</template>

<style scoped>
/* Figma 140:225 — h 64, padding 24, gap 16, surface */
.pg-nav {
  display: flex;
  align-items: center;
  gap: var(--convui-space-4, 1rem);
  box-sizing: border-box;
  height: 4rem;
  min-height: 4rem;
  padding: 0 1.5rem;
  background: var(--convui-surface, #fff);
}

.pg-nav__brand {
  margin: 0;
  font: inherit;
  display: flex;
  align-items: center;
  gap: var(--convui-space-4, 1rem);
  min-width: 0;
}

.pg-nav__logo {
  display: block;
  height: 1.5665rem;
  width: auto;
}

.pg-nav__identity {
  color: var(--convui-muted, #52606d);
  font-size: 0.9375rem;
  font-weight: 400;
  line-height: 1.375rem;
  white-space: nowrap;
}

.pg-nav__spacer {
  flex: 1;
  min-width: 0;
}

.pg-nav__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--convui-space-4, 1rem);
  min-width: 0;
}

.pg-nav__link {
  color: var(--convui-foreground, #202a36);
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.1875rem;
  text-decoration: none;
  white-space: nowrap;
}

.pg-nav__link:hover {
  text-decoration: underline;
}

.pg-nav__link:focus-visible {
  outline: 2px solid var(--convui-focus, var(--convui-primary, #3c526d));
  outline-offset: 2px;
  border-radius: 2px;
}

@media (max-width: 767px) {
  .pg-nav {
    height: auto;
    min-height: 4rem;
    padding: 0.75rem 1rem;
    flex-wrap: wrap;
  }

  .pg-nav__spacer {
    display: none;
  }

  .pg-nav__actions {
    width: 100%;
  }
}
</style>
