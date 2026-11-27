/**
 * Aimbot: from what the shooter can see (public records, delayed by latency) to one aim decision per tick.
 *
 * For every known enemy and every lag-compensation record the server would still honour at the tick this command
 * is processed (backtrack), the target's pose is rebuilt from the record's SENT yaw plus the resolver's guess, and
 * candidate points are scored: hitbox centres (safe points) and multipoint offsets along the shooter's right and
 * up axes, kept only when the estimated damage (through walls when autowall is on) meets the minimum, then gated
 * by hitchance. Body-aim rules (force key, lethal) and safe-point rules (prefer / force) narrow the candidates.
 *
 * Nothing here reads another player's real angle: the input is an ObserverSnapshot (CONTEXT.md "Public record").
 */
import type { Config, RageWeaponSettings } from '@/cheat/config'
import { rageSettingsFor } from '@/cheat/config'
import { resolveOffset, type ResolverState } from '@/cheat/resolver'
import { estimateHitchance } from '@/cheat/hitchance'
import { HITCHANCE_SAMPLES, LAG_COMP_TELEPORT_DIST, LAG_COMP_WINDOW_TICKS } from '@/sim/constants'
import { computeHitboxes } from '@/sim/pose'
import { estimateDamage } from '@/sim/shooting'
import { currentInaccuracy, spreadRadiansFor } from '@/sim/weapons'
import type { Angles, Hitbox, Hitgroup, ObservedPlayer, ObserverSnapshot, PlayerId, PlayerPose, PlayerState, PublicRecord, Vec3, WeaponDef } from '@/sim/types'
import type { World } from '@/sim/world'
import { anglesToVectors, distance2D, normalizeYaw, sub, vectorToAngles } from '@/core/math'

export interface AimInput {
  config: Config
  weapon: WeaponDef
  /** The shooter's state used for inaccuracy (the local's predicted state, a bot's server state). */
  shooter: PlayerState
  eye: Vec3
  view: ObserverSnapshot
  world: World
  /** Server tick at which this command is processed (tick + latency): record validity is judged against it. */
  processTick: number
  resolver: ResolverState
  forceBodyAim: boolean
  forceSafePoint: boolean
  minDamageOverride: number | null
  /** Maximum hitchance samples (tests lower it). */
  samples?: number
}

export interface AimDecision {
  targetId: PlayerId
  targetName: string
  angles: Angles
  point: Vec3
  /** The record the shot asks to be rewound to (cmd.viewTick). */
  viewTick: number
  /** Ticks of backtrack relative to the newest record of the target. */
  backtrackTicks: number
  hitgroup: Hitgroup
  damage: number
  hitchance: number
  safe: boolean
  /** The guessed hitboxes the shot was planned against (for miss attribution). */
  hitboxes: Hitbox[]
  guessOffset: number
  /** The plan exists but no point passed hitchance: fire = false lets the caller autoscope / quick stop first. */
  fire: boolean
  /** Horizontal distance to the target. */
  distance: number
}

interface Candidate {
  point: Vec3
  hitgroup: Hitgroup
  damage: number
  safe: boolean
}

/** Multipoint offsets: fractions of the capsule radius along the shooter-relative right/up axes. */
const HEAD_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, 1],
]
const BODY_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [-1, 0],
  [1, 0],
]

const HITGROUP_PRIORITY: Readonly<Record<Hitgroup, number>> = { head: 0, chest: 1, stomach: 2, arm: 3, leg: 4 }
/** Records per target that get the full multipoint + hitchance pass (the rest are pre-scored and dropped). */
const RECORDS_PER_TARGET = 2
/** Candidate points per record that get a hitchance estimate before giving up on it. */
const HITCHANCE_TRIES = 4

function poseOf(rec: PublicRecord, guess: number): PlayerPose {
  return { origin: rec.origin, yaw: normalizeYaw(rec.sentAngles.yaw + guess), pitch: rec.sentAngles.pitch, legYaw: rec.legYaw, duck: rec.duck }
}

