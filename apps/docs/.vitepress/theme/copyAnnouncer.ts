import { inject, onBeforeUnmount, provide, ref, type InjectionKey, type Ref } from 'vue'

/**
 * One live region for many `CopyValue` buttons.
 *
 * Token tables render hundreds of copy buttons; giving each its own
 * `role="status"` floods assistive technology with live regions. A table calls
 * `provideCopyAnnouncer()` and renders the returned message once in a
 * `role="status"` element; every `CopyValue` inside it announces through it.
 * Outside such a table, `CopyValue` keeps its own status region.
 */
const COPY_ANNOUNCER: InjectionKey<(message: string) => void> = Symbol('convui-copy-announcer')

export function provideCopyAnnouncer(): Ref<string> {
  const message = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  provide(COPY_ANNOUNCER, (next) => {
    clearTimeout(timer)
    // Clear first so the same text ("Copied") is announced again.
    message.value = ''
    timer = setTimeout(() => {
      message.value = next
    }, 50)
  })
  onBeforeUnmount(() => clearTimeout(timer))
  return message
}

export function useCopyAnnouncer(): ((message: string) => void) | null {
  return inject(COPY_ANNOUNCER, null)
}
