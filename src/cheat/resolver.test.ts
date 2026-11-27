import { describe, expect, it } from 'vitest'
import { RESOLVER_CANDIDATES, createResolverState, describeOffset, onResolverHit, onResolverMiss, resolveOffset } from '@/cheat/resolver'
import { MAX_DESYNC } from '@/sim/constants'
import type { PublicRecord } from '@/sim/types'

const rec = (yaw: number): PublicRecord => ({
  serverTick: 1, simTick: 1, origin: { x: 0, y: 0, z: 0 }, sentAngles: { pitch: 0, yaw }, legYaw: yaw, duck: 0,
  velocity: { x: 0, y: 0, z: 0 }, alive: true, health: 100, armor: 100, weapon: 'awp', scoped: 0, shot: false,
})

describe('resolver', () => {
  it('returns 0 when disabled and a candidate when enabled, opening side alternating by player id', () => {
    const st = createResolverState()
    expect(resolveOffset(st, 1, rec(0), false)).toBe(0)
    expect(resolveOffset(st, 2, rec(0), true)).toBe(RESOLVER_CANDIDATES[0])
    expect(resolveOffset(st, 3, rec(0), true)).toBe(RESOLVER_CANDIDATES[1])
    expect(Math.abs(RESOLVER_CANDIDATES[0]!)).toBe(MAX_DESYNC)
  })

  it('advances through the candidates on resolver misses and holds on hits', () => {
    const st = createResolverState()
    const first = resolveOffset(st, 2, rec(0), true)
    const next = onResolverMiss(st, 2)
    expect(next).not.toBe(first)
    expect(resolveOffset(st, 2, rec(0), true)).toBe(next)
    onResolverHit(st, 2)
    expect(resolveOffset(st, 2, rec(0), true)).toBe(next)
    for (let i = 0; i < RESOLVER_CANDIDATES.length; i++) onResolverMiss(st, 2)
    expect(resolveOffset(st, 2, rec(0), true)).toBe(next)
    expect(st.targets.get(2)!.misses).toBe(RESOLVER_CANDIDATES.length + 1)
  })

  it('flags jitter when consecutive sent yaws differ a lot', () => {
    const st = createResolverState()
    resolveOffset(st, 4, rec(0), true)
    resolveOffset(st, 4, rec(5), true)
    expect(st.targets.get(4)!.jitter).toBe(false)
    resolveOffset(st, 4, rec(60), true)
    expect(st.targets.get(4)!.jitter).toBe(true)
  })

  it('describes offsets', () => {
    expect(describeOffset(0)).toBe('center')
    expect(describeOffset(58)).toBe('left 58°')
    expect(describeOffset(-29)).toBe('right 29°')
  })
})