/** Records of `op` the server would still rewind to when processing a command at `processTick`, newest first. */
export function validRecords(op: ObservedPlayer, processTick: number, backtrack: boolean): PublicRecord[] {
  const out: PublicRecord[] = []
  const recs = op.records
  const latest = op.latest
  if (!latest) return out
  if (!backtrack) {
    if (processTick - latest.serverTick <= LAG_COMP_WINDOW_TICKS) out.push(latest)
    return out
  }
  for (let i = recs.length - 1; i >= 0; i--) {
    const r = recs[i]!
    if (!r.alive) continue
    if (processTick - r.serverTick > LAG_COMP_WINDOW_TICKS) break
    // Teleport break: the record is useless when the player jumped more than LAG_COMP_TELEPORT_DIST since it.
    const newer = i + 1 < recs.length ? recs[i + 1]!.origin : latest.origin
    if (distance2D(r.origin, newer) > LAG_COMP_TELEPORT_DIST) break
    out.push(r)
  }
  if (out.length === 0 && processTick - latest.serverTick <= LAG_COMP_WINDOW_TICKS) out.push(latest)
  return out
}

/** The damage a candidate must deal: the slider, or `health + N` above 100; a lethal shot is always enough. */
export function requiredDamage(minDamage: number, health: number): number {
  const req = minDamage > 100 ? health + (minDamage - 100) : minDamage
  return Math.min(req, Math.max(1, health))
}

function candidatePoints(hb: Hitbox, right: Vec3, up: Vec3, scale: number, offsets: ReadonlyArray<readonly [number, number]>): Candidate[] {
  const c = hb.capsule
  const cx = (c.a.x + c.b.x) / 2
  const cy = (c.a.y + c.b.y) / 2
  const cz = (c.a.z + c.b.z) / 2
  const r = c.r * scale
  const out: Candidate[] = []
  for (const [dr, du] of offsets) {
    if ((dr !== 0 || du !== 0) && r <= 0) continue
    out.push({
      point: { x: cx + right.x * r * dr + up.x * r * du, y: cy + right.y * r * dr + up.y * r * du, z: cz + right.z * r * dr + up.z * r * du },
      hitgroup: hb.group,
      damage: 0,
      safe: dr === 0 && du === 0,
    })
  }
  return out
}

