import type { Command } from '../sim/types'

interface Hooks {
  send: (c: Command) => void
  /** True while a menu is showing, when keys drive the menu instead of the game. */
  menuOpen: () => boolean
  pausedOpen: () => boolean
  primary: () => void
  pause: () => void
  mute: () => void
}

const KEYS: Record<string, Command> = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  ArrowDown: 'slide',
  KeyS: 'slide',
  ShiftLeft: 'swap',
  ShiftRight: 'swap',
  KeyE: 'swap',
  Enter: 'noDown',
  KeyF: 'noDown',
}

/** Some keyboards and remappers send no physical code, only the character. */
const BY_KEY: Record<string, Command> = {
  a: 'left',
  d: 'right',
  w: 'jump',
  ' ': 'jump',
  s: 'slide',
  Shift: 'swap',
  e: 'swap',
  Enter: 'noDown',
  f: 'noDown',
}

const lookup = (e: KeyboardEvent): Command | undefined => KEYS[e.code] ?? BY_KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]
const isPause = (e: KeyboardEvent) => e.code === 'KeyP' || e.code === 'Escape' || e.key === 'Escape' || e.key.toLowerCase() === 'p'

const SWIPE = 26

export function bindInput(canvas: HTMLElement, swap: HTMLElement, no: HTMLElement, h: Hooks): void {
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'KeyM' || e.key.toLowerCase() === 'm') {
      if (!e.repeat) h.mute()
      return
    }
    if (h.menuOpen()) {
      // A focused button already answers Enter and Space by itself. Acting here
      // as well would press it twice.
      if (e.target instanceof HTMLButtonElement) return
      // Enter or Space takes the highlighted action. P or Esc resumes a paused game.
      const confirm = e.code === 'Enter' || e.code === 'Space' || e.key === 'Enter' || e.key === ' '
      if (confirm || (isPause(e) && h.pausedOpen())) {
        e.preventDefault()
        if (!e.repeat) h.primary()
      }
      return
    }
    if (isPause(e)) {
      h.pause()
      return
    }
    const c = lookup(e)
    if (!c) return
    e.preventDefault()
    if (e.repeat) return
    h.send(c)
    if (c === 'noDown') no.classList.add('down')
  })

  window.addEventListener('keyup', (e) => {
    if (lookup(e) === 'noDown') {
      h.send('noUp')
      no.classList.remove('down')
    }
  })

  // Swipes fire as soon as the finger has travelled far enough, not on release.
  let start: { x: number; y: number; id: number } | null = null
  canvas.addEventListener('pointerdown', (e) => {
    start = { x: e.clientX, y: e.clientY, id: e.pointerId }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return
    if (Math.abs(dx) > Math.abs(dy)) h.send(dx < 0 ? 'left' : 'right')
    else h.send(dy < 0 ? 'jump' : 'slide')
    start = null
  })
  const end = () => (start = null)
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)

  swap.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    h.send('swap')
  })

  no.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    no.setPointerCapture(e.pointerId)
    h.send('noDown')
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    no.addEventListener(type, () => h.send('noUp'))
  }
  for (const el of [swap, no]) el.addEventListener('contextmenu', (e) => e.preventDefault())
}
