/**
 * How to play, as six pictures. Each step is a few words and one to three
 * tiles; the pictures are rendered from the game's own models at start-up.
 */
import { recallFlag, rememberFlag } from '../storage'
import { drawActivity } from './activity'
const touch = window.matchMedia('(pointer: coarse)').matches

interface Tile {
  /** One or two picture names from the art sheet. */
  img?: string[]
  /** A key cap or gesture, shown under the picture. */
  key?: string
  /** A big word in place of a picture. */
  big?: string
  /** A bar or a row of day pips in place of a picture. */
  widget?: 'week' | 'bar' | 'pips'
  cap: string
  tone?: 'good' | 'bad'
}

interface Step {
  title: string
  tiles: Tile[]
}

const STEPS: Step[] = [
  {
    title: 'Get your tasks to Friday',
    tiles: [
      { img: ['eng'], cap: 'You, and this week’s tasks' },
      { widget: 'week', cap: 'Five days, one after another' },
    ],
  },
  {
    title: 'Dodge what is in the way',
    tiles: [
      { img: ['chair'], key: touch ? 'Swipe up' : '↑', cap: 'Jump' },
      { img: ['invite'], key: touch ? 'Swipe down' : '↓', cap: 'Slide' },
      { img: ['crate'], key: touch ? 'Swipe sideways' : '← →', cap: 'Go around' },
    ],
  },
  {
    title: 'Put the right one in front',
    tiles: [
      { img: ['eng', 'bug'], cap: 'Engineer beats bugs', tone: 'good' },
      { img: ['pm', 'meeting'], cap: 'PM beats meetings', tone: 'good' },
      { big: '⇄', key: touch ? 'Tap Swap' : 'Shift', cap: 'Swap them' },
    ],
  },
  {
    title: 'Say no to extra tasks',
    tiles: [
      { img: ['vp'], cap: '“One small ask”' },
      { big: 'NO', key: touch ? 'Tap NO' : 'Enter', widget: 'pips', cap: 'Up to three at once' },
    ],
  },
  {
    title: 'Too many tasks is heavy',
    tiles: [
      { img: ['engHeavy'], cap: 'Over five: burnout climbs', tone: 'bad' },
      { big: '✂', key: touch ? 'Hold NO' : 'Hold Enter', cap: 'Cut a task. Costs one NO' },
    ],
  },
  {
    title: 'Chai cools you down',
    tiles: [
      { img: ['chai'], cap: 'Grab it', tone: 'good' },
      { widget: 'bar', cap: 'A full red bar ends the week', tone: 'bad' },
    ],
  },
]

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}

function tile(t: Tile, art: Record<string, string>): HTMLElement {
  const box = el('div', `tile ${t.tone ?? ''}`)
  const stage = el('div', 'stage')
  if (t.img) {
    for (const name of t.img) {
      const img = el('img')
      img.src = art[name] ?? ''
      img.alt = ''
      stage.append(img)
    }
    if (t.img.length > 1) stage.classList.add('pair')
  } else if (t.big) {
    stage.append(el('span', t.big === 'NO' ? 'bigword no' : 'bigword', t.big))
  }
  if (t.widget === 'week') {
    const week = el('div', 'guide-week')
    for (const d of ['M', 'T', 'W', 'T', 'F']) week.append(el('i', '', d))
    stage.append(week)
  } else if (t.widget === 'bar') {
    const bar = el('div', 'guide-bar')
    bar.append(el('i'))
    stage.append(bar)
  } else if (t.widget === 'pips') {
    const pips = el('div', 'guide-pips')
    pips.append(el('i'), el('i'), el('i'))
    stage.append(pips)
  }
  box.append(stage)
  // The key row is always there, empty if need be, so every tile lines up.
  box.append(t.key ? el('kbd', '', t.key) : el('span', 'nokey'))
  box.append(el('span', 'cap', t.cap))
  return box
}

export class Guide {
  /** -1 is the opening screen: the name, a line, and Play. 0 and up are the steps. */
  private at = -1
  private art: Record<string, string> = {}
  private ready = false
  private seen = false
  /** Start ignores clicks until this time, so a double-click on Next cannot land on it. */
  private armedAt = 0
  private splash = document.getElementById('splash')!
  private steps = document.getElementById('steps')!
  private title = document.getElementById('howTitle')!
  private tiles = document.getElementById('howTiles')!
  private dots = document.getElementById('howDots')!
  private play = document.getElementById('playBtn') as HTMLButtonElement
  private open = document.getElementById('howOpen') as HTMLButtonElement
  private next = document.getElementById('howNext') as HTMLButtonElement
  private back = document.getElementById('howBack') as HTMLButtonElement
  private start = document.getElementById('startBtn') as HTMLButtonElement
  private skip = document.getElementById('howSkip') as HTMLButtonElement
  private activity = document.getElementById('activity')!

