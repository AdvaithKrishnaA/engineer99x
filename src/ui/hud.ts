import { CFG, DAYS } from '../sim/config'
import { comboMultiplier, load } from '../sim/sim'
import type { GameEvent, Kind, State } from '../sim/types'
import type { Best } from '../storage'
import { Guide, TEAM, introFor } from './guide'
import { summarise } from './summary'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const touch = window.matchMedia('(pointer: coarse)').matches
/** Kept up to date by the browser, so nothing has to measure the window while playing. */
const narrow = window.matchMedia('(max-width: 559px)')
const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

/**
 * Play a short one-off animation. Unlike re-adding a CSS class, this needs no
 * forced re-layout in the middle of a frame to make it start again.
 */
function play(el: HTMLElement, frames: Keyframe[], ms: number): void {
  if (!calm.matches) el.animate(frames, { duration: ms, easing: 'ease-out' })
}

const TIPS: Record<Kind, string> = {
  chair: touch ? 'Chair ahead. Swipe up to jump.' : 'Chair ahead. Jump with ↑.',
  invite: touch ? 'Calendar invites. Swipe down to slide under.' : 'Calendar invites. Slide under with ↓.',
  bug: 'A bug. Free points while the Engineer is in front.',
  meeting: touch ? 'A standup. Tap Swap so the PM leads, or dodge.' : 'A standup. Press Shift so the PM leads, or dodge.',
  crate: 'Tech debt. Nobody can clear it. Go around.',
  chai: 'Chai! Grab it to cool burnout.',
  token: 'A green token gives one No back.',
}

const HIT: Record<string, string> = {
  meeting: 'Stuck in a standup',
  bug: 'The bug bit the PM',
  chair: 'Tripped on a chair',
  invite: 'Accepted the invite',
  crate: 'Hit tech debt',
}

export type Screen = 'title' | 'paused' | 'end' | null

export class Hud {
  private hud = $('hud')
  private overlay = $('overlay')
  private screens = { title: $('title'), paused: $('paused'), end: $('end') }
  private toasts = $('toasts')
  private tip = $('tip')
  private ask = $('ask')
  private no = $('no')
  private swap = $('swap')
  private flash = $('flash')
  private pips = Array.from(this.no.querySelectorAll<HTMLElement>('.pad-top i'))
  private week = Array.from(document.querySelectorAll<HTMLElement>('#week i'))
  private dayCard = $('dayCard')
  /** The parts of the HUD that are rewritten while playing, looked up once. */
  private el = {
    progress: $('progress'),
    dayMeter: $('dayMeter'),
    burn: $('burn'),
    burnMeter: $('burnMeter'),
    burnGauge: $('burnMeter').parentElement!,
    dayLabel: $('dayLabel'),
    dayTime: $('dayTime'),
    score: $('score'),
    combo: $('combo'),
    lead: $('lead'),
    leadChip: $('leadChip'),
    taskCount: $('taskCount'),
    tasksChip: $('tasksChip'),
  }
  private shown = new Map<string, string | number | boolean>()
  private scoreIn = 0
  private guide: Guide
  private art: Record<string, string> = {}
  private rolling = 0
  private tipTimer = 0
  private cardTimer = 0
  private askTaught = false
  screen: Screen = 'title'

