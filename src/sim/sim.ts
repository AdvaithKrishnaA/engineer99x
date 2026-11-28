import { CFG } from './config'
import { mulberry32 } from './rng'
import { spawnRows, stepMovers, difficulty, today } from './spawner'
import { cutTop, kick, stepStack } from './stack'
import { roster } from './team'
import type { Command, Entity, GameEvent, Lane, ObstacleKind, State } from './types'

const clampLane = (n: number): Lane => (n < 0 ? -1 : n > 0 ? 1 : 0) as Lane

export function createState(seed = 1): State {
  return {
    rand: mulberry32(seed),
    phase: 'ready',
    time: 0,
    day: 1,
    week: 1,
    distance: 0,
    speed: CFG.baseSpeed,
    lane: 0,
    x: 0,
    vx: 0,
    y: 0,
    vy: 0,
    airborne: false,
    sliding: 0,
    slideQueued: false,
    lead: 'eng',
    swapCooldown: 0,
    burnout: 0,
    invuln: 0,
    stagger: 0,
    score: 0,
    streak: 0,
    noCharges: CFG.no.max,
    noHeld: false,
    noHoldT: 0,
    noSpent: false,
    cutCooldown: 0,
    noRegenT: 0,
    warnedHeavy: false,
    stack: { boxes: Array(CFG.stack.start).fill('mvp'), theta: 0, omega: 0, toppleCooldown: 0 },
    entities: [],
    nextId: 1,
    spawning: true,
    rowTimer: 2.6,
    rowIndex: 0,
    ask: null,
    askTimer: CFG.ask.firstAt,
    askSide: 1,
    stats: {
      bugsSquashed: 0,
      meetingsPopped: 0,
      meetingsSat: 0,
      asksDeclined: 0,
      asksLanded: 0,
      boxesDropped: 0,
      boxesCut: 0,
      hits: 0,
      peakStack: CFG.stack.start,
      chai: 0,
      bestCombo: 1,
    },
    hinted: new Set(),
    events: [],
  }
}

export function startRun(s: State): void {
  s.phase = 'running'
}

function freshMorning(s: State, recovery: number): void {
  s.time = 0
  s.phase = 'running'
  s.entities = []
  s.ask = null
  s.askTimer = CFG.ask.laterAt
  s.rowTimer = 2
  s.rowIndex = 0
  s.burnout = Math.max(0, s.burnout - recovery)
  s.invuln = 0
  s.stagger = 0
  s.sliding = 0
  s.noHeld = false
}

/** The next morning. The stack, the score and most of the burnout come along. */
export function nextDay(s: State): void {
  if (s.phase !== 'dayEnd') return
  s.day++
  freshMorning(s, CFG.burnout.overnightRecovery)
}

/** Monday again, faster. This is the endless mode. */
export function nextWeek(s: State): void {
  s.week++
  s.day = 1
  freshMorning(s, CFG.burnout.weekendRecovery)
}

/** How many boxes the stack is over the weight it can carry for free. */
export function load(s: State): number {
  return Math.max(0, s.stack.boxes.length - CFG.load.free)
}

/** Score multiplier from a run of clean plays. A hit or a dropped box resets it. */
export function comboMultiplier(s: State): number {
  return 1 + Math.min(CFG.combo.max - 1, Math.floor(s.streak / CFG.combo.every))
}

function reward(s: State, points: number): void {
  const before = comboMultiplier(s)
  s.score += points * before
  s.streak++
  const after = comboMultiplier(s)
  if (after > before) {
    s.stats.bestCombo = Math.max(s.stats.bestCombo, after)
    s.events.push({ type: 'combo', mult: after })
  }
}

export function command(s: State, c: Command): void {
  if (s.phase !== 'running') return
  switch (c) {
    case 'left':
    case 'right': {
      const dir = c === 'left' ? -1 : 1
      const next = clampLane(s.lane + dir)
      if (next === s.lane) return
      s.lane = next
      // The stack lags behind the move, so it leans the other way.
      kick(s, -dir * CFG.stack.laneKick)
      return
    }
    case 'jump':
      if (s.airborne) return
      s.sliding = 0
      // A heavy stack takes some spring out of the jump.
      s.vy = CFG.jumpVel * Math.max(CFG.load.minJump, 1 - CFG.load.jumpLossPerBox * load(s))
      s.airborne = true
      kick(s, (s.rand() < 0.5 ? -1 : 1) * CFG.stack.jumpKick)
      s.events.push({ type: 'jump' })
      return
    case 'slide':
      if (s.airborne) {
        // Slam down, then slide on landing.
        s.vy = Math.min(s.vy, -16)
        s.slideQueued = true
      } else if (s.sliding <= 0) {
        s.sliding = CFG.slideTime
        s.events.push({ type: 'slide' })
      }
      return
    case 'swap':
      if (s.swapCooldown > 0) return
      s.lead = s.lead === 'eng' ? 'pm' : 'eng'
      s.swapCooldown = CFG.swapCooldown
      s.events.push({ type: 'swap', lead: s.lead })
      return
    case 'noDown':
      if (s.noHeld) return
      s.noHeld = true
      s.noHoldT = 0
      s.noSpent = false
      if (s.ask) {
        if (s.noCharges > 0) {
          s.noCharges--
          s.stats.asksDeclined++
          reward(s, CFG.score.block)
          s.events.push({ type: 'askBlocked', side: s.ask.side, id: s.ask.id })
          s.ask = null
          scheduleAsk(s)
        } else {
          s.events.push({ type: 'noEmpty' })
        }
        s.noSpent = true
      }
      return
    case 'noUp':
      s.noHeld = false
      s.noHoldT = 0
      return
  }
}

