import { CFG } from './config'
import type { State } from './types'

export type Mate = 'pm' | 'designer' | 'qa'

/**
 * Who is running with the Engineer today. The PM is there from the start; the
 * others join one a day in the first week and stay for every week after.
 */
export function roster(s: State): Record<Mate, boolean> {
  const day = s.week > 1 ? CFG.daysPerWeek : s.day
  return {
    pm: true,
    designer: day >= CFG.team.designer.day,
    qa: day >= CFG.team.qa.day,
  }
}
