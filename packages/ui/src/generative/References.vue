<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Icon from '../components/Icon.vue'
import { parseGenerativePayload } from './parse'
import type { ReferencesPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: ReferencesPayload
}>()

const payload = computed((): ReferencesPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('references', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('references', props.data)
    return result.ok ? result.data : null
  }
  return null
})

/** Allow only http(s) absolute URLs; reject javascript:, data:, relative, etc. */
function safeHref(url: string | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.href
  } catch {
    return null
  }
}

const items = computed(() => {
  const data = payload.value
  if (!data) return []
  return data.items.map((item, index) => ({
    key: item.id ?? String(index),
    index: index + 1,
    title: item.title,
    meta: item.source ?? item.description,
    href: safeHref(item.url),
  }))
})

const helperText = computed(() => {
  const data = payload.value
  if (!data) return null
  // Explicit helper (including '') wins; omit the field to use the default count line.
  if (data.helper !== undefined) return data.helper.trim() ? data.helper : null
  const count = data.items.length
  if (count === 0) return null
  return `${count} reference${count === 1 ? '' : 's'} used in this answer`
})
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-references"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="references"
  >
    <template v-if="payload">
      <h3 class="convui-gblock-references__title">{{ payload.title ?? 'Sources' }}</h3>
      <p v-if="helperText" class="convui-gblock-references__helper">{{ helperText }}</p>
      <ul v-if="items.length" class="convui-gblock-references__list">
        <li v-for="item in items" :key="item.key" class="convui-gblock-references__item">
          <span class="convui-gblock-references__index" aria-hidden="true">{{ item.index }}</span>
          <div class="convui-gblock-references__item-body">
            <a
              v-if="item.href"
              class="convui-gblock-references__link"
              :href="item.href"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span class="convui-gblock-references__item-title">{{ item.title }}</span>
            </a>
            <span v-else class="convui-gblock-references__item-title">{{ item.title }}</span>
            <p v-if="item.meta" class="convui-gblock-references__meta">{{ item.meta }}</p>
          </div>
          <span class="convui-gblock-references__chevron" aria-hidden="true">
            <Icon name="chevron-right" size="sm" />
          </span>
        </li>
      </ul>
      <p v-else class="convui-gblock__fallback" role="status">No references.</p>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display references.</p>
  </div>
</template>
