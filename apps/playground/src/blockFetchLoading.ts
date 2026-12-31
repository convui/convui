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
    clearTimer(false)
    if (ownedGeneration !== generation) {
      return Promise.resolve(false)
    }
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
