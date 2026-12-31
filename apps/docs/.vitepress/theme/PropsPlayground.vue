<script setup lang="ts">
/**
 * Interactive props playground for a component page: native controls edit the
 * public props of the real component, rendered live in Light and Dark, and the
 * matching Vue snippet can be copied.
 */
import { Button, Selection, TextField, themeClassNames, type ThemeName } from '@convui/ui'
import { useData } from 'vitepress'
import { computed, useId, type VNodeChild } from 'vue'

import CopyValue from './CopyValue.vue'
import ThemeCompare from './ThemeCompare.vue'
import {
  componentProps,
  initialValues,
  snippet,
  type PlaygroundControl,
  type PlaygroundValues,
} from './playground'

const props = withDefaults(
  defineProps<{
    /** Component name used in the generated snippet. */
    component: string
    controls: readonly PlaygroundControl[]
    /** Authored Vue markup for a structured default slot. */
    snippetContent?: string
    /** Fixed attributes for the snippet (bound in the slot, not editable). */
    snippetAttrs?: readonly string[]
    direction?: 'row' | 'column'
  }>(),
  {
    snippetContent: '',
    snippetAttrs: () => [],
    direction: 'row',
  },
)

const values = defineModel<PlaygroundValues>({ required: true })

defineSlots<{
  default?: (props: { props: PlaygroundValues; text: string; theme: ThemeName }) => VNodeChild
}>()

const baseId = useId()
const { isDark } = useData()
const frameTheme = computed(() => themeClassNames(isDark.value ? 'dark' : 'default'))
const bound = computed(() => componentProps(props.controls, values.value))
const slotText = computed(() => {
  const control = props.controls.find((item) => item.type === 'text' && item.slot)
  return control ? String(values.value[control.prop] ?? '') : ''
})
const code = computed(() =>
  snippet(props.component, props.controls, values.value, props.snippetContent, props.snippetAttrs),
)

function update(prop: string, value: string | number | boolean) {
  values.value = { ...values.value, [prop]: value }
}

function reset() {
  values.value = initialValues(props.controls)
}
</script>

<template>
  <div class="convui-props-playground vp-raw" :class="frameTheme">
    <fieldset class="convui-props-playground__controls">
      <legend>Props playground</legend>
      <template v-for="control in controls" :key="control.prop">
        <Selection
          v-if="control.type === 'boolean'"
          :label="control.label ?? control.prop"
          :model-value="Boolean(values[control.prop])"
          @update:model-value="update(control.prop, Boolean($event))"
        />
        <TextField
          v-else-if="control.type === 'text'"
          class="convui-props-playground__control"
          :label="control.label ?? (control.slot ? 'slot' : control.prop)"
          :model-value="String(values[control.prop] ?? '')"
          @update:model-value="update(control.prop, $event)"
        />
        <label v-else class="convui-props-playground__control">
          {{ control.label ?? control.prop }}
          <select
            v-if="control.type === 'select'"
            :id="`${baseId}-${control.prop}`"
            :value="values[control.prop]"
            @change="update(control.prop, ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="option in control.options" :key="option" :value="option">
              {{ option === '' ? '(none)' : option }}
            </option>
          </select>
          <input
            v-else
            :id="`${baseId}-${control.prop}`"
            type="number"
            :min="control.min"
            :max="control.max"
            :value="values[control.prop]"
            @input="update(control.prop, Number(($event.target as HTMLInputElement).value))"
          />
        </label>
      </template>
      <Button variant="secondary" size="sm" @click="reset">Reset</Button>
    </fieldset>

    <ThemeCompare v-slot="{ theme }" :direction="direction">
      <slot :props="bound" :text="slotText" :theme="theme" />
    </ThemeCompare>

    <div class="convui-props-playground__code">
      <div class="convui-props-playground__toolbar">
        <span>Vue</span>
        <CopyValue class="convui-props-playground__copy" :value="code" label="Copy snippet" />
      </div>
      <pre><code>{{ code }}</code></pre>
    </div>
  </div>
</template>
