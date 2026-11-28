import { CFG } from './config'
import type { Entity, Kind, Lane, Lead, State } from './types'

const LANES: Lane[] = [-1, 0, 1]

/** Would touching this obstacle hurt, given who is in front? */
export function hurts(kind: Kind, lead: Lead): boolean {
  if (kind === 'bug') return lead === 'pm'
  if (kind === 'meeting') return lead === 'eng'
  return kind === 'chair' || kind === 'invite' || kind === 'crate'
}

/** The lane this thing will be in when it reaches the squad. */
export function arrivalLane(e: Entity): Lane {
  return e.to ?? e.lane
}

/**
 * The roadmap: the lane the PM would point at right now. It weighs what is
 * coming in each lane for whoever currently leads, and prefers not to move.
 * The PM already knows where a scuttling bug or a rolling chair will end up.
 */
export function bestLane(s: State): Lane {
  let best: Lane = s.lane
  let bestScore = -Infinity
  for (const lane of LANES) {
    let score = lane === s.lane ? 1.5 : -0.8 * Math.abs(lane - s.lane)
    for (const e of s.entities) {
      if (e.resolved || arrivalLane(e) !== lane || e.z < 2 || e.z > 28) continue
      const near = 1 / (1 + e.z * 0.08)
      if (e.kind === 'chai' || e.kind === 'token') score += 12 * near
      else if (e.kind === 'chair' || e.kind === 'invite') score -= 5 * near // needs a jump or slide
      else if (hurts(e.kind, s.lead)) score -= CFG.burnout[e.kind] * near
      else score += 6 * near // free points for the current lead
    }
    if (score > bestScore) {
      bestScore = score
      best = lane
    }
  }
  return best
}
