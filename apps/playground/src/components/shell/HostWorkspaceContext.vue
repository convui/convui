<script setup lang="ts">
defineProps<{
  variant?: 'panel' | 'page' | 'inline'
}>()

const items = [
  { title: 'Design system', detail: 'Review component states' },
  { title: 'Protocol tests', detail: 'Confirm stream and actions' },
  { title: 'Documentation', detail: 'Prepare the release notes' },
]
</script>

<template>
  <section class="pg-host" :data-variant="variant ?? 'panel'" aria-label="Host application context">
    <header class="pg-host__header">
      <template v-if="variant === 'inline'">
        <h2 class="pg-host__heading">Website redesign</h2>
        <p class="pg-host__lede">Get an update on the project without leaving this page.</p>
      </template>
      <template v-else>
        <h2 class="pg-host__heading">Project workspace</h2>
        <p class="pg-host__title">Website redesign</p>
        <p class="pg-host__meta">Q1 release · Design team</p>
      </template>
    </header>
    <div v-if="variant !== 'inline'" class="pg-host__divider" aria-hidden="true" />
    <ul v-if="variant !== 'inline'" class="pg-host__list">
      <li v-for="item in items" :key="item.title" class="pg-host__item">
        <p class="pg-host__item-title">{{ item.title }}</p>
        <p class="pg-host__item-detail">{{ item.detail }}</p>
      </li>
    </ul>
    <div v-if="$slots.default" class="pg-host__slot">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.pg-host {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  width: 100%;
  height: 100%;
  padding: var(--convui-space-6, 1.5rem);
  background: var(--convui-surface, #fff);
  border: var(--convui-border-width, 1px) solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-lg, 0.75rem);
  overflow: auto;
}

.pg-host[data-variant='page'] {
  background: var(--convui-background, #f2f1eb);
}

/* Figma Inline / Contextual 141:996 — document page, conversation slotted below heading */
.pg-host[data-variant='inline'] {
  height: 100%;
  padding: var(--convui-space-6, 1.5rem) var(--convui-space-4, 1rem);
  background: var(--convui-background, #f2f1eb);
  border: none;
  border-radius: 0;
  overflow: auto;
}

.pg-host[data-variant='inline'] .pg-host__header {
  box-sizing: border-box;
  width: 100%;
  max-width: 45rem;
  margin-inline: auto;
  margin-block-end: var(--convui-space-6, 1.5rem);
}

.pg-host[data-variant='inline'] .pg-host__slot {
  display: flex;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-width: 45rem;
  min-height: 28rem;
  margin-inline: auto;
  margin-top: 0;
}

.pg-host__header {
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-2, 0.5rem);
}

.pg-host__heading {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: var(--convui-font-size-h2, 1.25rem);
  font-weight: var(--convui-font-weight-semibold, 600);
  line-height: var(--convui-line-height-h2, 1.75rem);
}

.pg-host__title {
  margin: 0;
  color: var(--convui-foreground, #202a36);
  font-size: var(--convui-font-size-h3, 1.0625rem);
  font-weight: var(--convui-font-weight-semibold, 600);
  line-height: var(--convui-line-height-h3, 1.5rem);
}

.pg-host__lede {
  margin: 0;
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-body, 1.0625rem);
  font-weight: var(--convui-font-weight-regular, 400);
  line-height: var(--convui-line-height-body, 1.625rem);
}

.pg-host__meta {
  margin: 0;
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
  font-weight: var(--convui-font-weight-medium, 500);
  line-height: var(--convui-line-height-sm, 1.1875rem);
}

.pg-host__divider {
  height: 1px;
  margin: var(--convui-space-4, 1rem) 0;
  background: var(--convui-border, #d9dee0);
}

.pg-host__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--convui-space-4, 1rem);
}

.pg-host__item {
  padding: var(--convui-space-3, 0.75rem);
  border: var(--convui-border-width, 1px) solid var(--convui-border, #d9dee0);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-surface, #fff);
}

.pg-host__item-title {
  margin: 0 0 var(--convui-space-1, 0.25rem);
  color: var(--convui-foreground, #202a36);
  font-size: var(--convui-font-size-h3, 1.0625rem);
  font-weight: var(--convui-font-weight-semibold, 600);
}

.pg-host__item-detail {
  margin: 0;
  color: var(--convui-muted, #52606d);
  font-size: var(--convui-font-size-sm, 0.8125rem);
}

.pg-host__slot {
  margin-top: var(--convui-space-4, 1rem);
  min-width: 0;
}
</style>
