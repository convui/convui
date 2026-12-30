<script setup lang="ts">
import {
  Button,
  Composer,
  EmptyState,
  Icon,
  IconButton,
  Menu,
  Selection,
  Skeleton,
  StatusBadge,
  TextField,
  Tooltip,
  themeClassNames,
} from '@convui/ui'
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{
  theme: 'default' | 'dark'
}>()

const fieldValue = ref('')
const checkboxValue = ref(false)
const radioValue = ref(false)
const catalog = ref<HTMLElement | null>(null)
const tokenNames = [
  'primary',
  'accent',
  'background',
  'surface',
  'foreground',
  'muted',
  'border',
  'success',
  'warning',
  'danger',
  'focus',
] as const
const tokenValues = ref<Record<string, string>>({})

function readTokens() {
  if (!catalog.value) return
  const styles = getComputedStyle(catalog.value)
  tokenValues.value = Object.fromEntries(
    tokenNames.map((name) => [name, styles.getPropertyValue(`--convui-${name}`).trim()]),
  )
}

onMounted(readTokens)
watch(() => props.theme, readTokens, { flush: 'post' })
</script>

<template>
  <main ref="catalog" class="catalog" :class="themeClassNames(theme)" :data-theme="theme">
    <header class="catalog__header">
      <div>
        <p class="catalog__eyebrow">Convui / catalog</p>
        <h2>Components & primitives</h2>
      </div>
      <StatusBadge status="success">Light and dark</StatusBadge>
    </header>

    <div class="catalog__grid">
      <section class="catalog__section catalog__section--wide">
        <h3>Foundations / Semantic color tokens</h3>
        <div class="catalog__tokens">
          <div v-for="name in tokenNames" :key="name" class="catalog__token">
            <span class="catalog__swatch" :style="{ backgroundColor: `var(--convui-${name})` }" />
            <span
              ><strong>{{ name }}</strong
              ><small>{{ tokenValues[name] }}</small></span
            >
          </div>
        </div>
      </section>

      <section class="catalog__section">
        <h3>Primitives / Button</h3>
        <div class="catalog__states">
          <div>
            <span>Primary</span>
            <Button>Continue</Button>
          </div>
          <div>
            <span>Secondary</span>
            <Button variant="secondary">Continue</Button>
          </div>
          <div>
            <span>Ghost</span>
            <Button variant="ghost">Continue</Button>
          </div>
          <div>
            <span>Danger</span>
            <Button variant="danger">Delete</Button>
          </div>
          <div>
            <span>Disabled</span>
            <Button disabled>Continue</Button>
          </div>
          <div>
            <span>Focus</span>
            <Button state="focus">Continue</Button>
          </div>
          <div>
            <span>Loading</span>
            <Button state="loading">Continue</Button>
          </div>
          <div>
            <span>Small</span>
            <Button size="sm">Continue</Button>
          </div>
        </div>
      </section>

      <section class="catalog__section">
        <h3>Primitives / IconButton</h3>
        <div class="catalog__icon-variants">
          <div v-for="variant in ['ghost', 'outline', 'solid'] as const" :key="variant">
            <span>{{ variant }}</span>
            <div class="catalog__icon-row">
              <IconButton :variant="variant" size="sm" label="Copy">
                <Icon name="copy" size="sm" />
              </IconButton>
              <IconButton :variant="variant" size="md" label="Retry">
                <Icon name="retry" size="md" />
              </IconButton>
              <IconButton :variant="variant" size="lg" label="Close" disabled>
                <Icon name="close" size="lg" />
              </IconButton>
            </div>
          </div>
        </div>
      </section>

      <section class="catalog__section catalog__section--wide">
        <h3>Foundations / Icons</h3>
        <div class="catalog__icons">
          <div
            v-for="name in [
              'send',
              'stop',
              'retry',
              'check',
              'close',
              'alert',
              'user',
              'conversation',
              'code',
              'report',
              'chevron-right',
              'copy',
              'tool',
              'system',
              'minus',
              'info',
            ] as const"
            :key="name"
            class="catalog__icon-item"
          >
            <Icon :name="name" size="lg" />
            <span>{{ name }}</span>
          </div>
        </div>
      </section>

      <section class="catalog__section">
        <h3>Primitives / TextField</h3>
        <TextField
          v-model="fieldValue"
          label="Email address"
          placeholder="name@example.com"
          description="We will only use this for account updates."
        />
        <TextField
          label="Team name"
          model-value=""
          placeholder="Northstar"
          error="Enter a team name."
        />
        <TextField label="Disabled field" state="disabled" model-value="Unavailable" disabled />
      </section>

      <section class="catalog__section">
        <h3>Primitives / Selection</h3>
        <div class="catalog__selection-grid">
          <Selection v-model="checkboxValue" type="checkbox" label="Checkbox unchecked" />
          <Selection :model-value="true" type="checkbox" label="Checkbox checked" />
          <Selection
            v-model="radioValue"
            type="radio"
            name="catalog-radio"
            label="Radio unselected"
          />
          <Selection
            :model-value="true"
            type="radio"
            name="catalog-radio-selected"
            label="Radio selected"
          />
        </div>
      </section>

      <section class="catalog__section">
        <h3>Primitives / Status</h3>
        <div class="catalog__badges">
          <StatusBadge>Neutral</StatusBadge>
          <StatusBadge status="info">Info</StatusBadge>
          <StatusBadge status="success">Complete</StatusBadge>
          <StatusBadge status="warning">Needs review</StatusBadge>
          <StatusBadge status="danger">Failed</StatusBadge>
        </div>
      </section>

      <section class="catalog__section">
        <h3>Primitives / Menu, Tooltip, Skeleton</h3>
        <Menu
          :items="[
            { label: 'Open', value: 'open' },
            { label: 'Rename', value: 'rename' },
            { label: 'Delete', value: 'delete', disabled: true },
          ]"
        />
        <Tooltip text="Additional context" />
        <Skeleton :lines="3" />
      </section>

      <section class="catalog__section">
        <h3>Conversation / Components</h3>
        <div class="catalog__message preview-user">User · How is the project doing?</div>
        <div class="catalog__message preview-assistant">
          Assistant · Your project is progressing as planned.
        </div>
        <Composer placeholder="Ask anything…" send-label="Send" />
        <EmptyState title="No messages yet" description="Start a new conversation." />
      </section>
    </div>
  </main>
