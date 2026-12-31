import type { InjectionKey } from 'vue'

import type { GenerativeHostState } from './generative/hostState'

/**
 * `Message` provides its `block-states` map so protocol blocks rendered through the
 * `@convui/vue` BlockRenderer (which forwards `hostState` only to custom blocks) can
 * read their own host state by block id. Internal: not part of the public API.
 */
export const blockStatesKey: InjectionKey<
  () => Readonly<Record<string, GenerativeHostState>> | undefined
> = Symbol('convui-block-states')

/** Own-property lookup, so a block id such as `__proto__` never reads the prototype. */
export function lookupBlockState(
  states: Readonly<Record<string, GenerativeHostState>> | undefined,
  blockId: string,
): GenerativeHostState | undefined {
  return states && Object.hasOwn(states, blockId) ? states[blockId] : undefined
}
