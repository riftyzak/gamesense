/** Scoreboard (hold Tab): both teams, kills / deaths / ping, the local highlighted. */
import type { Team } from '@/sim/types'

const CSS = `
.sb { position: absolute; left: 50%; top: 14%; transform: translateX(-50%); z-index: 25; min-width: 520px;
  background: rgba(16,16,16,.92); border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #3c3c3c; color: #d4d4d4;
  font: 11px Verdana, Tahoma, "DejaVu Sans", sans-serif; padding: 10px 14px; pointer-events: none; }
.sb[hidden] { display: none !important; }
.sb-head { display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 8px; }
.sb-head .t { color: #c8a165; } .sb-head .ct { color: #6f8fbf; }
.sb table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-variant-numeric: tabular-nums; }
.sb th { text-align: left; color: #8a8a8a; font-weight: normal; padding: 2px 6px; border-bottom: 1px solid #2a2a2a; }
.sb td { padding: 3px 6px; }
.sb td.num, .sb th.num { text-align: right; width: 56px; }
.sb tr.dead td { color: #6e6e6e; }
.sb tr.local td:first-child { color: var(--hud-accent, #8bd36b); }
`

export interface ScoreRow { id: number; name: string; team: Team; alive: boolean; kills: number; deaths: number; pingMs: number; local: boolean }

export class Scoreboard {
  readonly element: HTMLElement
  private readonly style: HTMLStyleElement
  private readonly head: HTMLElement
  private readonly tables: Record<Team, HTMLTableSectionElement>

  constructor(root: HTMLElement) {
    this.style = document.createElement('style')
    this.style.textContent = CSS
    document.head.appendChild(this.style)
    this.element = document.createElement('div')
    this.element.className = 'sb'
    this.element.hidden = true
    this.head = document.createElement('div')
    this.head.className = 'sb-head'
    this.element.appendChild(this.head)
    this.tables = { T: this.table('T'), CT: this.table('CT') }
    root.appendChild(this.element)
  }

  private table(team: Team): HTMLTableSectionElement {
    const t = document.createElement('table')
    t.innerHTML = `<thead><tr><th>${team === 'T' ? 'terrorists' : 'counter-terrorists'}</th><th class="num">kills</th><th class="num">deaths</th><th class="num">ping</th></tr></thead>`
    const body = document.createElement('tbody')
    t.appendChild(body)
    this.element.appendChild(t)
    return body
  }

  update(rows: ScoreRow[], score: { T: number; CT: number }, round: number, roundsToWin: number): void {
    this.head.innerHTML = `<span class="t">T ${score.T}</span><span>round ${round} · first to ${roundsToWin}</span><span class="ct">CT ${score.CT}</span>`
    for (const team of ['T', 'CT'] as const) {
      const body = this.tables[team]
      const list = rows.filter((r) => r.team === team).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
      body.innerHTML = list
        .map((r) => `<tr class="${r.alive ? '' : 'dead'}${r.local ? ' local' : ''}"><td>${r.name}</td><td class="num">${r.kills}</td><td class="num">${r.deaths}</td><td class="num">${Math.round(r.pingMs)}</td></tr>`)
        .join('')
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
