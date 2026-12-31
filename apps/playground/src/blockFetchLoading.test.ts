import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createBlockFetchLoadingController } from './blockFetchLoading'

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
