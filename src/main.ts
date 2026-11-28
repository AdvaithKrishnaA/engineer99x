import { Sound } from './audio/sound'
import { botCommands } from './sim/bot'
import { command, createState, nextDay, nextWeek, startRun, step } from './sim/sim'
import type { GameEvent, State } from './sim/types'
import { loadBest, saveBest } from './storage'
import { Hud } from './ui/hud'
import { bindInput } from './ui/input'
import { View } from './view/view'

const STEP = 1 / 120

const params = new URLSearchParams(location.search)
const autopilot = params.has('bot')
let seed = Number(params.get('seed')) || (Date.now() & 0xffff) + 1

/** Keep this run if it beat the best one. */
function keepBest(s: State): void {
  const score = Math.floor(s.score)
  if (score <= best.score) return
  best = { score, week: s.week }
  saveBest(best)
}

let best = loadBest()
let state = createState(seed)
let paused = false
let endIn = -1
/** A few frozen frames on impact, so a hit lands. */
let hitStop = 0
/** Counts down while the card between two days is showing. */
let dayIn = -1
const pending: GameEvent[] = []

const canvas = document.getElementById('scene') as HTMLCanvasElement
const view = new View(canvas)
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
view.calm = calm.matches
calm.addEventListener('change', () => (view.calm = calm.matches))

// Sound. Browsers stay silent until the first click or key press, so that is what starts it.
const sound = new Sound()
const muteBtn = document.getElementById('mute') as HTMLButtonElement
function showMute(): void {
  muteBtn.setAttribute('aria-pressed', String(sound.muted))
  muteBtn.setAttribute('aria-label', sound.muted ? 'Turn sound on' : 'Mute sound')
  muteBtn.title = sound.muted ? 'Sound is off (M)' : 'Sound is on (M)'
}
function toggleMute(): void {
  sound.setMuted(!sound.muted)
  showMute()
}
showMute()
muteBtn.addEventListener('click', () => {
  toggleMute()
  muteBtn.blur()
})
for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => sound.unlock(), { capture: true })
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('button')) sound.ui()
})

const hud = new Hud({
  start() {
    state = createState(++seed)
    view.reset()
    view.setDay(1)
    startRun(state)
    begin()
    hud.started()
    hud.introduce(state)
  },
  resume() {
    begin()
  },
  next() {
    nextWeek(state)
    view.reset()
    view.setDay(1)
    begin()
    hud.introduce(state)
  },
  pause() {
    if ((state.phase !== 'running' && state.phase !== 'dayEnd') || hud.screen !== null) return
    paused = true
    hud.show('paused')
  },
})

function begin(): void {
  paused = false
  endIn = -1
  acc = 0
  if (state.phase !== 'dayEnd') {
    dayIn = -1
    hud.hideDay()
  }
  hud.show(null)
}

bindInput(canvas, document.getElementById('swap')!, document.getElementById('no')!, {
  send: (c) => {
    if (!paused && hud.screen === null) command(state, c)
  },
  menuOpen: () => hud.screen !== null,
  pausedOpen: () => hud.screen === 'paused',
  mute: toggleMute,
  primary: () => hud.mainButton()?.click(),
  pause: () => document.getElementById('pause')!.click(),
})

window.addEventListener('resize', () => view.resize())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) document.getElementById('pause')!.click()
  sound.suspend(document.hidden)
})

hud.show('title', state, best)

let last = performance.now()
let acc = 0
let shown = false
let frames = 0

/** The first frame is on screen: fade the scene in and let the player start. */
function reveal(): void {
  shown = true
  document.documentElement.classList.add('ready')
  hud.ready(view.art())
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  const live = !paused && hud.screen === null

  hitStop = Math.max(0, hitStop - dt)
  if (live && hitStop <= 0) {
    acc += dt
    while (acc >= STEP) {
      if (autopilot) for (const c of botCommands(state)) command(state, c)
      pending.push(...step(state, STEP))
      acc -= STEP
    }
  }

  sound.follow(state)
  sound.setMode(hud.screen === 'title' ? 'menu' : hud.screen === null && !paused ? 'play' : 'low')

  if (pending.length) {
    view.handle(pending, state)
    hud.handle(pending)
    sound.handle(pending)
    if (pending.some((e) => e.type === 'finish' || e.type === 'burnout')) endIn = 1.4
    if (pending.some((e) => e.type === 'hit')) hitStop = 0.075
    // A day just ended: show tomorrow's card and start changing the light.
    if (pending.some((e) => e.type === 'dayEnd')) {
      dayIn = hud.showDay(state)
      view.setDay(state.day + 1)
    }
    pending.length = 0
  }

  // When the card has had its time, the next day starts without a click.
  if (dayIn > 0 && live) {
    dayIn -= dt
    if (dayIn <= 0) {
      nextDay(state)
      view.reset()
      hud.hideDay()
    }
  }

  if (endIn > 0) {
    endIn -= dt
    if (endIn <= 0) {
      const previous = best
      keepBest(state)
      hud.show('end', state, previous)
    }
  }

  view.sync(state, dt, (live && hitStop <= 0) || endIn > 0)
  hud.sync(state, dt)
  // Behind a menu nothing moves, so the scene is redrawn only a few times a second.
  // That keeps laptops cool and batteries full while the game sits on its title screen.
  const idle = !live && endIn <= 0
  if (!idle || frames++ % 8 === 0) view.render()
  if (!shown) reveal()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

if (import.meta.env.DEV || params.has('debug')) {
  Object.assign(window, {
    __e99: {
      get state() {
        return state
      },
      sound,
      send: (c: Parameters<typeof command>[1]) => command(state, c),
      /** The three.js side, for inspecting what the renderer is holding. */
      view,
    },
  })
}