function scheduleAsk(s: State): void {
  const d = difficulty(s)
  const base = (CFG.ask.intervalStart + (CFG.ask.intervalMin - CFG.ask.intervalStart) * d) * today(s).askPace
  s.askTimer = base * (0.85 + s.rand() * 0.3)
}

function hit(s: State, e: Entity, kind: ObstacleKind): void {
  const team = roster(s)
  const amount = kind === 'bug' && team.qa ? CFG.team.qa.bugBurnout : CFG.burnout[kind]
  s.burnout += amount
  s.invuln = CFG.invulnAfterHit
  s.stagger = CFG.staggerTime
  s.streak = 0
  s.stats.hits++
  if (kind === 'meeting') s.stats.meetingsSat++
  kick(s, (s.rand() < 0.5 ? -1 : 1) * CFG.stack.hitKick)
  s.events.push({ type: 'hit', kind, lane: e.lane, id: e.id, amount })
}

function resolve(s: State, e: Entity): void {
  e.resolved = true
  const ev = { kind: e.kind, lane: e.lane, id: e.id }
  switch (e.kind) {
    case 'chai':
      s.burnout = Math.max(0, s.burnout + CFG.burnout.chai)
      s.stats.chai++
      s.events.push({ type: 'pickup', ...ev, kind: 'chai' })
      return
    case 'token':
      s.noCharges = Math.min(CFG.no.max, s.noCharges + 1)
      reward(s, CFG.score.token)
      s.events.push({ type: 'pickup', ...ev, kind: 'token' })
      return
    case 'bug':
      if (s.y > 0.9) return // jumped clean over it
      if (s.lead === 'eng') {
        s.stats.bugsSquashed++
        reward(s, CFG.score.squash)
        s.events.push({ type: 'squash', ...ev })
      } else if (s.invuln <= 0) hit(s, e, 'bug')
      return
    case 'meeting':
      if (s.lead === 'pm') {
        s.stats.meetingsPopped++
        s.burnout = Math.max(0, s.burnout + CFG.burnout.pop)
        reward(s, CFG.score.pop)
        s.events.push({ type: 'pop', ...ev })
      } else if (s.invuln <= 0) hit(s, e, 'meeting')
      return
    case 'chair':
      if (s.y > 0.7) {
        reward(s, CFG.score.clear)
        s.events.push({ type: 'clear', ...ev })
      } else if (s.invuln <= 0) hit(s, e, 'chair')
      return
    case 'invite':
      if (s.sliding > 0) {
        reward(s, CFG.score.clear)
        s.events.push({ type: 'clear', ...ev })
      } else if (s.invuln <= 0) hit(s, e, 'invite')
      return
    case 'crate':
      if (s.invuln <= 0) hit(s, e, 'crate')
      return
  }
}

function stepAsk(s: State, dt: number): void {
  if (!s.ask) {
    if (s.time > CFG.daySeconds - 5) return
    s.askTimer -= dt
    if (s.askTimer <= 0) {
      s.askSide = s.rand() < 0.5 ? -1 : 1
      const warn = CFG.ask.warn + (s.lead === 'pm' ? CFG.ask.warnBonusPmLeads : 0)
      const ceo = s.day >= CFG.ceo.day && s.rand() < CFG.ceo.chance
      s.ask = { id: s.nextId++, side: s.askSide, phase: 'warn', t: 0, warn, from: ceo ? 'ceo' : 'vp', tasks: ceo ? CFG.ceo.tasks : 1 }
      s.events.push({ type: 'askStart', side: s.askSide, id: s.ask.id, from: s.ask.from })
    }
    return
  }
  const a = s.ask
  a.t += dt
  if (a.phase === 'warn' && a.t >= a.warn) {
    a.phase = 'fly'
    a.t = 0
    s.events.push({ type: 'askThrown', side: a.side, id: a.id })
  } else if (a.phase === 'fly' && a.t >= CFG.ask.fly) {
    for (let i = 0; i < a.tasks; i++) s.stack.boxes.push('ask')
    s.stats.asksLanded += a.tasks
    s.stats.peakStack = Math.max(s.stats.peakStack, s.stack.boxes.length)
    // It arrives from the stakeholder's side and shoves the stack away from it.
    kick(s, -a.side * (a.from === 'ceo' ? CFG.ceo.kick : CFG.stack.askKick))
    s.events.push({ type: 'askLanded', side: a.side, id: a.id, tasks: a.tasks })
    if (s.stack.boxes.length > CFG.stack.max) s.stack.theta = -a.side * (CFG.stack.toppleAngle + 0.01)
    s.ask = null
    scheduleAsk(s)
  }
}

