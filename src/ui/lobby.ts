/**
 * Lobby: the screen before a match. Mode, team size, difficulty, a roster preview with re-roll, start.
 * Pure DOM in the menu's visual language; the choice is handed to the Game constructor (nothing here touches the sim).
 */
import { ROSTER } from '@/bots/roster'
import type { Difficulty } from '@/bots/roster'

export type LobbyMode = 'rounds' | 'deathmatch'

export interface LobbyChoice {
  mode: LobbyMode
  teamSize: 1 | 2 | 3
  difficulty: Difficulty
  /** Indices into ROSTER, teammates first. */
  roster: number[]
  seed: number
}

const CSS = `
.lobby { position: absolute; inset: 0; z-index: 40; display: flex; align-items: center; justify-content: center;
  background: radial-gradient(ellipse at 50% 40%, #171a1f 0%, #0b0b0b 70%); color: #d4d4d4;
  font: 12px Verdana, Tahoma, "DejaVu Sans", sans-serif; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
.lobby-panel { width: min(560px, 100%); background: #1b1b1b; border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #3c3c3c, 0 20px 60px rgba(0,0,0,.6); padding: 18px 22px 20px; }
.lobby-strip { height: 2px; background: linear-gradient(90deg, #37b1da, #cc5bb8, #cce335); margin: -18px -22px 14px; }
.lobby h1 { margin: 0; font-size: 22px; letter-spacing: 1px; color: var(--hud-accent, #8bd36b); }
.lobby h1 small { color: #8a8a8a; font-size: 11px; letter-spacing: 2px; margin-left: 10px; text-transform: uppercase; }
.lobby-row { display: flex; align-items: center; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
.lobby-row label { width: 90px; color: #8a8a8a; text-transform: uppercase; letter-spacing: .5px; font-size: 10px; }
.seg { display: flex; border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #333; }
.seg button { background: #202020; color: #cfcfcf; border: 0; border-right: 1px solid #0c0c0c; padding: 6px 14px; font: inherit; cursor: pointer; }
.seg button:last-child { border-right: 0; }
.seg button.on { background: var(--hud-accent, #8bd36b); color: #111; }
.seg button:focus-visible { outline: 1px solid #fff; outline-offset: -2px; }
.lobby-roster { margin-top: 14px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.lobby-team { border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #2e2e2e; background: #202020; padding: 8px 10px; min-height: 70px; }
.lobby-team h3 { margin: 0 0 6px; font-size: 10px; letter-spacing: 1px; text-transform: uppercase; }
.lobby-team.t h3 { color: #c8a165; } .lobby-team.ct h3 { color: #6f8fbf; }
.lobby-team div { padding: 2px 0; }
.lobby-team div.you { color: var(--hud-accent, #8bd36b); }
.lobby-team small { color: #8a8a8a; margin-left: 6px; }
.lobby-actions { display: flex; justify-content: space-between; align-items: center; margin-top: 16px; gap: 10px; flex-wrap: wrap; }
.lobby-actions .start { background: var(--hud-accent, #8bd36b); color: #111; border: 0; padding: 9px 26px; font: inherit; font-weight: bold; letter-spacing: 1px; cursor: pointer; }
.lobby-actions .reroll { background: #202020; color: #cfcfcf; border: 1px solid #0c0c0c; box-shadow: inset 0 0 0 1px #333; padding: 7px 14px; font: inherit; cursor: pointer; }
.lobby-hint { margin-top: 12px; color: #8a8a8a; font-size: 10px; line-height: 1.6; }
.lobby-hint b { color: #cfcfcf; font-weight: normal; border: 1px solid #3a3a3a; background: #161616; padding: 0 4px; }
@media (hover: none) and (pointer: coarse) { .lobby-hint::after { content: "This game needs a mouse and keyboard."; display: block; color: #d94f4f; margin-top: 4px; } }
`

const ARCHETYPE: Record<string, string> = {
  'legit andy': 'nn',
  'dt abuser': 'double tap',
  'baim enjoyer': 'body aim',
  'holding b': 'legit aa',
  'jitter god': 'jitter',
  'free.cfg': 'pasted',
  'spinbot kid': 'spin',
  'wall enjoyer': 'autowall',
}

