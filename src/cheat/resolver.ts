/**
 * Resolver (CONTEXT.md): estimates an opponent's real angle from what observers can see. Observers receive only
 * the sent angles, so the desync (bodyYawOffset, ±MAX_DESYNC) is unknowable except through the history of shots
 * at that target. This is the classic brute force: a fixed list of candidate offsets, advanced on every miss the
 * cheat attributes to the resolver, held on a hit (docs/research/netcode.md §10.4 "resolver constructs").
 *
 * The state is per target and lives in the Cheat of the shooter (every player resolves on their own).
 */
import { MAX_DESYNC } from '@/sim/constants'
import type { PlayerId, PublicRecord } from '@/sim/types'
import { angleDiff } from '@/core/math'

/** Candidate real-yaw offsets, tried in this order from the start index. */
export const RESOLVER_CANDIDATES: readonly number[] = Object.freeze([MAX_DESYNC, -MAX_DESYNC, 0, MAX_DESYNC / 2, -MAX_DESYNC / 2])

export interface TargetResolve {
  /** Index into RESOLVER_CANDIDATES. */
  idx: number
  misses: number
  hits: number
  /** Consecutive resolver misses since the last hit (what drives the brute force). */
  streak: number
  /** The target's sent yaw of the last two records, to detect jitter (information only). */
  lastYaw: number | null
  jitter: boolean
}

export interface ResolverState {
  targets: Map<PlayerId, TargetResolve>
}

export function createResolverState(): ResolverState {
  return { targets: new Map() }
}

function entry(st: ResolverState, id: PlayerId): TargetResolve {
  let t = st.targets.get(id)
  if (!t) {
    // Alternate the opening side by player id so a fresh match does not resolve everyone the same way.
    t = { idx: id % 2, misses: 0, hits: 0, streak: 0, lastYaw: null, jitter: false }
    st.targets.set(id, t)
  }
  return t
}

/** The offset to add to the sent yaw for this target (0 when the resolver is off). */
export function resolveOffset(st: ResolverState, id: PlayerId, record: PublicRecord, enabled: boolean): number {
  const t = entry(st, id)
  if (t.lastYaw !== null) t.jitter = Math.abs(angleDiff(record.sentAngles.yaw, t.lastYaw)) > 20
  t.lastYaw = record.sentAngles.yaw
  if (!enabled) return 0
  return RESOLVER_CANDIDATES[t.idx % RESOLVER_CANDIDATES.length]!
}

/** A shot at `id` landed: keep the candidate. */
export function onResolverHit(st: ResolverState, id: PlayerId): void {
  const t = entry(st, id)
  t.hits += 1
  t.streak = 0
}

/** A shot at `id` missed for a reason the resolver owns: advance to the next candidate. Returns the new offset. */
export function onResolverMiss(st: ResolverState, id: PlayerId): number {
  const t = entry(st, id)
  t.misses += 1
  t.streak += 1
  t.idx = (t.idx + 1) % RESOLVER_CANDIDATES.length
  return RESOLVER_CANDIDATES[t.idx]!
}

export function describeOffset(offset: number): string {
  if (offset === 0) return 'center'
  return `${offset > 0 ? 'left' : 'right'} ${Math.abs(Math.round(offset))}°`
}