/** Advance the game by dt seconds. Returns what happened, for sound and effects. */
export function step(s: State, dt: number): GameEvent[] {
  if (s.phase !== 'running') {
    const out = s.events
    s.events = []
    return out
  }

  s.time += dt
  s.speed = Math.min(CFG.maxSpeed, CFG.baseSpeed + (s.week - 1) * CFG.speedPerWeek + (s.day - 1) * CFG.speedPerDay + s.time * CFG.speedRamp)
  s.stagger = Math.max(0, s.stagger - dt)
  // A stumble costs ground: the world slows, then picks back up.
  const pace = s.speed * (1 - CFG.staggerSlow * (s.stagger / CFG.staggerTime))
  s.distance += pace * dt
  s.score += pace * dt * CFG.score.perMetre
  s.swapCooldown = Math.max(0, s.swapCooldown - dt)
  s.invuln = Math.max(0, s.invuln - dt)
  s.cutCooldown = Math.max(0, s.cutCooldown - dt)

  // Political capital grows back, faster with the PM out in front.
  if (s.noCharges < CFG.no.max) {
    s.noRegenT += dt * (s.lead === 'pm' ? CFG.no.regenBoostPmLeads : 1)
    if (s.noRegenT >= CFG.no.regenSeconds) {
      s.noRegenT = 0
      s.noCharges++
      s.events.push({ type: 'regen' })
    }
  } else {
    s.noRegenT = 0
  }

  // Sideways: a critically damped spring toward the lane centre.
  const target = s.lane * CFG.laneWidth
  const ax = CFG.laneSpring * (target - s.x) - 2 * Math.sqrt(CFG.laneSpring) * s.vx
  s.vx += ax * dt
  s.x += s.vx * dt

  // Up and down.
  if (s.airborne) {
    s.vy -= CFG.gravity * dt
    s.y += s.vy * dt
    if (s.y <= 0) {
      s.y = 0
      s.vy = 0
      s.airborne = false
      kick(s, (s.rand() < 0.5 ? -1 : 1) * CFG.stack.landKick)
      s.events.push({ type: 'land' })
      if (s.slideQueued) {
        s.slideQueued = false
        s.sliding = CFG.slideTime
        s.events.push({ type: 'slide' })
      }
    }
  }
  s.sliding = Math.max(0, s.sliding - dt)

  // Holding No with nothing to refuse cuts the top task.
  if (s.noHeld && !s.noSpent) {
    s.noHoldT += dt
    if (s.noHoldT >= CFG.no.holdToCut && s.cutCooldown <= 0) {
      s.noSpent = true
      // Cutting a task is still saying no: it costs a charge, and needs one.
      if (s.noCharges <= 0) {
        s.events.push({ type: 'noEmpty' })
      } else if (cutTop(s)) {
        s.noCharges--
        s.cutCooldown = CFG.no.cutCooldown
      }
    }
  }

  spawnRows(s, dt)
  stepMovers(s, dt)

  const here = clampLane(Math.round(s.x / CFG.laneWidth))
  for (const e of s.entities) {
    e.z -= pace * dt
    if (!s.hinted.has(e.kind) && e.z < 34) {
      s.hinted.add(e.kind)
      s.events.push({ type: 'hint', kind: e.kind })
    }
    if (!e.resolved && e.lane === here && Math.abs(e.z) <= CFG.hitZ) resolve(s, e)
  }
  if (s.entities.length && s.entities[0].z < -14) s.entities = s.entities.filter((e) => e.z >= -14)

  stepAsk(s, dt)
  stepStack(s, dt)

  // Check before recovery, so a hit that lands exactly on 100 still counts.
  if (s.burnout >= 100) {
    s.burnout = 100
    s.phase = 'burnout'
    s.events.push({ type: 'burnout' })
  } else if (s.time >= CFG.daySeconds) {
    if (s.day < CFG.daysPerWeek) {
      s.phase = 'dayEnd'
      s.entities = []
      s.ask = null
      s.events.push({ type: 'dayEnd', day: s.day })
    } else {
      s.phase = 'finished'
      s.events.push({ type: 'finish' })
    }
  } else {
    // Recovery, less whatever the weight of the stack is costing.
    const weight = load(s)
    if (weight > 0 && !s.warnedHeavy) {
      s.warnedHeavy = true
      s.events.push({ type: 'heavy' })
    }
    const recovery = CFG.burnout.decayPerSec * today(s).burnoutDecay
    const change = weight * CFG.load.burnoutPerBox - recovery
    s.burnout = Math.max(0, s.burnout + change * dt)
  }

  const out = s.events
  s.events = []
  return out
}
