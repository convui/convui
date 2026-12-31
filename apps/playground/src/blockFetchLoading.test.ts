import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createBlockFetchLoadingController,
  createBlockFetchLoadingState,
} from './blockFetchLoading'

describe('createBlockFetchLoadingController', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('resolves true when the owned generation completes', async () => {
    const controller = createBlockFetchLoadingController()
    const gen = controller.begin()
    const wait = controller.delay(1000, gen)
    await vi.advanceTimersByTimeAsync(1000)
    await expect(wait).resolves.toBe(true)
  })

  it('prevents a cancelled timer from succeeding', async () => {
    const controller = createBlockFetchLoadingController()
    const gen = controller.begin()
    const wait = controller.delay(1000, gen)
    controller.cancel()
    await vi.advanceTimersByTimeAsync(1000)
    await expect(wait).resolves.toBe(false)
  })

  it('gives consecutive runs individual ownership', async () => {
    const controller = createBlockFetchLoadingController()
    const first = controller.begin()
    const firstWait = controller.delay(900, first)

    const second = controller.begin()
    expect(second).not.toBe(first)
    const secondWait = controller.delay(500, second)

    await vi.advanceTimersByTimeAsync(500)
    await expect(firstWait).resolves.toBe(false)
    await expect(secondWait).resolves.toBe(true)

    await vi.advanceTimersByTimeAsync(900)
  })

  it('ignores delay calls for a stale generation', async () => {
    const controller = createBlockFetchLoadingController()
    const stale = controller.begin()
    controller.begin()
    const wait = controller.delay(200, stale)
    await expect(wait).resolves.toBe(false)
    await vi.advanceTimersByTimeAsync(200)
  })

  it('a stale delay call leaves the active timer running', async () => {
    const controller = createBlockFetchLoadingController()
    const stale = controller.begin()
    const active = controller.begin()
    const activeWait = controller.delay(500, active)

    await expect(controller.delay(200, stale)).resolves.toBe(false)
    expect(controller.pending).toBe(true)

    await vi.advanceTimersByTimeAsync(500)
    await expect(activeWait).resolves.toBe(true)
  })

  it('cancel during delay does not leave a pending timer', async () => {
    const controller = createBlockFetchLoadingController()
    const gen = controller.begin()
    const wait = controller.delay(1500, gen)
    expect(controller.pending).toBe(true)
    controller.cancel()
    expect(controller.pending).toBe(false)
    await expect(wait).resolves.toBe(false)
  })
})

describe('createBlockFetchLoadingState', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows loading for the run and clears it on completion', async () => {
    const state = createBlockFetchLoadingState()
    const run = state.run(500)
    expect(state.loading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(499)
    expect(state.loading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    await expect(run).resolves.toBe(true)
    expect(state.loading.value).toBe(false)
  })

  it('cancel clears loading immediately and the run never completes', async () => {
    const state = createBlockFetchLoadingState()
    const run = state.run(500)
    state.cancel()
    expect(state.loading.value).toBe(false)
    await vi.advanceTimersByTimeAsync(500)
    await expect(run).resolves.toBe(false)
    expect(state.loading.value).toBe(false)
  })

  it('a superseded run does not clear the loading state of the next run', async () => {
    const state = createBlockFetchLoadingState()
    const first = state.run(900)
    const second = state.run(500)
    await expect(first).resolves.toBe(false)
    expect(state.loading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    await expect(second).resolves.toBe(true)
    expect(state.loading.value).toBe(false)
  })

  it('cancel followed by a new run in the same tick keeps the new run loading', async () => {
    const state = createBlockFetchLoadingState()
    const first = state.run(900)
    state.cancel()
    const second = state.run(500)
    await expect(first).resolves.toBe(false)
    expect(state.loading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    await expect(second).resolves.toBe(true)
  })

  it('a run started as the previous timer fires takes ownership', async () => {
    const state = createBlockFetchLoadingState()
    const first = state.run(500)
    // Fires the timer synchronously; the first run's continuation is still queued.
    vi.advanceTimersByTime(500)
    const second = state.run(500)
    await expect(first).resolves.toBe(false)
    expect(state.loading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    await expect(second).resolves.toBe(true)
    expect(state.loading.value).toBe(false)
  })

  it('a stale delay on the shared controller does not disturb the active run', async () => {
    const controller = createBlockFetchLoadingController()
    const state = createBlockFetchLoadingState(controller)
    const stale = controller.begin()
    const run = state.run(500)
    await expect(controller.delay(100, stale)).resolves.toBe(false)
    expect(state.loading.value).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    await expect(run).resolves.toBe(true)
  })
})