</template>

<style scoped>
.catalog {
  height: 100%;
  min-height: 0;
  overflow: auto;
  box-sizing: border-box;
  padding: 2rem;
  background: var(--convui-background);
  color: var(--convui-foreground);
}

.catalog__header {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.catalog__header h2,
.catalog__eyebrow {
  margin: 0;
}

.catalog__header h2 {
  margin-top: 0.25rem;
  font-size: 2rem;
}

.catalog__eyebrow {
  color: var(--convui-muted);
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.catalog__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.catalog__section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid var(--convui-border);
  border-radius: var(--convui-radius-lg);
  background: var(--convui-surface);
  padding: 1.25rem;
}

.catalog__section h3 {
  margin: 0;
  font-size: 1rem;
}

.catalog__section--wide {
  grid-column: 1 / -1;
}

.catalog__tokens {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.75rem;
}

.catalog__token {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-width: 0;
  color: var(--convui-foreground);
  font-size: 0.75rem;
}

.catalog__token > span:last-child {
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
}

.catalog__token small {
  color: var(--convui-muted);
  font-family: ui-monospace, 'Cascadia Code', Menlo, monospace;
}

.catalog__swatch {
  height: 3.25rem;
  border: 1px solid var(--convui-border);
  border-radius: var(--convui-radius-md);
  box-shadow: inset 0 0 0 1px rgb(32 42 54 / 0.12);
}

.catalog__states {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.catalog__states div {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.375rem;
}

.catalog__states span {
  color: var(--convui-muted);
  font-size: 0.75rem;
}

.catalog__icon-variants,
.catalog__selection-grid {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.catalog__icon-variants > div {
  display: grid;
  grid-template-columns: 4.5rem 1fr;
  align-items: center;
  gap: 0.75rem;
  color: var(--convui-muted);
  font-size: 0.75rem;
  text-transform: capitalize;
}

.catalog__icon-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.catalog__icons {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 0.75rem;
}

.catalog__icon-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  min-height: 5.25rem;
  border: 1px solid var(--convui-border);
  border-radius: var(--convui-radius-md);
  background: var(--convui-background);
  color: var(--convui-foreground);
  font-size: 0.75rem;
}

.catalog__selection-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.catalog__message {
  max-width: 28rem;
  border: 1px solid var(--convui-border);
  border-radius: var(--convui-radius-lg);
  background: var(--convui-surface);
  padding: 0.75rem 1rem;
  color: var(--convui-foreground);
  font-size: 0.875rem;
}

.catalog__message.preview-user {
  align-self: flex-end;
  border-color: transparent;
  background: var(--convui-primary);
  color: var(--convui-primary-foreground);
}

.catalog__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.catalog__list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--convui-muted);
}

@media (max-width: 760px) {
  .catalog {
    padding: 1rem;
  }

  .catalog__grid,
  .catalog__states,
  .catalog__list {
    grid-template-columns: 1fr;
  }

  .catalog__section--wide {
    grid-column: auto;
  }

  .catalog__tokens {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .catalog__icons {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }

  .catalog__header {
    align-items: flex-start;
  }
}
</style>
