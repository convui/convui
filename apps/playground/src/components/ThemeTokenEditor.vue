<script setup lang="ts">
import { onMounted, reactive, watch } from 'vue'

export type TokenKey =
  | '--convui-primary'
  | '--convui-accent'
  | '--convui-background'
  | '--convui-foreground'
  | '--convui-surface'
  | '--convui-border'

const TOKEN_DEFS: { key: TokenKey; label: string }[] = [
  { key: '--convui-primary', label: 'primary' },
  { key: '--convui-accent', label: 'accent' },
  { key: '--convui-background', label: 'background' },
  { key: '--convui-foreground', label: 'foreground' },
  { key: '--convui-surface', label: 'surface' },
  { key: '--convui-border', label: 'border' },
]

const props = defineProps<{
  /** Element that carries `.convui-theme` */
  target: HTMLElement | null
}>()

const values = reactive<Record<TokenKey, string>>({
  '--convui-primary': '#3c526d',
  '--convui-accent': '#e6d699',
  '--convui-background': '#f2f1eb',
  '--convui-foreground': '#202a36',
  '--convui-surface': '#ffffff',
  '--convui-border': '#c8ced6',
})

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
    const current = styles.getPropertyValue(key).trim()
    const hex = current ? toHexColor(current) : null
    if (hex) {
      values[key] = hex
    }
  }
}

function applyToken(key: TokenKey, value: string) {
  if (!props.target) return
  props.target.style.setProperty(key, value)
}

function onInput(key: TokenKey, event: Event) {
  const value = (event.target as HTMLInputElement).value
  values[key] = value
  applyToken(key, value)
}

function resetTokens() {
  readFromTarget()
  if (!props.target) return
  for (const { key } of TOKEN_DEFS) {
    props.target.style.removeProperty(key)
  }
  // Re-read theme defaults after clearing overrides
  requestAnimationFrame(() => readFromTarget())
}

watch(
  () => props.target,
  () => {
    readFromTarget()
  },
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
          :value="values[item.key]"
          spellcheck="false"
          :aria-label="`${item.label} value`"
          @change="onInput(item.key, $event)"
        />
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
