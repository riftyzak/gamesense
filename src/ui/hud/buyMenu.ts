/**
 * Buy menu (B): a small panel in the menu's language. Number keys or clicks buy; the game decides whether a buy is
 * legal (shop open, in the buy zone) and reports the outcome in the status line.
 */
import { WEAPONS } from '@/sim/weapons'
import type { WeaponId } from '@/sim/types'

const CSS = `
.buy { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 30; width: 300px;
  background: #1b1b1b; border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #3c3c3c; color: #d4d4d4;
  font: 11px Verdana, Tahoma, "DejaVu Sans", sans-serif; padding: 10px 12px; pointer-events: auto; }
.buy[hidden] { display: none !important; }
.buy-title { font-weight: bold; color: var(--hud-accent, #8bd36b); margin-bottom: 8px; letter-spacing: .5px; }
.buy-row { display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; margin: 2px 0; border: 1px solid #2a2a2a; background: #202020; cursor: pointer; }
.buy-row:hover { border-color: var(--hud-accent, #8bd36b); }
.buy-row b { color: #8a8a8a; font-weight: normal; width: 14px; }
.buy-row span.n { flex: 1; margin-left: 8px; }
.buy-row span.p { color: #a8a8a8; }
.buy-status { margin-top: 8px; color: #8a8a8a; min-height: 14px; }
.buy-status.bad { color: #d94f4f; }
`

export type BuyItem = WeaponId | 'armor'

const ITEMS: Array<{ key: string; item: BuyItem; name: string; price: number }> = [
  { key: '1', item: 'awp', name: WEAPONS.awp.name, price: WEAPONS.awp.price },
  { key: '2', item: 'ssg08', name: WEAPONS.ssg08.name, price: WEAPONS.ssg08.price },
  { key: '3', item: 'scar20', name: WEAPONS.scar20.name, price: WEAPONS.scar20.price },
  { key: '4', item: 'deagle', name: WEAPONS.deagle.name, price: WEAPONS.deagle.price },
  { key: '5', item: 'r8', name: WEAPONS.r8.name, price: WEAPONS.r8.price },
  { key: '6', item: 'armor', name: 'Kevlar + Helmet', price: 1000 },
]

export class BuyMenu {
  readonly element: HTMLElement
  private readonly style: HTMLStyleElement
  private readonly status: HTMLElement
  private open = false

  constructor(root: HTMLElement, private readonly onBuy: (item: BuyItem) => string | null, private readonly onOpenChange: (open: boolean) => void) {
    this.style = document.createElement('style')
    this.style.textContent = CSS
    document.head.appendChild(this.style)
    this.element = document.createElement('div')
    this.element.className = 'buy'
    this.element.hidden = true
    const title = document.createElement('div')
    title.className = 'buy-title'
    title.textContent = 'buy menu'
    this.element.appendChild(title)
    for (const it of ITEMS) {
      const row = document.createElement('div')
      row.className = 'buy-row'
      row.innerHTML = `<b>${it.key}</b><span class="n">${it.name}</span><span class="p">$${it.price}</span>`
      row.addEventListener('click', () => this.buy(it.item))
      this.element.appendChild(row)
    }
    this.status = document.createElement('div')
    this.status.className = 'buy-status'
    this.status.textContent = 'B closes · number keys buy'
    this.element.appendChild(this.status)
    root.appendChild(this.element)
    window.addEventListener('keydown', this.onKey, { capture: true })
  }

  get isOpen(): boolean {
    return this.open
  }

  toggle(): void {
    this.setOpen(!this.open)
  }

  setOpen(open: boolean): void {
    if (this.open === open) return
    this.open = open
    this.element.hidden = !open
    if (open) this.setStatus('B closes · number keys buy', false)
    this.onOpenChange(open)
  }

  private buy(item: BuyItem): void {
    const err = this.onBuy(item)
    this.setStatus(err ?? `bought ${item === 'armor' ? 'kevlar + helmet' : WEAPONS[item].name}`, err !== null)
  }

  private setStatus(text: string, bad: boolean): void {
    this.status.textContent = text
    this.status.classList.toggle('bad', bad)
  }

  private readonly onKey = (ev: KeyboardEvent): void => {
    if (!this.open) return
    const it = ITEMS.find((i) => ev.code === `Digit${i.key}` || ev.key === i.key)
    if (it) {
      ev.preventDefault()
      ev.stopPropagation()
      this.buy(it.item)
    } else if (ev.code === 'Escape') {
      ev.preventDefault()
      this.setOpen(false)
    }
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKey, { capture: true })
    this.element.remove()
    this.style.remove()
  }
}
