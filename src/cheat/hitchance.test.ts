import { describe, expect, it } from 'vitest'
import { estimateHitchance } from '@/cheat/hitchance'
import { computeHitboxes, headCenter } from '@/sim/pose'
import { WEAPONS } from '@/sim/weapons'
import { INACCURACY_SCALE } from '@/sim/constants'

const pose = { origin: { x: 500, y: 0, z: 0 }, yaw: 180, pitch: 0, legYaw: 180, duck: 0 }
const eye = { x: 0, y: 0, z: 64 }

describe('hitchance', () => {
  it('is 1 with a perfect cone and 0 when aiming beside the target', () => {
    const hbs = computeHitboxes(pose)
    const head = headCenter(pose)
    expect(estimateHitchance(eye, head, hbs, 0, 0, 0.5, 64, 8192).chance).toBe(1)
    expect(estimateHitchance(eye, { x: head.x, y: head.y + 40, z: head.z }, hbs, 0, 0, 0.5, 64, 8192).chance).toBe(0)
  })

  it('falls as the cone widens and reports the early verdict', () => {
    const hbs = computeHitboxes(pose)
    const head = headCenter(pose)
    const tight = estimateHitchance(eye, head, hbs, WEAPONS.awp.inaccuracy.standScoped! * INACCURACY_SCALE, WEAPONS.awp.spread * INACCURACY_SCALE, 0.5, 256, 8192)
    const wide = estimateHitchance(eye, head, hbs, WEAPONS.awp.inaccuracy.stand * INACCURACY_SCALE, WEAPONS.awp.spread * INACCURACY_SCALE, 0.5, 256, 8192)
    expect(tight.chance).toBeGreaterThan(0.9)
    expect(tight.passed).toBe(true)
    expect(wide.chance).toBeLessThan(0.5)
    expect(wide.passed).toBe(false)
    expect(wide.samples).toBeLessThanOrEqual(256)
  })

  it('is deterministic', () => {
    const hbs = computeHitboxes(pose)
    const head = headCenter(pose)
    const a = estimateHitchance(eye, head, hbs, 0.004, 0.001, 0.99, 256, 8192)
    const b = estimateHitchance(eye, head, hbs, 0.004, 0.001, 0.99, 256, 8192)
    expect(a).toEqual(b)
  })
})
