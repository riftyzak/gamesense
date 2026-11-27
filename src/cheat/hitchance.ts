/**
 * Hitchance (CONTEXT.md): the estimated probability that a shot at `aimPoint` lands on the target's guessed
 * hitboxes, from sampling the spread cone the way the real client does (docs/research/netcode.md §10.1: the
 * 256-seed space). The server's seed is independent, so this is an estimate, never a promise.
 *
 * Samples stop early once the verdict is certain either way (enough hits to pass, or too many misses to pass).
 */
import { anglesToVectors, closestPointOnSegment, distanceSq, rayCapsule, sub, vectorToAngles } from '@/core/math'
import { nearestHitbox } from '@/sim/shooting'
import { spreadDirection } from '@/sim/weapons'
import type { Hitbox, Vec3 } from '@/sim/types'

export interface HitchanceResult {
  /** Fraction 0..1 of sampled rays that hit any hitbox (over the samples actually taken). */
  chance: number
  samples: number
  passed: boolean
}

/**
 * @param threshold required fraction (0..1); sampling stops as soon as it is reached or can no longer be reached.
 * @param samples   maximum rays to test; seeds 0..samples-1.
 */
export function estimateHitchance(
  origin: Vec3,
  aimPoint: Vec3,
  hitboxes: readonly Hitbox[],
  inaccuracy: number,
  spread: number,
  threshold: number,
  samples: number,
  maxDist: number,
): HitchanceResult {
  if (inaccuracy <= 0 && spread <= 0) {
    const dir = anglesToVectors(vectorToAngles(sub(aimPoint, origin))).forward
    const hit = nearestHitbox(origin, dir, maxDist, hitboxes) !== null
    return { chance: hit ? 1 : 0, samples: 1, passed: hit ? threshold <= 1 : threshold <= 0 }
  }
  const { forward, right, up } = anglesToVectors(vectorToAngles(sub(aimPoint, origin)))
  const need = Math.ceil(threshold * samples - 1e-9)
  const allowedMisses = samples - need
  // Any hitbox counts, so test the one the aim point sits in first and stop at the first hit.
  let first = 0
  let bestD = Infinity
  for (let i = 0; i < hitboxes.length; i++) {
    const c = hitboxes[i]!.capsule
    const d = distanceSq(closestPointOnSegment(aimPoint, c.a, c.b), aimPoint)
    if (d < bestD) {
      bestD = d
      first = i
    }
  }
  let hits = 0
  let misses = 0
  let n = 0
  for (let seed = 0; seed < samples; seed++) {
    const dir = spreadDirection(forward, right, up, inaccuracy, spread, seed)
    n++
    if (hitsAny(origin, dir, maxDist, hitboxes, first)) hits++
    else misses++
    if (hits >= need) return { chance: hits / n, samples: n, passed: true }
    if (misses > allowedMisses) return { chance: hits / n, samples: n, passed: false }
  }
  return { chance: hits / n, samples: n, passed: hits >= need }
}

/** Does the ray touch any capsule? `first` is tried before the rest. */
export function hitsAny(origin: Vec3, dir: Vec3, maxDist: number, hitboxes: readonly Hitbox[], first: number): boolean {
  const f = hitboxes[first]
  if (f && rayCapsule(origin, dir, maxDist, f.capsule) !== null) return true
  for (let i = 0; i < hitboxes.length; i++) {
    if (i === first) continue
    if (rayCapsule(origin, dir, maxDist, hitboxes[i]!.capsule) !== null) return true
  }
  return false
}
