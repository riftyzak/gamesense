/**
 * The small cheat-style HUD windows: indicators (bottom-left), keybind list (left), spectator list (right), chat.
 * Plain DOM; the game feeds them each frame. Styles follow docs/research/menu.md §6 (rows 15 px apart, left name /
 * right state, dark translucent panel).
 */

const CSS = `
.cw { position: absolute; z-index: 12; pointer-events: none; font: 11px Verdana, Tahoma, "DejaVu Sans", sans-serif; color: #d4d4d4;
  background: rgba(20,20,20,.82); border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #3a3a3a; min-width: 150px; }
.cw[hidden] { display: none !important; }
.cw-title { text-align: center; padding: 3px 8px; font-size: 10px; letter-spacing: .5px; color: #cfcfcf; border-bottom: 1px solid #0c0c0c; background: #202020; }
.cw-title::after { content: ""; display: block; height: 1px; margin: 3px -8px -4px; background: var(--hud-accent, #8bd36b); opacity: .9; }
.cw-rows { padding: 5px 8px 6px; }
.cw-row { display: flex; justify-content: space-between; gap: 14px; line-height: 15px; white-space: nowrap; }
.cw-row .s { color: #8a8a8a; }
.cw-keys { left: 16px; top: 120px; }
.cw-spec { right: 16px; top: 140px; }
.ind { position: absolute; left: 16px; bottom: 96px; z-index: 12; pointer-events: none; display: flex; flex-direction: column; gap: 2px;
  font: bold 13px Verdana, Tahoma, "DejaVu Sans", sans-serif; letter-spacing: 1px; text-shadow: 0 1px 0 #000, 0 0 3px rgba(0,0,0,.9); }
.ind[hidden] { display: none !important; }
.ind span { color: var(--hud-accent, #8bd36b); }
.ind span.off { color: #d94f4f; }
.ind span.dim { color: #9a9a9a; }
.chat { position: absolute; left: 16px; bottom: 200px; z-index: 12; pointer-events: none; display: flex; flex-direction: column; gap: 2px;
  font: 12px Verdana, Tahoma, "DejaVu Sans", sans-serif; max-width: 40vw; }
.chat[hidden] { display: none !important; }
.chat-line { color: #e6e6e6; text-shadow: 0 1px 0 #000, 0 0 2px rgba(0,0,0,.8); transition: opacity .4s; }
.chat-line .n { font-weight: bold; } .chat-line .n.t { color: #c8a165; } .chat-line .n.ct { color: #6f8fbf; }
.chat-line .tag { color: var(--hud-accent, #8bd36b); font-weight: normal; margin-right: 4px; }
.chat-line.fading { opacity: 0; }
@media (prefers-reduced-motion: reduce) { .chat-line { transition: none; } }
`

let styleInjected = false
function injectStyle(): void {
  if (styleInjected) return
  styleInjected = true
  const s = document.createElement('style')
  s.textContent = CSS
  document.head.appendChild(s)
}

/** A titled list window (keybinds, spectators). */
export class ListWindow {
  readonly element: HTMLElement
  private readonly rows: HTMLElement
  private last = ''

  constructor(root: HTMLElement, cls: string, title: string) {
    injectStyle()
    this.element = document.createElement('div')
    this.element.className = `cw ${cls}`
    this.element.innerHTML = `<div class="cw-title">${title}</div>`
    this.rows = document.createElement('div')
    this.rows.className = 'cw-rows'
    this.element.appendChild(this.rows)
    this.element.hidden = true
    root.appendChild(this.element)
  }

  /** Rows as [left, right]; hidden when empty. Only touches the DOM when the content changed. */
  update(visible: boolean, rows: ReadonlyArray<readonly [string, string]>): void {
    const show = visible && rows.length > 0
    this.element.hidden = !show
    if (!show) return
    const key = rows.map((r) => r.join('\u0001')).join('\u0002')
    if (key === this.last) return
    this.last = key
    this.rows.innerHTML = rows.map(([l, r]) => `<div class="cw-row"><span>${l}</span><span class="s">${r}</span></div>`).join('')
  }
}

export interface IndicatorItem { text: string; state: 'on' | 'off' | 'dim' }

/** The bottom-left exploit / anti-aim indicators (DT, HS, FS, manual direction, fake lag, min damage). */
export class Indicators {
  readonly element: HTMLElement
  private last = ''

  constructor(root: HTMLElement) {
    injectStyle()
    this.element = document.createElement('div')
    this.element.className = 'ind'
    this.element.hidden = true
    root.appendChild(this.element)
  }

  update(visible: boolean, items: readonly IndicatorItem[]): void {
    const show = visible && items.length > 0
    this.element.hidden = !show
    if (!show) return
    const key = items.map((i) => i.text + i.state).join('|')
    if (key === this.last) return
    this.last = key
    this.element.innerHTML = items.map((i) => `<span class="${i.state === 'on' ? '' : i.state}">${i.text}</span>`).join('')
  }
}

/** Chat lines with team-coloured names, ageing out. */
export class Chat {
  readonly element: HTMLElement
  private readonly lines: Array<{ el: HTMLElement; until: number }> = []

  constructor(root: HTMLElement, private readonly ttlMs = 8000, private readonly max = 6) {
    injectStyle()
    this.element = document.createElement('div')
    this.element.className = 'chat'
    root.appendChild(this.element)
  }

  say(name: string, team: 'T' | 'CT', text: string, tag = '', now = performance.now()): void {
    const el = document.createElement('div')
    el.className = 'chat-line'
    const tagHtml = tag ? `<span class="tag">[${tag}]</span>` : ''
    el.innerHTML = `${tagHtml}<span class="n ${team.toLowerCase()}"></span>: <span class="m"></span>`
    el.querySelector('.n')!.textContent = name
    el.querySelector('.m')!.textContent = text
    this.element.appendChild(el)
    this.lines.push({ el, until: now + this.ttlMs })
    while (this.lines.length > this.max) this.lines.shift()?.el.remove()
  }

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
}
