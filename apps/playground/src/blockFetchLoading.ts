import { readonly, ref, type Ref } from 'vue'

/**
 * Host-owned fetch-loading lifecycle for the Playground `loading` scenario.
 * Each run gets a generation id so timers from cancelled runs cannot start a send.
 */

export type BlockFetchLoadingController = {
  /** Invalidate any in-flight wait and clear its timer. */
  cancel: () => void
  /**
   * Start a new owned run. Cancels any previous wait.
   * Returns the generation id for this run.
   */
  begin: () => number
  /**
   * Wait `ms` for `generation`. Resolves `true` only if that generation is still
   * active when the timer fires. Resolves `false` when cancelled or superseded.
   * A stale generation resolves `false` without touching the active timer.
   */
  delay: (ms: number, generation: number) => Promise<boolean>
  /** Active generation (0 before the first begin). */
  readonly generation: number
  /** True while a delay timer is scheduled. */
  readonly pending: boolean
}

export function createBlockFetchLoadingController(): BlockFetchLoadingController {
  let generation = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendingResolve: ((ok: boolean) => void) | null = null

  function clearTimer(resolveAs: boolean | null) {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (pendingResolve) {
      const resolve = pendingResolve
      pendingResolve = null
      if (resolveAs !== null) resolve(resolveAs)
    }
  }

  function cancel() {
    generation += 1
    clearTimer(false)
  }

  function begin(): number {
    clearTimer(false)
    generation += 1
    return generation
  }

  function delay(ms: number, ownedGeneration: number): Promise<boolean> {
    if (ownedGeneration !== generation) {
      return Promise.resolve(false)
    }
    clearTimer(false)
    return new Promise<boolean>((resolve) => {
      pendingResolve = resolve
      timer = setTimeout(() => {
        timer = null
        pendingResolve = null
        resolve(ownedGeneration === generation)
      }, ms)
    })
  }

  return {
    cancel,
    begin,
    delay,
    get generation() {
      return generation
    },
    get pending() {
      return timer !== null
    },
  }
}

export type BlockFetchLoadingState = {
  /** Skeleton visibility; written only by the owning run or an explicit `cancel`. */
  readonly loading: Readonly<Ref<boolean>>
  /**
   * Show the skeleton for `ms`. Resolves `true` when this run completed and cleared
   * its own loading state, `false` when it was cancelled or superseded; in that case
   * the state already belongs to someone else and is left untouched.
   */
  run: (ms: number) => Promise<boolean>
  /** Invalidate the active run and hide the skeleton. */
  cancel: () => void
}

/** Playground loading state bound to generation ownership. */
export function createBlockFetchLoadingState(
  controller: BlockFetchLoadingController = createBlockFetchLoadingController(),
): BlockFetchLoadingState {
  const loading = ref(false)

  async function run(ms: number): Promise<boolean> {
    const owned = controller.begin()
    loading.value = true
    const completed = await controller.delay(ms, owned)
    // Re-check: another run may start between the timer firing and this continuation.
    if (!completed || owned !== controller.generation) return false
    loading.value = false
    return true
  }

  function cancel() {
    controller.cancel()
    loading.value = false
  }

  return { loading: readonly(loading), run, cancel }
}
