import { CFG } from './config'
import { arrivalLane, bestLane } from './roadmap'
import type { Command, Entity, State } from './types'

/**
 * A competent player in a few lines: follow the roadmap, put the right person
 * in front, jump chairs, slide invites, refuse asks, cut a tall stack down.
 * Used by the tests to prove a week is beatable, and by ?bot for watching.
 */
export function botCommands(s: State): Command[] {
  const out: Command[] = []
  if (s.phase !== 'running') return out

  const want = bestLane(s)
  const settled = Math.abs(s.x - s.lane * CFG.laneWidth) < 0.35
  if (want !== s.lane && settled) out.push(want < s.lane ? 'left' : 'right')

  const lane = out.length ? s.lane + (out[0] === 'left' ? -1 : 1) : s.lane
  let ahead: Entity | undefined
  for (const e of s.entities) {
    if (!e.resolved && e.z > 0 && arrivalLane(e) === lane && (!ahead || e.z < ahead.z)) ahead = e
  }
  if (ahead) {
    const eta = ahead.z / s.speed
    if (ahead.kind === 'chair' && eta < 0.3 && !s.airborne) out.push('jump')
    // In the air with an invite coming: slam down into a slide.
    if (ahead.kind === 'invite' && eta < 0.34 && s.sliding <= 0 && !s.slideQueued) out.push('slide')
    if (eta < 0.7 && s.swapCooldown <= 0) {
      if (ahead.kind === 'bug' && s.lead === 'pm') out.push('swap')
      if (ahead.kind === 'meeting' && s.lead === 'eng') out.push('swap')
    }
  }

  // Carry one box over the free weight at most: beyond that it costs more than it is worth.
  const tall = s.stack.boxes.length > CFG.load.free + 1
  if (s.ask && s.noCharges > 0 && !s.noHeld) out.push('noDown')
  else if (tall && s.noCharges > 0 && !s.noHeld && s.cutCooldown <= 0) out.push('noDown')
  else if (s.noHeld && (s.noSpent || !tall)) out.push('noUp')
  return out
}
