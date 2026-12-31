<script setup lang="ts">
import { nextTick, ref } from 'vue'

import { INSPECTOR_TABS, type InspectorTab } from '../../playgroundTypes'

const props = defineProps<{
  activeTab: InspectorTab
}>()

const emit = defineEmits<{
  'update:activeTab': [value: InspectorTab]
  hide: []
}>()

const PANEL_ID = 'pg-inspector-panel'
const tabId = (id: InspectorTab) => `pg-inspector-tab-${id}`
const tablist = ref<HTMLElement | null>(null)

/** APG tabs with automatic activation: arrows, Home and End move and select. */
async function onTabKeydown(event: KeyboardEvent) {
  const index = INSPECTOR_TABS.findIndex((tab) => tab.id === props.activeTab)
  const last = INSPECTOR_TABS.length - 1
  const next =
    event.key === 'ArrowRight'
      ? index === last
        ? 0
        : index + 1
      : event.key === 'ArrowLeft'
        ? index === 0
          ? last
          : index - 1
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? last
            : null
  if (next === null) return
  event.preventDefault()
  const tab = INSPECTOR_TABS[next]!
  emit('update:activeTab', tab.id)
  await nextTick()
  tablist.value?.querySelector<HTMLElement>(`#${tabId(tab.id)}`)?.focus()
}
</script>

<template>
  <aside id="pg-inspector" class="pg-inspector" aria-label="Playground inspector">
    <div class="pg-inspector__heading">
      <h2 class="pg-inspector__title">Inspector</h2>
      <button type="button" class="pg-inspector__hide" @click="emit('hide')">Hide</button>
    </div>

    <div
      ref="tablist"
      class="pg-inspector__tabs"
      role="tablist"
      aria-label="Inspector sections"
      @keydown="onTabKeydown"
    >
      <button
        v-for="tab in INSPECTOR_TABS"
        :id="tabId(tab.id)"
        :key="tab.id"
        type="button"
        role="tab"
        class="pg-inspector__tab"
        :class="{ 'pg-inspector__tab--active': activeTab === tab.id }"
        :aria-selected="activeTab === tab.id"
        :aria-controls="PANEL_ID"
        :tabindex="activeTab === tab.id ? 0 : -1"
        @click="emit('update:activeTab', tab.id)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="pg-inspector__divider" aria-hidden="true" />

    <div
      :id="PANEL_ID"
      class="pg-inspector__body"
      role="tabpanel"
      :aria-labelledby="tabId(activeTab)"
      tabindex="0"
    >
      <slot :name="activeTab" />
    </div>
  </aside>
</template>

<style scoped>
/* Figma 140:368 — w 332, padding 16, radius 12, surface + border */
.pg-inspector {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  box-sizing: border-box;
  width: 20.75rem;
  max-width: 100%;
  min-width: 0;
  min-height: 0;
  height: 100%;
  padding: 1rem;
  background: var(--convui-surface, #fff);
  border: 1px solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-lg, 0.75rem);
  overflow: hidden;
}

.pg-inspector__heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  height: 1.75rem;
}

.pg-inspector__title {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.5rem;
}

.pg-inspector__hide {
  margin-inline-start: auto;
  border: none;
  background: transparent;
  color: var(--convui-muted, #52606d);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.1875rem;
  cursor: pointer;
  padding: 0.25rem;
}

.pg-inspector__hide:hover {
  color: var(--convui-foreground, #202a36);
}

.pg-inspector__hide:focus-visible {
  outline: 2px solid var(--convui-focus, var(--convui-primary, #3c526d));
  outline-offset: 2px;
  border-radius: 2px;
}

/* Figma tabs: equal columns; active = background fill + radius 8 */
.pg-inspector__tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0;
  min-width: 0;
}

.pg-inspector__tab {
  box-sizing: border-box;
  height: 2.125rem;
  border: none;
  border-radius: var(--convui-radius-md, 0.5rem);
  background: transparent;
  color: var(--convui-muted, #52606d);
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1.1875rem;
  padding: 0.25rem;
  cursor: pointer;
  text-align: center;
}

.pg-inspector__tab--active {
  background: var(--convui-background, #f2f1eb);
  color: var(--convui-foreground, #202a36);
}

.pg-inspector__tab:focus-visible {
  outline: 2px solid var(--convui-focus, var(--convui-primary, #3c526d));
  outline-offset: 2px;
}

.pg-inspector__divider {
  height: 1px;
  background: var(--convui-border, #d9dee0);
  flex-shrink: 0;
}

.pg-inspector__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

@media (max-width: 1023px) {
  .pg-inspector {
    width: 100%;
    max-height: min(50vh, 28rem);
  }
}
</style>