  constructor(on: Record<'start' | 'resume' | 'next' | 'pause', () => void>) {
    this.guide = new Guide(on.start)
    this.overlay.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
      if (act === 'start' || act === 'resume' || act === 'next') on[act]()
    })
    $('pause').addEventListener('click', on.pause)
  }

  show(screen: Screen, s?: State, best?: Best): void {
    this.screen = screen
    this.overlay.classList.toggle('off', screen === null)
    // While a menu is up, the in-game cards and messages step aside.
    document.body.classList.toggle('menu', screen !== null)
    this.hud.hidden = screen === 'title'
    for (const [name, el] of Object.entries(this.screens)) el.hidden = name !== screen
    // The best run has its own small card under the title sheet.
    if (screen === 'title' && best && best.score > 0) $('best').textContent = `${best.score.toLocaleString()} · week ${best.week}`
    $('bestBox').hidden = screen !== 'title' || !$('best').textContent
    // Keyboard focus follows the screen: onto its main button, or back to the game.
    if (screen === null) (document.activeElement as HTMLElement | null)?.blur()
    else this.mainButton()?.focus({ preventScroll: true })
    if (screen === 'end' && s) this.fillEnd(s, best)
    // A pause leaves the day card and any ask as they are (the stylesheet hides
    // them behind the menu), so resuming finds them where they were.
    if (screen !== null && screen !== 'paused') {
      this.dayCard.hidden = true
      this.ask.hidden = true
      this.no.classList.remove('urgent')
    }
  }

  /** The highlighted button of whichever menu is showing: what Enter presses. */
  mainButton(): HTMLButtonElement | undefined {
    if (!this.screen) return undefined
    const all = this.screens[this.screen].querySelectorAll<HTMLButtonElement>('.primary')
    return Array.from(all).find((b) => b.offsetParent !== null && !b.disabled)
  }

  private fillEnd(s: State, best?: Best): void {
    const n = summarise(s)
    $('end').classList.toggle('out', !n.shipped)
    $('endTitle').textContent = n.title
    $('endVer').textContent = n.version
    ;($('endArt') as HTMLImageElement).src = this.art[n.art] ?? ''

    const days = $('endDays')
    days.setAttribute('aria-label', n.reached)
    Array.from(days.children).forEach((el, i) => {
      el.classList.toggle('done', i < n.daysDone)
      el.classList.toggle('out', !n.shipped && i === n.daysDone)
    })

    // Four pictures with a number each, in place of a list to read.
    $('endStats').replaceChildren(
      ...n.stats.map((st) => {
        const li = document.createElement('li')
        li.classList.toggle('zero', st.n === 0)
        const img = document.createElement('img')
        img.src = this.art[st.art] ?? ''
        img.alt = ''
        const num = document.createElement('b')
        num.textContent = String(st.n)
        const label = document.createElement('span')
        label.textContent = st.label
        li.append(img, num, label)
        return li
      }),
    )
    const extras = $('endExtras')
    extras.replaceChildren(
      ...n.extras.map((text) => {
        const tag = document.createElement('span')
        tag.textContent = text
        return tag
      }),
      Object.assign(document.createElement('q'), { textContent: n.quip }),
    )

    const score = Math.floor(s.score)
    const fresh = score > 0 && (!best || score > best.score)
    const bestEl = $('endBest')
    bestEl.textContent = fresh ? 'New best' : best ? `Best ${best.score.toLocaleString()}` : ''
    bestEl.classList.toggle('fresh', fresh)
    this.countUp($('endScore'), score)

    const next = $('endNext')
    next.hidden = !n.shipped
    next.textContent = `Week ${s.week + 1}, faster`
    // Whichever button is highlighted is what Enter triggers.
    $('end').querySelectorAll<HTMLElement>('.actions button').forEach((b) => b.classList.remove('primary'))
    ;(n.shipped ? next : $('end').querySelector<HTMLElement>('[data-act="start"]')!).classList.add('primary')
  }

  /** Roll a number up to its value. Anyone who asked for less motion gets it at once. */
  private countUp(el: HTMLElement, to: number): void {
    cancelAnimationFrame(this.rolling)
    el.setAttribute('aria-label', to.toLocaleString())
    if (to === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = to.toLocaleString()
      return
    }
    const began = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - began) / 900)
      el.textContent = Math.round(to * (1 - Math.pow(1 - t, 3))).toLocaleString()
      if (t < 1) this.rolling = requestAnimationFrame(tick)
    }
    el.textContent = '0'
    this.rolling = requestAnimationFrame(tick)
  }

  /** The pictures are rendered and the first frame is up: the game can be started. */
  ready(art: Record<string, string>): void {
    this.art = art
    this.guide.loaded(art)
  }

  /** The player has started a run, so they have seen the instructions. */
  started(): void {
    this.guide.markSeen()
  }

  private fillDay(index: number, week: number, done: string): number {
    const day = DAYS[index]
    const intro = introFor(week, index)
    // Monday of a later week: the whole team side by side instead of an introduction.
    const together = week > 1 && index === 0
    $('dayTeam').hidden = !together
    if (together) {
      $('teamList').replaceChildren(
        ...TEAM.map((mate) => {
          const li = document.createElement('li')
          const img = document.createElement('img')
          img.src = this.art[mate.art] ?? ''
          img.alt = ''
          li.append(img, mate.name)
          return li
        }),
      )
    }
    $('dayDone').textContent = done
    $('dayName').textContent = day.name
    $('dayTitle').textContent = day.title
    $('dayQuote').textContent = `\u201C${day.quote}\u201D`
    $('dayBrief').textContent = together ? 'Monday again, only faster.' : day.brief
    $('dayIntro').hidden = !intro
    if (intro) {
      ;($('introArt') as HTMLImageElement).src = this.art[intro.art] ?? ''
      $('introLabel').textContent = intro.label
      $('introName').textContent = intro.name
      $('introDoes').textContent = intro.does
      $('introSays').textContent = `\u201C${intro.says}\u201D`
    }
    // Restart the entrance animation.
    this.dayCard.hidden = true
    void this.dayCard.offsetWidth
    this.dayCard.hidden = false
    this.tip.hidden = true
    this.ask.hidden = true
    this.no.classList.remove('urgent')
    // A day with someone to meet stays up longer.
    return intro ? 5 : together ? 4.2 : 3.4
  }

  /**
   * The card between days: what just finished, what tomorrow is like, and who
   * joins. Returns how many seconds it should stay up.
   */
  showDay(s: State): number {
    const tasks = s.stack.boxes.length
    this.cardTimer = 0
    return this.fillDay(s.day, s.week, `${DAYS[s.day - 1].name} done · ${tasks} ${tasks === 1 ? 'task' : 'tasks'} on the stack`)
  }

  /** The same card for the day that is just starting. It clears itself while you play. */
  introduce(s: State): void {
    this.cardTimer = this.fillDay(s.day - 1, s.week, `Week ${s.week}`) - 0.6
  }

  hideDay(): void {
    this.dayCard.hidden = true
    this.cardTimer = 0
  }

  private toast(text: string, tone: '' | 'good' | 'bad' | 'loud' = ''): void {
    const el = document.createElement('div')
    el.className = `toast ${tone}`
    el.textContent = text
    this.toasts.prepend(el)
    while (this.toasts.children.length > 3) this.toasts.lastElementChild!.remove()
    // Timed rather than tied to the animation, which is switched off for reduced motion.
    window.setTimeout(() => el.remove(), 1400)
  }

  private hint(text: string, seconds = 3.2): void {
    this.tip.textContent = text
    this.tip.hidden = false
    this.tipTimer = seconds
  }

  handle(events: GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'hint':
          this.hint(TIPS[e.kind])
          break
        case 'squash':
          this.toast('Squashed', 'good')
          break
        case 'pop':
          this.toast('Moved to async.', 'good')
          break
        case 'hit':
          this.toast(`${HIT[e.kind]}  +${e.amount}`, 'bad')
          play(this.flash, [{ opacity: 0.9 }, { opacity: 0 }], 450)
          break
        case 'pickup':
          this.toast(e.kind === 'chai' ? 'Chai' : '+1 No', 'good')
          break
        case 'askStart':
          this.ask.hidden = false
          this.ask.className = e.side < 0 ? 'left' : 'right'
          $('askSays').textContent = e.from === 'ceo' ? 'What if it also did AI?' : 'One small ask!'
          $('askHow').textContent = e.from === 'ceo' ? 'The CEO. Two tasks. Say no!' : 'Say no before it lands'
          this.no.classList.add('urgent')
          if (!this.askTaught) {
            this.askTaught = true
            this.hint(touch ? 'An extra task is coming. Tap NO to refuse it.' : 'An extra task is coming. Press Enter to say no.', 4)
          }
          break
        case 'askBlocked':
          this.ask.hidden = true
          this.no.classList.remove('urgent')
          this.toast('Not this sprint.', 'loud')
          break
        case 'askLanded':
          this.ask.hidden = true
          this.no.classList.remove('urgent')
          this.toast(e.tasks > 1 ? `+${e.tasks} tasks` : '+1 task', 'bad')
          break
        case 'noEmpty':
          this.toast('No more NOs left', 'bad')
          break
        case 'topple':
          this.toast('Dropped a task', 'bad')
          break
        case 'heavy':
          this.hint(touch ? 'Too many tasks. Burnout climbs and you jump lower. Hold NO to cut one. It costs a NO.' : 'Too many tasks. Burnout climbs and you jump lower. Hold Enter to cut one. It costs a NO.', 5.5)
          break
        case 'regen':
          this.toast('+1 No', 'good')
          break
        case 'combo': {
          this.toast(`Combo x${e.mult}`, 'loud')
          play(this.el.combo, [{ transform: 'scale(1.7)' }, { transform: 'none' }], 350)
          break
        }
        case 'cut':
          this.toast('Cut. That one is v2.', 'loud')
          break
        case 'swap':
          this.toast(e.lead === 'pm' ? 'PM in front' : 'Engineer in front')
          break
      }
    }
  }

  /**
   * Has this part of the HUD changed since it was last written? The HUD is
   * refreshed every frame, and on most frames almost nothing has moved, so each
   * value is remembered and the page is only touched when one is different.
   */
  private changed(part: string, value: string | number | boolean): boolean {
    if (this.shown.get(part) === value) return false
    this.shown.set(part, value)
    return true
  }

  sync(s: State, dt: number): void {
    if (this.tipTimer > 0) {
      this.tipTimer -= dt
      if (this.tipTimer <= 0) this.tip.hidden = true
    }
    if (this.cardTimer > 0 && this.screen === null) {
      this.cardTimer -= dt
      if (this.cardTimer <= 0) this.dayCard.hidden = true
    }
    const el = this.el

    // The two bars, in steps of a fifth of a percent: finer than a pixel.
    const dayPct = Math.round(Math.min(100, (s.time / CFG.daySeconds) * 100) * 5) / 5
    if (this.changed('day', dayPct)) el.progress.style.transform = `scaleX(${dayPct / 100})`
    // Screen readers are told in steps of five, not on every small move.
    const dayNow = Math.round(dayPct / 5) * 5
    if (this.changed('dayNow', dayNow)) el.dayMeter.setAttribute('aria-valuenow', String(dayNow))
    const burnPct = Math.round(s.burnout * 5) / 5
    if (this.changed('burn', burnPct)) el.burn.style.transform = `scaleX(${burnPct / 100})`
    const burnNow = Math.round(s.burnout / 5) * 5
    if (this.changed('burnNow', burnNow)) el.burnMeter.setAttribute('aria-valuenow', String(burnNow))
    if (this.changed('burnHigh', s.burnout >= 70)) el.burnGauge.classList.toggle('high', s.burnout >= 70)

    // The gauges are narrow on phones, so the day shortens to fit under its bar.
    const day = DAYS[s.day - 1].name
    const label = `${s.week > 1 ? `W${s.week} ` : ''}${narrow.matches ? day.slice(0, 3) : day}`
    if (this.changed('dayLabel', label)) el.dayLabel.textContent = label
    const left = Math.floor(Math.max(0, CFG.daySeconds - s.time))
    if (this.changed('clock', left)) el.dayTime.textContent = ` \u00B7 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
    if (this.changed('weekDay', s.day)) {
      this.week.forEach((dot, i) => {
        dot.classList.toggle('done', i < s.day - 1)
        dot.classList.toggle('now', i === s.day - 1)
      })
    }

    // The score climbs with every metre, so it is rewritten ten times a second,
    // not sixty. Never wider than five figures, so it cannot push its neighbours about.
    this.scoreIn -= dt
    const score = Math.floor(s.score)
    if (this.scoreIn <= 0 && this.changed('score', score)) {
      this.scoreIn = 0.1
      el.score.textContent = score < 100000 ? String(score) : `${Math.floor(score / 1000)}k`
    }
    const mult = comboMultiplier(s)
    if (this.changed('combo', mult)) {
      el.combo.hidden = mult < 2
      el.combo.textContent = `x${mult}`
    }

    if (this.changed('lead', s.lead)) {
      const pm = s.lead === 'pm'
      el.lead.textContent = pm ? 'PM' : 'Engineer'
      el.leadChip.classList.toggle('pm', pm)
      this.swap.classList.toggle('pm', pm)
      this.swap.setAttribute('aria-label', `Swap who leads. ${pm ? 'PM' : 'Engineer'} in front`)
    }

    // Just the count. The chip turns red while the stack is heavy.
    const tasks = s.stack.boxes.length
    if (this.changed('tasks', tasks)) {
      el.taskCount.textContent = String(tasks)
      el.tasksChip.classList.toggle('heavy', load(s) > 0)
    }

    if (this.changed('no', s.noCharges)) {
      this.pips.forEach((p, i) => p.classList.toggle('on', i < s.noCharges))
      this.no.classList.toggle('empty', s.noCharges === 0)
      this.no.setAttribute('aria-label', `Say no. ${s.noCharges} of ${CFG.no.max} left`)
    }
  }
}
