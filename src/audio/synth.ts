/**
 * Synthesized sound (no samples, no licences): weapon shots, hitsounds in the folk styles of the scene
 * (docs/research/scene.md §7: "metallic", "ding", "cod", "bubble", "rust"), kill sounds, headshot, footsteps,
 * menu clicks and round tones. Everything is WebAudio built from oscillators and filtered noise.
 *
 * Browsers only start audio after a user gesture: call unlock() from a click or key handler.
 */
import type { Hitsound, Killsound } from '@/cheat/config'
import type { WeaponId } from '@/sim/types'

const MAX_HEAR_DISTANCE = 2600

export class Synth {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noise: AudioBuffer | null = null
  private lastClick = 0
  volume = 0.6

  /** Create / resume the context. Safe to call often; only does work inside a user gesture the first time. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Ctor) return
        this.ctx = new Ctor()
        this.master = this.ctx.createGain()
        this.master.gain.value = this.volume
        this.master.connect(this.ctx.destination)
        const len = this.ctx.sampleRate
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
        const d = this.noise.getChannelData(0)
        let s = 1234567
        for (let i = 0; i < len; i++) {
          s = (s * 1664525 + 1013904223) >>> 0
          d[i] = (s / 4294967296) * 2 - 1
        }
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume()
    } catch {
      this.ctx = null
    }
  }

  get ready(): boolean {
    return this.ctx !== null && this.ctx.state === 'running'
  }

  setVolume(v: number): void {
    this.volume = v
    if (this.master) this.master.gain.value = v
  }

  private env(gain: number, attack: number, decay: number, when = 0): GainNode {
    const ctx = this.ctx!
    const g = ctx.createGain()
    const t = ctx.currentTime + when
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
    g.connect(this.master!)
    return g
  }

  private tone(type: OscillatorType, freq: number, gain: number, attack: number, decay: number, when = 0, slideTo?: number): void {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    const t = ctx.currentTime + when
    o.frequency.setValueAtTime(freq, t)
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + attack + decay)
    o.connect(this.env(gain, attack, decay, when))
    o.start(t)
    o.stop(t + attack + decay + 0.02)
  }

  private burst(gain: number, decay: number, filterType: BiquadFilterType, freq: number, q = 1, when = 0): void {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    src.playbackRate.value = 1
    const f = ctx.createBiquadFilter()
    f.type = filterType
    f.frequency.value = freq
    f.Q.value = q
    const g = this.env(gain, 0.002, decay, when)
    src.connect(f)
    f.connect(g)
    const t = ctx.currentTime + when
    // random-ish start offset so bursts do not sound identical
    src.start(t, (Math.random() * 0.9) % 0.9)
    src.stop(t + decay + 0.05)
  }

  private distanceGain(distance: number): number {
    if (distance <= 0) return 1
    return Math.max(0, 1 - distance / MAX_HEAR_DISTANCE) ** 1.5
  }

  /** A weapon fired. `distance` 0 for the local (full volume, no falloff). */
  shot(weapon: WeaponId, distance: number): void {
    if (!this.ready) return
    const g = this.distanceGain(distance)
    if (g <= 0.01) return
    switch (weapon) {
      case 'awp':
        this.burst(0.9 * g, 0.22, 'lowpass', 1800, 0.7)
        this.tone('sine', 110, 0.8 * g, 0.004, 0.25, 0, 40)
        this.burst(0.35 * g, 0.5, 'bandpass', 600, 0.8, 0.01)
        break
      case 'ssg08':
        this.burst(0.8 * g, 0.16, 'lowpass', 2400, 0.7)
        this.tone('sine', 150, 0.6 * g, 0.003, 0.18, 0, 50)
        break
      case 'scar20':
        this.burst(0.7 * g, 0.12, 'bandpass', 1400, 0.6)
        this.tone('triangle', 180, 0.5 * g, 0.003, 0.12, 0, 60)
        break
      case 'deagle':
        this.burst(0.8 * g, 0.14, 'lowpass', 3000, 0.5)
        this.tone('sine', 130, 0.7 * g, 0.003, 0.16, 0, 45)
        break
      case 'r8':
        this.burst(0.75 * g, 0.15, 'lowpass', 2600, 0.5)
        this.tone('sine', 120, 0.7 * g, 0.003, 0.2, 0, 40)
        break
      case 'knife':
        this.burst(0.3 * g, 0.08, 'highpass', 2500, 0.5)
        break
      default:
        break
    }
  }

  hitsound(kind: Hitsound): void {
    if (!this.ready || kind === 'off') return
    switch (kind) {
      case 'metallic':
        this.tone('sine', 2200, 0.35, 0.002, 0.07)
        this.tone('sine', 3300, 0.2, 0.002, 0.05)
        this.burst(0.15, 0.04, 'highpass', 4000)
        break
      case 'ding':
        this.tone('sine', 1760, 0.35, 0.002, 0.22)
        this.tone('sine', 3520, 0.12, 0.002, 0.12)
        break
      case 'cod':
        this.tone('square', 900, 0.18, 0.001, 0.035)
        this.tone('square', 1350, 0.12, 0.001, 0.03)
        break
      case 'bubble':
        this.tone('sine', 600, 0.3, 0.004, 0.06, 0, 1300)
        break
      case 'rust':
        this.burst(0.35, 0.06, 'bandpass', 1500, 2)
        this.tone('triangle', 420, 0.2, 0.002, 0.05)
        break
      default:
        break
    }
  }

  headshot(): void {
    if (!this.ready) return
    this.tone('sine', 2637, 0.25, 0.002, 0.18)
    this.tone('sine', 1975, 0.15, 0.002, 0.12, 0.03)
  }

  killsound(kind: Killsound): void {
    if (!this.ready || kind === 'off') return
    switch (kind) {
      case 'chime':
        this.tone('sine', 880, 0.25, 0.005, 0.18)
        this.tone('sine', 1320, 0.22, 0.005, 0.22, 0.09)
        break
      case 'bass':
        this.tone('sine', 140, 0.6, 0.005, 0.35, 0, 40)
        break
      case 'flick':
        this.burst(0.4, 0.05, 'highpass', 3000)
        this.tone('square', 1800, 0.1, 0.001, 0.03)
        break
      default:
        break
    }
  }

  footstep(distance: number): void {
    if (!this.ready) return
    const g = this.distanceGain(distance) * 0.25
    if (g <= 0.01) return
    this.burst(g, 0.07, 'lowpass', 500, 0.6)
  }

  /** A menu control changed: a tiny click, rate limited. */
  click(): void {
    if (!this.ready) return
    const now = performance.now()
    if (now - this.lastClick < 40) return
    this.lastClick = now
    this.tone('square', 1200, 0.06, 0.001, 0.02)
  }

  roundStart(): void {
    if (!this.ready) return
    this.tone('sine', 660, 0.2, 0.005, 0.15)
    this.tone('sine', 990, 0.2, 0.005, 0.25, 0.12)
  }

  roundEnd(win: boolean): void {
    if (!this.ready) return
    if (win) {
      this.tone('sine', 784, 0.2, 0.005, 0.2)
      this.tone('sine', 1175, 0.2, 0.005, 0.35, 0.15)
    } else {
      this.tone('sine', 440, 0.2, 0.005, 0.25)
      this.tone('sine', 330, 0.2, 0.005, 0.4, 0.15)
    }
  }

  buy(): void {
    if (!this.ready) return
    this.tone('triangle', 740, 0.12, 0.002, 0.08)
    this.tone('triangle', 988, 0.12, 0.002, 0.1, 0.06)
  }
}
