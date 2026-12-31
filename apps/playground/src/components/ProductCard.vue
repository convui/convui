<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import { parseProductPayload } from '../productPayload'

const props = defineProps<{
  block: CustomBlock
}>()

/** Validated payload; null renders the invalid state (e.g. a JSON-inspector edit). */
const product = computed(() => parseProductPayload(props.block.data.payload))
</script>

<template>
  <article
    class="product-card"
    :data-block-id="block.id"
    data-block-type="custom"
    data-custom-name="product-card"
    :data-invalid="product ? undefined : 'true'"
  >
    <template v-if="product">
      <header class="product-card__header">
        <h3 class="product-card__title">{{ product.title }}</h3>
        <p v-if="product.price" class="product-card__price">{{ product.price }}</p>
      </header>
      <p v-if="product.description" class="product-card__description">
        {{ product.description }}
      </p>
      <p v-if="product.sku" class="product-card__sku">sku {{ product.sku }}</p>
    </template>
    <p v-else class="product-card__description">
      Invalid product: expected a string <code>title</code> and optional string <code>price</code>,
      <code>description</code> and <code>sku</code>.
    </p>
  </article>
</template>

<style scoped>
.product-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.875rem 1rem;
  border: 1px solid var(--convui-border, #c8ced6);
  border-radius: var(--convui-radius-md, 0.5rem);
  background: var(--convui-surface, #fff);
  box-shadow: var(--convui-shadow-sm, 0 1px 2px rgb(32 42 54 / 0.06));
}

.product-card__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.product-card__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
  color: var(--convui-foreground, #202a36);
}

.product-card__price {
  margin: 0;
  font-family: var(--convui-font-mono, ui-monospace, monospace);
  font-size: 0.9375rem;
  font-weight: 600;
  color: var(--convui-primary, #3c526d);
}

.product-card__description {
  margin: 0;
  color: var(--convui-muted, #52606d);
  font-size: 0.875rem;
  line-height: 1.45;
}

.product-card__sku {
  margin: 0;
  font-family: var(--convui-font-mono, ui-monospace, monospace);
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: lowercase;
  color: var(--convui-muted, #52606d);
}
</style>
