import { CFG, DAYS } from './config'
import { roster } from './team'
import type { Entity, Kind, Lane, ObstacleKind, State } from './types'

const LANES: Lane[] = [-1, 0, 1]
/** Seconds between the two halves of a jump-then-slide. Just longer than a jump. */
const COMBO_GAP = 0.72

/** Week 1 opens with one of each thing, alone, so the game teaches itself. */
const TUTORIAL: Array<Array<[Lane, Kind]>> = [
  [[0, 'chair']],
  [[0, 'invite']],
  [[0, 'bug']],
  [[0, 'meeting'], [1, 'token']],
  [[-1, 'bug'], [1, 'meeting']],
  [[0, 'crate'], [-1, 'chai']],
]

export const today = (s: State) => DAYS[s.day - 1]

/** 0 on Monday morning, rising through the week and again every week after. */
export function difficulty(s: State): number {
  return Math.min(1, 0.1 + (s.week - 1) * 0.45 + (s.day - 1) * 0.15 + (s.time / CFG.daySeconds) * 0.15)
}

const firstMonday = (s: State) => s.week === 1 && s.day === 1

function pick<T>(s: State, items: T[]): T {
  return items[Math.floor(s.rand() * items.length)]
}

function shuffled<T>(s: State, items: T[]): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(s.rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function obstacle(s: State): ObstacleKind {
  const mix = today(s).mix
  const kinds = Object.keys(mix) as ObstacleKind[]
  let roll = s.rand() * kinds.reduce((sum, k) => sum + mix[k], 0)
  for (const k of kinds) {
    roll -= mix[k]
    if (roll < 0) return k
  }
  return 'bug'
}

function add(s: State, kind: Kind, lane: Lane, z: number = CFG.spawnAhead): Entity {
  const e: Entity = { id: s.nextId++, kind, lane, z, resolved: false, x: lane }
  s.entities.push(e)
  return e
}

/**
 * Some bugs scuttle into the next lane and some chairs roll across, always into
 * a lane this row left empty. The move is over well before it reaches the squad.
 */
function maybeMove(s: State, e: Entity, free: Lane[], d: number): void {
  const base = e.kind === 'bug' ? 0.12 + 0.34 * d : e.kind === 'chair' ? 0.1 + 0.26 * d : 0
  const odds = base * today(s).moverBoost
  if (s.rand() >= odds) return
  const next = free.filter((l) => Math.abs(l - e.lane) === 1)
  if (!next.length) return
  e.to = pick(s, next)
  free.splice(free.indexOf(e.to), 1)
  if (e.kind === 'bug') {
    e.moveAt = roster(s).qa ? CFG.team.qa.scuttleAt : CFG.movers.scuttleAt
    e.moveTime = CFG.movers.scuttleTime
  } else {
    e.moveAt = CFG.movers.rollAt
    e.moveTime = CFG.movers.rollTime
  }
}

function spawnRow(s: State): void {
  if (firstMonday(s) && s.rowIndex < TUTORIAL.length) {
    for (const [lane, kind] of TUTORIAL[s.rowIndex]) add(s, kind, lane)
    return
  }

  const d = difficulty(s)
  const r = s.rand()

  if (d > 0.2 && r < 0.16) {
    // Role gate: every lane is blocked, and only the right lead gets through clean.
    const kinds = shuffled<Kind>(s, ['bug', 'meeting', 'crate'])
    LANES.forEach((lane, i) => add(s, kinds[i], lane))
    return
  }
  if (d > 0.12 && r < 0.27) {
    // A wall you have to jump or slide. Later on, one straight after the other.
    const first: Kind = s.rand() < 0.5 ? 'chair' : 'invite'
    LANES.forEach((lane) => add(s, first, lane))
    if (s.rand() < 0.2 + 0.4 * d) {
      const second: Kind = first === 'chair' ? 'invite' : 'chair'
      LANES.forEach((lane) => add(s, second, lane, CFG.spawnAhead + s.speed * COMBO_GAP))
      s.rowTimer += COMBO_GAP
    }
    return
  }

  const lanes = shuffled(s, LANES)
  const count = r < 0.3 + 0.45 * d ? 2 : 1
  const free = lanes.slice(count)
  const placed: Entity[] = []
  for (let i = 0; i < count; i++) placed.push(add(s, obstacle(s), lanes[i]))

  if (free.length && s.rand() < 0.36) {
    // Chai is the common pickup. Tokens are rare, and rarer still when burnout is high.
    const tokenOdds = s.noCharges >= CFG.no.max ? 0 : s.burnout > 45 ? CFG.no.tokenChance * 0.5 : CFG.no.tokenChance
    add(s, s.rand() < tokenOdds ? 'token' : 'chai', free.shift()!)
  }
  for (const e of placed) maybeMove(s, e, free, d)

  // Jump, then slide straight away, in the same lane.
  const chair = placed.find((e) => e.kind === 'chair' && e.to === undefined)
  if (chair && s.rand() < 0.1 + 0.3 * d) add(s, 'invite', chair.lane, CFG.spawnAhead + s.speed * COMBO_GAP)
}

export function spawnRows(s: State, dt: number): void {
  if (!s.spawning) return
  // Leave the last stretch before the finish empty.
  if (s.time > CFG.daySeconds - 3.5) return
  s.rowTimer -= dt
  if (s.rowTimer > 0) return

  const d = difficulty(s)
  const tutorial = firstMonday(s) && s.rowIndex < TUTORIAL.length
  s.rowTimer += tutorial ? 1.8 : CFG.rowIntervalStart + (CFG.rowIntervalMin - CFG.rowIntervalStart) * d
  spawnRow(s)
  s.rowIndex++
}

/** Slide scuttling bugs and rolling chairs across to their new lane. */
export function stepMovers(s: State, dt: number): void {
  for (const e of s.entities) {
    if (e.to === undefined || e.resolved) continue
    if (!e.moving) {
      if (e.z > e.moveAt!) continue
      e.moving = true
      s.events.push({ type: 'scuttle', id: e.id, to: e.to })
    }
    const dir = e.to > e.x ? 1 : -1
    e.x += (dir * dt) / e.moveTime!
    if ((e.to - e.x) * dir <= 0) {
      e.x = e.to
      e.lane = e.to
      e.to = undefined
      e.moving = false
    } else {
      e.lane = Math.round(e.x) as Lane
    }
  }
}
