<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'

import { isCssColor, TOKEN_DEFS, type ThemeOverrides, type TokenKey } from '../themeOverrides'

const props = defineProps<{
  /** Element that carries `.convui-theme`; null while the conversation is not rendered. */
  target: HTMLElement | null
  /** Overrides owned by the App (see `themeOverrides.ts`). */
  overrides: ThemeOverrides
}>()

const emit = defineEmits<{
  override: [key: TokenKey, value: string]
  reset: []
}>()

const values = reactive<Record<TokenKey, string>>({
  '--convui-primary': '#3c526d',
  '--convui-accent': '#e6d699',
  '--convui-background': '#f2f1eb',
  '--convui-foreground': '#202a36',
  '--convui-surface': '#ffffff',
  '--convui-border': '#c8ced6',
})
/** Text the user typed that is not a CSS color (not applied). */
const invalid = ref<Partial<Record<TokenKey, string>>>({})

function toHexColor(raw: string): string | null {
  const value = raw.trim()
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value.toLowerCase()
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    const r = value[1]
    const g = value[2]
    const b = value[3]
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase()
  }
  const rgb = value.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (!rgb) return null
  const toHex = (n: string) => Number(n).toString(16).padStart(2, '0')
  return `#${toHex(rgb[1]!)}${toHex(rgb[2]!)}${toHex(rgb[3]!)}`
}

function readFromTarget() {
  if (!props.target) return
  const styles = getComputedStyle(props.target)
  for (const { key } of TOKEN_DEFS) {
    const current = props.overrides[key] ?? styles.getPropertyValue(key).trim()
    const hex = current ? toHexColor(current) : null
    if (hex) values[key] = hex
  }
}

function onInput(key: TokenKey, event: Event) {
  const value = (event.target as HTMLInputElement).value.trim()
  if (!isCssColor(value)) {
    invalid.value = { ...invalid.value, [key]: value }
    return
  }
  const next = { ...invalid.value }
  delete next[key]
  invalid.value = next
  values[key] = toHexColor(value) ?? value
  emit('override', key, value)
}

function resetTokens() {
  invalid.value = {}
  emit('reset')
  // Re-read theme defaults once the App has cleared the overrides.
  requestAnimationFrame(() => readFromTarget())
}

watch(
  () => props.target,
  () => readFromTarget(),
)

onMounted(() => {
  readFromTarget()
})

defineExpose({ readFromTarget, resetTokens })
</script>

<template>
  <div class="token-editor">
    <div class="token-editor__header">
      <h3 class="token-editor__title">Resolved values</h3>
      <button type="button" class="token-editor__reset" @click="resetTokens">Reset tokens</button>
    </div>
    <p v-if="!target" class="token-editor__note" role="status">
      Open the conversation to preview token edits. Saved edits apply when it opens.
    </p>
    <ul class="token-editor__list">
      <li v-for="item in TOKEN_DEFS" :key="item.key" class="token-editor__row">
        <span
          class="token-editor__swatch"
          :style="{ background: values[item.key] }"
          aria-hidden="true"
        />
        <label class="token-editor__label" :for="item.key">{{ item.label }}</label>
        <input
          :id="item.key"
          class="token-editor__color"
          type="color"
          :value="values[item.key]"
          :aria-label="item.label"
          @input="onInput(item.key, $event)"
        />
        <input
          class="token-editor__text"
          type="text"
          :value="invalid[item.key] ?? values[item.key]"
          spellcheck="false"
          :aria-label="`${item.label} value`"
          :aria-invalid="invalid[item.key] !== undefined ? 'true' : undefined"
          :aria-describedby="invalid[item.key] !== undefined ? `${item.key}-error` : undefined"
          @change="onInput(item.key, $event)"
        />
        <p
          v-if="invalid[item.key] !== undefined"
          :id="`${item.key}-error`"
          class="token-editor__error"
          role="alert"
        >
          Not a CSS color. The previous value is still applied.
        </p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.token-editor {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.token-editor__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.token-editor__title {
  margin: 0;
  font-size: var(--convui-font-size-sm, 0.8125rem);
  font-weight: var(--convui-font-weight-medium, 500);
  color: var(--convui-muted, #52606d);
}

.token-editor__reset {
  border: var(--convui-border-width, 1px) solid var(--convui-border, #c8ced6);
  border-radius: var(--convui-radius-sm, 0.25rem);
  background: var(--convui-surface, #fff);
  color: var(--convui-primary, #3c526d);
  font: inherit;
  font-size: var(--convui-font-size-sm, 0.8125rem);
  padding: 0.2rem 0.5rem;
  cursor: pointer;
}

.token-editor__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.token-editor__row {
  display: grid;
  grid-template-columns: 1.5rem minmax(4.5rem, auto) 2rem minmax(0, 1fr);
  align-items: center;
  gap: 0.5rem;
}

.token-editor__swatch {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 0.25rem;
  border: var(--convui-border-width, 1px) solid var(--convui-border, #c8ced6);
}

.token-editor__label {
  font-size: var(--convui-font-size-sm, 0.8125rem);
  color: var(--convui-muted, #52606d);
}

.token-editor__color {
  width: 2rem;
  height: 1.5rem;
  padding: 0;
  border: var(--convui-border-width, 1px) solid var(--convui-border, #c8ced6);
  border-radius: 0.25rem;
  background: transparent;
  cursor: pointer;
}

.token-editor__note,
.token-editor__error {
  grid-column: 1 / -1;
  margin: 0;
  font-size: var(--convui-font-size-sm, 0.8125rem);
  color: var(--convui-muted, #52606d);
}

.token-editor__error {
  color: var(--convui-danger, #9b3e39);
}

.token-editor__text[aria-invalid='true'] {
  border-color: var(--convui-danger, #9b3e39);
}

.token-editor__text {
  min-width: 0;
  border: var(--convui-border-width, 1px) solid var(--convui-border, #c8ced6);
  border-radius: 0.25rem;
  padding: 0.25rem 0.375rem;
  font-family: var(--convui-font-mono, ui-monospace, Menlo, monospace);
  font-size: 0.75rem;
  color: var(--convui-foreground, #202a36);
  background: var(--convui-surface, #fff);
}
</style>