  constructor(private onStart: () => void) {
    this.seen = recallFlag('seenGuide')
    // Play goes straight in for anyone who has played; a newcomer is shown how first.
    this.play.addEventListener('click', () => (this.seen ? this.onStart() : this.go(0)))
    this.open.addEventListener('click', () => this.go(0))
    this.start.addEventListener('click', () => this.onStart())
    this.next.addEventListener('click', () => this.go(this.at + 1))
    this.back.addEventListener('click', () => this.go(this.at - 1))
    this.skip.addEventListener('click', () => this.go(STEPS.length - 1))
    for (let i = 0; i < STEPS.length; i++) {
      const dot = el('button', '', '')
      dot.type = 'button'
      dot.setAttribute('aria-label', `Step ${i + 1} of ${STEPS.length}`)
      dot.addEventListener('click', () => this.go(i))
      this.dots.append(dot)
    }
    // Redrawn whenever the sheet appears or changes width.
    new ResizeObserver(() => drawActivity(this.activity)).observe(this.activity)
    this.render()
  }

  /** The pictures have been rendered and the game can start. */
  loaded(art: Record<string, string>): void {
    this.art = art
    this.ready = true
    this.render()
  }

  /** Remember that this player has been through it, so next time Play goes straight in. */
  markSeen(): void {
    this.seen = true
    rememberFlag('seenGuide', true)
  }

  private go(i: number): void {
    const was = this.at
    this.at = Math.max(-1, Math.min(STEPS.length - 1, i))
    if (this.at === STEPS.length - 1 && was !== this.at && !this.seen) {
      // Start has just appeared where Next was. Hold it for a moment.
      this.armedAt = performance.now() + 550
      // Only the button needs to change when the moment is up, not the whole step.
      setTimeout(() => (this.start.disabled = !this.ready), 560)
    }
    this.render()
    // Keep keyboard focus on the main button of whichever view is showing.
    const main = [this.play, this.next, this.start].find((b) => b.classList.contains('primary') && b.offsetParent !== null && !b.disabled)
    main?.focus({ preventScroll: true })
  }

  private render(): void {
    const opening = this.at < 0
    this.splash.hidden = !opening
    this.steps.hidden = opening
    this.play.disabled = !this.ready
    this.play.textContent = this.ready ? 'Play' : 'Loading the office\u2026'
    this.open.hidden = !this.seen
    this.skip.hidden = opening || this.seen || this.at === STEPS.length - 1
    if (opening) return

    const step = STEPS[this.at]
    const last = this.at === STEPS.length - 1
    this.title.textContent = step.title
    this.tiles.replaceChildren(...step.tiles.map((t) => tile(t, this.art)))
    Array.from(this.dots.children).forEach((d, i) => {
      d.classList.toggle('on', i === this.at)
      d.setAttribute('aria-current', i === this.at ? 'step' : 'false')
    })
    this.next.hidden = last
    // A newcomer gets no Start button until the last step, so the instructions
    // cannot be skipped by accident. Anyone who has played before can start at once.
    const canStart = last || this.seen
    this.start.hidden = !canStart
    this.next.classList.toggle('primary', !canStart)
    this.start.classList.toggle('primary', canStart)
    this.start.disabled = !this.ready || performance.now() < this.armedAt
  }
}

/** Who to introduce on each day's card. */
export interface Intro {
  art: string
  label: string
  name: string
  does: string
  says: string
}

const INTROS: Array<Intro | null> = [
  { art: 'pm', label: 'With you from today', name: 'The PM', does: 'Says no to asks, cuts tasks when the stack gets heavy, and lights the safe lane.', says: 'Not this sprint.' },
  { art: 'designer', label: 'Joining today', name: 'The Designer', does: 'Squares the stack up, so it sways far less.', says: 'Can it breathe a little?' },
  { art: 'qa', label: 'Joining today', name: 'QA', does: 'Spots bugs early: they show their moves sooner and hurt less.', says: 'Works on my machine is not a test plan.' },
  null,
  { art: 'ceo', label: 'Arriving today', name: 'The CEO', does: 'His asks land as two tasks. Save a No for him.', says: 'What if it also did AI?' },
]

/** The teammates who stay once they have joined, for the card that opens a later week. */
export const TEAM = [
  { art: 'pm', name: 'PM' },
  { art: 'designer', name: 'Designer' },
  { art: 'qa', name: 'QA' },
]

/**
 * Who the day card introduces. `day` counts from 0 for Monday.
 *
 * In the first week that is whoever joins that morning. From the second week on
 * the team is already together, so nobody is introduced twice: the only card is
 * for the CEO, who really does turn up again every Friday.
 */
export function introFor(week: number, day: number): Intro | null {
  const intro = INTROS[day]
  if (week === 1 || !intro) return intro
  return day === 4 ? { ...intro, label: 'Back again' } : null
}
