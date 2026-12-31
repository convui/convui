<script setup lang="ts">
/**
 * Interactive props playground for a component page: native controls edit the
 * public props of the real component, rendered live in Light and Dark, and the
 * matching Vue snippet can be copied.
 */
import { computed, ref, useId, type VNodeChild } from 'vue'

import ThemeCompare from './ThemeCompare.vue'
import {
  componentProps,
  snippet,
  type PlaygroundControl,
  type PlaygroundValues,
} from './playground'

const props = withDefaults(
  defineProps<{
    /** Component name used in the generated snippet. */
    component: string
    controls: readonly PlaygroundControl[]
    /** Static attributes prepended to the snippet, e.g. `label="Copy"`. */
    extraAttrs?: string
    direction?: 'row' | 'column'
  }>(),
  {
    extraAttrs: '',
    direction: 'row',
  },
)

const values = defineModel<PlaygroundValues>({ required: true })

defineSlots<{
  default?: (props: { props: PlaygroundValues; text: string }) => VNodeChild
}>()

const baseId = useId()
const bound = computed(() => componentProps(props.controls, values.value))
const slotText = computed(() => {
  const control = props.controls.find((item) => item.type === 'text' && item.slot)
  return control ? String(values.value[control.prop] ?? '') : ''
})
const code = computed(() =>
  snippet(props.component, props.controls, values.value, props.extraAttrs),
)

function update(prop: string, value: string | number | boolean) {
  values.value = { ...values.value, [prop]: value }
}

function reset() {
  values.value = Object.fromEntries(
    props.controls.map((control) => [control.prop, control.default]),
  )
}

const copied = ref(false)
async function copy() {
  try {
    await navigator.clipboard.writeText(code.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <div class="convui-props-playground">
    <fieldset class="convui-props-playground__controls">
      <legend>Props playground</legend>
      <div v-for="control in controls" :key="control.prop" class="convui-props-playground__control">
        <label :for="`${baseId}-${control.prop}`">
          {{ control.label ?? (control.type === 'text' && control.slot ? 'slot' : control.prop) }}
        </label>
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
          v-else-if="control.type === 'boolean'"
          :id="`${baseId}-${control.prop}`"
          type="checkbox"
          :checked="Boolean(values[control.prop])"
          @change="update(control.prop, ($event.target as HTMLInputElement).checked)"
        />
        <input
          v-else-if="control.type === 'number'"
          :id="`${baseId}-${control.prop}`"
          type="number"
          :min="control.min"
          :max="control.max"
          :value="values[control.prop]"
          @input="update(control.prop, Number(($event.target as HTMLInputElement).value))"
        />
        <input
          v-else
          :id="`${baseId}-${control.prop}`"
          type="text"
          :value="values[control.prop]"
          @input="update(control.prop, ($event.target as HTMLInputElement).value)"
        />
      </div>
      <button type="button" class="convui-props-playground__reset" @click="reset">Reset</button>
    </fieldset>

    <ThemeCompare :direction="direction">
      <slot :props="bound" :text="slotText" />
    </ThemeCompare>

    <div class="convui-props-playground__code">
      <pre><code>{{ code }}</code></pre>
      <button type="button" class="convui-props-playground__copy" @click="copy">
        {{ copied ? 'Copied' : 'Copy' }}
      </button>
    </div>
  </div>
</template>
