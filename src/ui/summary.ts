import { DAYS } from '../sim/config'
import type { State } from '../sim/types'

/** One picture tile on the end screen: a picture, a big number, one word. */
export interface Stat {
  art: string
  n: number
  label: string
}

export interface Summary {
  shipped: boolean
  title: string
  /** The small line above the title: a version, or an auto-reply stamp. */
  version: string
  /** Which picture of the Engineer sits beside the score. */
  art: string
  /** Days finished. On a burnout the next one is the day it happened. */
  daysDone: number
  /** The same thing in words, for screen readers. */
  reached: string
  stats: Stat[]
  /** What it cost, as a few short tags. Only the ones that happened. */
  extras: string[]
  /** One line of sign-off. */
  quip: string
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

/** The end screen, drawn from what the player actually did: mostly pictures and numbers. */
export function summarise(s: State): Summary {
  const st = s.stats
  const shipped = s.phase === 'finished'
  const planned = s.stack.boxes.filter((b) => b === 'mvp').length
  const week = s.week > 1 ? `Week ${s.week} · ` : ''
  const day = DAYS[s.day - 1].name

  const extras: string[] = []
  if (st.bestCombo > 1) extras.push(`x${st.bestCombo} combo`)
  if (st.boxesDropped) extras.push(`${st.boxesDropped} dropped`)
  if (st.boxesCut) extras.push(`${st.boxesCut} cut`)
  if (st.meetingsSat) extras.push(`${st.meetingsSat} sat through`)

  return {
    shipped,
    title: !shipped ? 'Out of office' : planned === 3 ? 'Shipped' : planned === 0 ? 'Shipped, technically' : 'Shipped, mostly',
    version: shipped ? `${week}v1.${s.week - 1}.0 · Friday 16:59` : `${week}Auto-reply · ${day} ${clock(9 * 60 + (s.time / 55) * 8 * 60)}`,
    art: shipped ? 'eng' : 'engHeavy',
    daysDone: shipped ? DAYS.length : s.day - 1,
    reached: shipped ? 'All five days done' : `Burned out on ${day}`,
    stats: [
      { art: 'tasks', n: s.stack.boxes.length, label: shipped ? 'shipped' : 'unshipped' },
      { art: 'bug', n: st.bugsSquashed, label: 'squashed' },
      { art: 'meeting', n: st.meetingsPopped, label: 'cancelled' },
      { art: 'vp', n: st.asksDeclined, label: 'refused' },
    ],
    extras,
    quip: shipped ? 'Known issues: yes.' : 'For anything urgent, please do not.',
  }
}
