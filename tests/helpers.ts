import { command, createState, startRun, step } from '../src/sim/sim'
import type { Command, GameEvent, Kind, Lane, State } from '../src/sim/types'

/** The fixed step the game itself runs at. */
export const DT = 1 / 120

/** A running game with the random spawner and asks switched off. */
export function lab(): State {
  const s = createState(7)
  startRun(s)
  s.spawning = false
  s.askTimer = 1e9
  return s
}

/** Place one thing on the track, `z` metres ahead. */
export function put(s: State, kind: Kind, lane: Lane = 0, z = 6): void {
  s.entities.push({ id: s.nextId++, kind, lane, z, resolved: false, x: lane })
}

/** Play for a while, optionally sending commands each step. Returns everything that happened. */
export function run(s: State, seconds: number, each?: (s: State) => Command[] | void): GameEvent[] {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds; t += DT) {
    const cmds = each?.(s)
    if (cmds) for (const c of cmds) command(s, c)
    events.push(...step(s, DT))
  }
  return events
}