function shuffled(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = a[i]!
    a[i] = a[j]!
    a[j] = t
  }
  return a
}

export function showLobby(root: HTMLElement, onStart: (choice: LobbyChoice) => void): void {
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.appendChild(style)
  const el = document.createElement('div')
  el.className = 'lobby'
  const state: LobbyChoice = { mode: 'rounds', teamSize: 3, difficulty: 'normal', roster: shuffled(ROSTER.length), seed: (Math.random() * 0xffffffff) >>> 0 }

  const seg = <T extends string>(label: string, options: Array<[T, string]>, get: () => T, set: (v: T) => void): HTMLElement => {
    const row = document.createElement('div')
    row.className = 'lobby-row'
    const l = document.createElement('label')
    l.textContent = label
    row.appendChild(l)
    const s = document.createElement('div')
    s.className = 'seg'
    const buttons: HTMLButtonElement[] = []
    for (const [v, text] of options) {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = text
      b.addEventListener('click', () => {
        set(v)
        for (const bb of buttons) bb.classList.toggle('on', bb === b)
        renderRoster()
      })
      if (get() === v) b.classList.add('on')
      buttons.push(b)
      s.appendChild(b)
    }
    row.appendChild(s)
    return row
  }

  const panel = document.createElement('div')
  panel.className = 'lobby-panel'
  panel.innerHTML = '<div class="lobby-strip"></div><h1>64tick<small>hack vs hack</small></h1>'
  panel.appendChild(seg<LobbyMode>('Mode', [['rounds', 'Rounds'], ['deathmatch', 'Deathmatch']], () => state.mode, (v) => (state.mode = v)))
  panel.appendChild(seg<'1' | '2' | '3'>('Team size', [['1', '1v1'], ['2', '2v2'], ['3', '3v3']], () => String(state.teamSize) as '1' | '2' | '3', (v) => (state.teamSize = Number(v) as 1 | 2 | 3)))
  panel.appendChild(seg<Difficulty>('Difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hvh', 'HvH']], () => state.difficulty, (v) => (state.difficulty = v)))

  const rosterBox = document.createElement('div')
  rosterBox.className = 'lobby-roster'
  panel.appendChild(rosterBox)
  const renderRoster = (): void => {
    const bots = state.teamSize * 2 - 1
    const mates = state.roster.slice(0, state.teamSize - 1)
    const enemies = state.roster.slice(state.teamSize - 1, bots)
    const line = (i: number): string => `<div>${ROSTER[i]!.name}<small>${ARCHETYPE[ROSTER[i]!.name] ?? ''}</small></div>`
    rosterBox.innerHTML =
      `<div class="lobby-team t"><h3>your team</h3><div class="you">you</div>${mates.map(line).join('')}</div>` +
      `<div class="lobby-team ct"><h3>enemies</h3>${enemies.map(line).join('')}</div>`
  }
  renderRoster()

  const actions = document.createElement('div')
  actions.className = 'lobby-actions'
  const reroll = document.createElement('button')
  reroll.type = 'button'
  reroll.className = 'reroll'
  reroll.textContent = 're-roll bots'
  reroll.addEventListener('click', () => {
    state.roster = shuffled(ROSTER.length)
    state.seed = (Math.random() * 0xffffffff) >>> 0
    renderRoster()
  })
  const start = document.createElement('button')
  start.type = 'button'
  start.className = 'start'
  start.textContent = 'START'
  start.addEventListener('click', () => {
    el.remove()
    style.remove()
    onStart({ ...state, roster: [...state.roster] })
  })
  actions.appendChild(reroll)
  actions.appendChild(start)
  panel.appendChild(actions)
  const hint = document.createElement('div')
  hint.className = 'lobby-hint'
  hint.innerHTML = '<b>insert</b> menu · <b>B</b> buy · <b>tab</b> scoreboard · <b>T</b> third person · right-click a menu checkbox to bind a key'
  panel.appendChild(hint)
  el.appendChild(panel)
  root.appendChild(el)
  start.focus()
}
