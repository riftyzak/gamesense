/**
 * Click-to-play hint: shown while the pointer is not locked and the menu is closed, so a viewer who opens the page
 * cold knows how to start and what the keys are. Pure DOM, no game state.
 */

const CSS = `
.hint { position: absolute; left: 50%; top: 58%; transform: translate(-50%, 0); z-index: 11; pointer-events: none;
  text-align: center; font: 12px Verdana, Tahoma, "DejaVu Sans", sans-serif; color: #d4d4d4;
  background: rgba(12,12,12,.78); border: 1px solid rgba(0,0,0,.7); box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
  padding: 12px 18px; max-width: min(520px, calc(100vw - 32px)); transition: opacity 160ms ease; }
.hint[hidden] { display: none !important; }
.hint-title { font-size: 15px; font-weight: bold; color: var(--accent, #8bd36b); letter-spacing: .5px; margin-bottom: 6px; }
.hint-keys { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 12px; color: #a8a8a8; }
.hint-keys b { color: #e6e6e6; font-weight: normal; border: 1px solid #3a3a3a; background: #1b1b1b; padding: 0 5px; border-radius: 2px; }
.hint-note { margin-top: 6px; font-size: 10px; color: #8a8a8a; }
@media (hover: none) and (pointer: coarse) { .hint-note::after { content: " This game needs a mouse and keyboard."; color: #d94f4f; } }
@media (prefers-reduced-motion: reduce) { .hint { transition: none; } }
`

export class PlayHint {
  readonly element: HTMLElement
  private readonly style: HTMLStyleElement

  constructor(root: HTMLElement) {
    this.style = document.createElement('style')
    this.style.textContent = CSS
    document.head.appendChild(this.style)
    this.element = document.createElement('div')
    this.element.className = 'hint'
    this.element.innerHTML =
      '<div class="hint-title">click to play</div>' +
      '<div class="hint-keys">' +
      '<span><b>W A S D</b> move</span><span><b>mouse</b> look</span><span><b>LMB</b> shoot</span><span><b>RMB</b> scope</span>' +
      '<span><b>space</b> jump</span><span><b>ctrl</b> duck</span><span><b>1 2 3</b> weapons</span><span><b>T</b> third person</span>' +
      '<span><b>insert</b> menu</span>' +
      '</div>' +
      '<div class="hint-note">right-click a menu checkbox to bind a key · esc frees the mouse</div>'
    root.appendChild(this.element)
  }

  setVisible(visible: boolean): void {
    this.element.hidden = !visible
  }

  destroy(): void {
    this.element.remove()
    this.style.remove()
  }
}