/** Plan this tick's shot, or null when no enemy offers a point worth shooting at. */
export function planAim(inp: AimInput): AimDecision | null {
  const cfg = inp.config
  const rage = cfg.rage
  const def = inp.weapon
  if (!rage.enabled || def.id === 'knife') return null
  const settings: RageWeaponSettings = rageSettingsFor(cfg, def.id)
  const samples = inp.samples ?? HITCHANCE_SAMPLES
  const threshold = Math.max(0, Math.min(1, settings.hitchance / 100))
  const minDamage = inp.minDamageOverride ?? settings.minDamage
  const inaccuracy = currentInaccuracy(inp.shooter, def)
  const spread = spreadRadiansFor(inp.shooter, def)
  const shooterTeam = inp.view.players.find((p) => p.id === inp.shooter.id)?.team ?? inp.shooter.team

  let best: AimDecision | null = null
  let bestBlocked: AimDecision | null = null

  for (const op of inp.view.players) {
    if (op.id === inp.shooter.id || op.team === shooterTeam || !op.alive || !op.latest) continue
    const records = validRecords(op, inp.processTick, rage.backtrack)
    if (records.length === 0) continue
    const armor = { armor: op.armor, helmet: op.armor > 0 }
    const required = requiredDamage(minDamage, op.health)
    const latestTick = op.latest.serverTick
    // One resolver guess per target per tick (it also tracks the target's jitter from the newest record).
    const guess = resolveOffset(inp.resolver, op.id, op.latest, rage.resolver)

    // Stage 1: a cheap score per record (head and chest centres only), to pick the records worth the full pass.
    const scored: Array<{ rec: PublicRecord; hitboxes: Hitbox[]; quick: number }> = []
    for (const rec of records) {
      const hitboxes = computeHitboxes(poseOf(rec, guess))
      let quick = 0
      for (const hb of hitboxes) {
        if (hb.id !== 'head' && hb.id !== 'chest') continue
        if (!settings.hitgroups.includes(hb.group)) continue
        if (inp.forceBodyAim && hb.group === 'head') continue
        const c = hb.capsule
        const centre = { x: (c.a.x + c.b.x) / 2, y: (c.a.y + c.b.y) / 2, z: (c.a.z + c.b.z) / 2 }
        const est = estimateDamage(inp.eye, centre, hitboxes, inp.world, def, armor)
        if (est.hitgroup === null || est.damage <= 0) continue
        if (est.surfaces > 0 && !rage.autowall) continue
        if (est.damage > quick) quick = est.damage
      }
      if (quick >= required) scored.push({ rec, hitboxes, quick })
    }
    if (scored.length === 0) continue
    scored.sort((a, b) => (b.quick !== a.quick ? b.quick - a.quick : b.rec.serverTick - a.rec.serverTick))
    const top = scored.slice(0, RECORDS_PER_TARGET)

    // Stage 2: multipoint candidates, damage filter and hitchance on the chosen records.
    for (const { rec, hitboxes } of top) {
      const toTarget = vectorToAngles(sub(rec.origin, inp.eye))
      const { right, up } = anglesToVectors({ pitch: 0, yaw: toTarget.yaw })
      const distance = distance2D(rec.origin, inp.eye)

      const cands: Candidate[] = []
      for (const hb of hitboxes) {
        if (!settings.hitgroups.includes(hb.group)) continue
        if (inp.forceBodyAim && hb.group === 'head') continue
        const isHead = hb.group === 'head'
        const scale = (isHead ? settings.multipointHead : settings.multipointBody) / 100
        const offsets = inp.forceSafePoint || rage.safePoint === 'force' ? [[0, 0] as const] : isHead ? HEAD_POINTS : BODY_POINTS
        for (const c of candidatePoints(hb, right, up, scale, offsets)) {
          const est = estimateDamage(inp.eye, c.point, hitboxes, inp.world, def, armor)
          if (est.hitgroup === null || est.damage <= 0) continue
          if (est.surfaces > 0 && !rage.autowall) continue
          if (est.damage < required) continue
          c.damage = est.damage
          cands.push(c)
        }
      }
      if (cands.length === 0) continue

      // Lethal body aim: when a body shot already kills, do not gamble on the resolver.
      const bodyLethal = rage.bodyAimIfLethal && cands.some((c) => c.hitgroup !== 'head' && c.damage >= op.health)
      const pool = bodyLethal ? cands.filter((c) => c.hitgroup !== 'head') : cands
      pool.sort((a, b) => {
        if (b.damage !== a.damage) return b.damage - a.damage
        if (rage.safePoint !== 'off' && a.safe !== b.safe) return a.safe ? -1 : 1
        return HITGROUP_PRIORITY[a.hitgroup] - HITGROUP_PRIORITY[b.hitgroup]
      })
      // 'prefer' safe point: try the safe points first, then the rest.
      const ordered = rage.safePoint === 'prefer' ? [...pool.filter((c) => c.safe), ...pool.filter((c) => !c.safe)] : pool

      let chosen: Candidate | null = null
      let chance = 0
      let top2: Candidate | null = ordered[0] ?? null
      let tried = 0
      for (const c of ordered) {
        if (tried >= HITCHANCE_TRIES) break
        tried++
        const hc = estimateHitchance(inp.eye, c.point, hitboxes, inaccuracy, spread, threshold, samples, def.range)
        if (hc.chance > chance) {
          chance = hc.chance
          top2 = c
        }
        if (hc.passed) {
          chosen = c
          chance = hc.chance
          break
        }
      }
      const pick = chosen ?? top2
      if (!pick) continue
      const decision: AimDecision = {
        targetId: op.id,
        targetName: op.name,
        angles: vectorToAngles(sub(pick.point, inp.eye)),
        point: pick.point,
        viewTick: rec.serverTick,
        backtrackTicks: latestTick - rec.serverTick,
        hitgroup: pick.hitgroup,
        damage: pick.damage,
        hitchance: chance,
        safe: pick.safe,
        hitboxes,
        guessOffset: guess,
        fire: chosen !== null,
        distance,
      }
      if (decision.fire) {
        if (!best || decision.damage > best.damage || (decision.damage === best.damage && decision.distance < best.distance)) best = decision
        break // the best record of this target is enough; older ones only matter when the newest fails
      } else if (!bestBlocked || decision.hitchance > bestBlocked.hitchance) {
        bestBlocked = decision
      }
    }
  }
  return best ?? bestBlocked
}
