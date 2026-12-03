import { CFG } from './config'
import type { State } from './types'

export type Mate = 'pm' | 'designer' | 'qa'

/**
 * Who is running with the Engineer today. The PM is there from the start; the
 * others join one a day in the first week and stay for every week after.
 */
export function roster(s: State): Readonly<Record<Mate, boolean>> {
  const day = s.week > 1 ? CFG.daysPerWeek : s.day
  return day >= CFG.team.qa.day ? EVERYONE : day >= CFG.team.designer.day ? WITH_DESIGNER : PM_ONLY
}

// The team only ever grows, in this order, and the question is asked on every
// step: so the three possible answers are made once.
const PM_ONLY = Object.freeze({ pm: true, designer: false, qa: false })
const WITH_DESIGNER = Object.freeze({ pm: true, designer: true, qa: false })
const EVERYONE = Object.freeze({ pm: true, designer: true, qa: true })
