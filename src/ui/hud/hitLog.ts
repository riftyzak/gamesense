/**
 * Hit log: the cheat's own account of every shot (docs/research/menu.md §7 wording). Lines enter at the bottom,
 * age out after a few seconds; hits in the accent colour, misses red, resolver notes muted.
 */

const CSS = `
.hitlog { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); z-index: 10; pointer-events: none;
  display: flex; flex-direction: column; gap: 2px; font: 11px Verdana, Tahoma, "DejaVu Sans", sans-serif; max-width: 46vw; }
.hitlog-line { color: #d4d4d4; background: rgba(12,12,12,.7); border-left: 2px solid #3a3a3a; padding: 2px 7px; white-space: nowrap;
  overflow: hidden; text-overflow: ellipsis; opacity: 1; transition: opacity .4s ease; }
.hitlog-line.hit { border-left-color: var(--hud-accent, #8bd36b); }
.hitlog-line.miss { border-left-color: #d94f4f; color: #e6b4b4; }
.hitlog-line.info { color: #9a9a9a; }
.hitlog-line.fading { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .hitlog-line { transition: none; } }
`

export type HitLogKind = 'hit' | 'miss' | 'info'

export class HitLog {
  readonly element: HTMLElement
  private readonly style: HTMLStyleElement
  private readonly lines: Array<{ el: HTMLElement; until: number }> = []
  private readonly max: number
  private readonly ttlMs: number

  constructor(root: HTMLElement, max = 8, ttlMs = 6000) {
    this.max = max
    this.ttlMs = ttlMs
    this.style = document.createElement('style')
    this.style.textContent = CSS
    document.head.appendChild(this.style)
    this.element = document.createElement('div')
    this.element.className = 'hitlog'
    root.appendChild(this.element)
  }

  push(text: string, kind: HitLogKind, now = performance.now()): void {
    const el = document.createElement('div')
    el.className = `hitlog-line ${kind}`
    el.textContent = text
    this.element.appendChild(el)
    this.lines.push({ el, until: now + this.ttlMs })
    while (this.lines.length > this.max) {
      const old = this.lines.shift()
      old?.el.remove()
    }
  }

  /** Age lines out; call once per frame. */
  update(now = performance.now()): void {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i]!
      if (now > l.until + 400) {
        l.el.remove()
        this.lines.splice(i, 1)
      } else if (now > l.until) l.el.classList.add('fading')
    }
  }

  setVisible(v: boolean): void {
    this.element.hidden = !v
  }

  destroy(): void {
    this.element.remove()
    this.style.remove()
  }
}
