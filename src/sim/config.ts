/** Every tuning number in one place. Distances in metres, time in seconds. */
export const CFG = {
  laneWidth: 2.2,
  laneSpring: 220, // how hard the squad snaps to its lane

  baseSpeed: 12,
  speedPerWeek: 1.5,
  speedRamp: 0.055, // extra m/s per second within a day
  speedPerDay: 0.7,
  maxSpeed: 24,
  /** Each day is this long, then the next begins by itself. */
  daySeconds: 55,
  daysPerWeek: 5,

  gravity: 34,
  jumpVel: 11.2,
  slideTime: 0.7,
  swapCooldown: 0.28,

  spawnAhead: 72,
  rowIntervalStart: 1.22,
  rowIntervalMin: 0.68,
  hitZ: 0.75,
  invulnAfterHit: 0.75,
  /** After a hit the squad stumbles: speed dips, then recovers over this long. */
  staggerTime: 0.6,
  staggerSlow: 0.45,

  burnout: {
    meeting: 20,
    bug: 25,
    chair: 12,
    invite: 12,
    crate: 18,
    topple: 4,
    chai: -22,
    pop: -4, // a cancelled meeting gives a little time back
    decayPerSec: 0.75,
    overnightRecovery: 22,
    weekendRecovery: 35,
  },

  ask: {
    firstAt: 14, // only on the very first Monday, after the tutorial rows
    laterAt: 5,
    // Asks arrive faster than No recharges, so some always get through.
    intervalStart: 7.5,
    intervalMin: 4.2,
    warn: 1.35,
    warnBonusPmLeads: 0.55, // the PM sees an ask coming sooner
    fly: 0.85,
  },

  no: {
    max: 3,
    holdToCut: 0.45,
    /** Chance that a pickup is a merge token rather than chai. Kept low on purpose. */
    tokenChance: 0.2,
    /** Political capital grows back on its own, faster while the PM leads. */
    // No pays for blocking asks and for cutting tasks, so it has to come back at a fair rate.
    regenSeconds: 18,
    regenBoostPmLeads: 1.6,
    cutCooldown: 0.8,
  },

  stack: {
    start: 3,
    max: 12,
    stiffness: 46,
    softenPerBox: 0.16, // each box makes the stack floppier
    damping: 5.2,
    laneKick: 1.45,
    kickPerBox: 0.12,
    jumpKick: 0.4,
    landKick: 0.4,
    hitKick: 1.0,
    askKick: 1.1,
    toppleAngle: 0.5,
    toppleCooldown: 0.35,
  },

  /**
   * The price of a big stack. Up to `free` boxes weigh nothing. Each one beyond
   * that wears the Engineer down and takes a little off every jump.
   */
  load: {
    free: 5,
    burnoutPerBox: 0.4, // per second, against a recovery of 0.75
    jumpLossPerBox: 0.03,
    minJump: 0.78,
  },

  /** The rest of the team: the day each one joins, and what they are good for. */
  team: {
    designer: { day: 2, kick: 0.72, stiffness: 1.3 }, // a design system: the stack sways less
    qa: { day: 3, bugBurnout: 16, scuttleAt: 40 }, // bugs hurt less and show their move sooner
  },

  /** On Friday the CEO turns up. His asks are bigger than anyone else's. */
  ceo: { day: 5, chance: 0.4, tasks: 2, kick: 1.5 },

  movers: {
    scuttleAt: 27, // metres ahead when a bug changes lane
    scuttleTime: 0.42,
    rollAt: 44,
    rollTime: 1.3,
  },

  combo: { every: 4, max: 5 },

  score: { squash: 50, pop: 50, clear: 10, token: 25, block: 100, perMetre: 1 },
} as const

export interface DayRules {
  name: string
  title: string
  quote: string
  /** What changes today, in one line, shown on the card between days. */
  brief: string
  /** How often each obstacle turns up, as weights. */
  mix: { bug: number; meeting: number; chair: number; invite: number; crate: number }
  moverBoost: number
  askPace: number
  burnoutDecay: number
}

/** The week. Each day leans on different obstacles, so each one plays differently. */
export const DAYS: DayRules[] = [
  { name: 'Monday', title: 'Kickoff', quote: "It's just a small feature.", brief: 'Chairs, invites and the first asks.', mix: { bug: 2, meeting: 2, chair: 3, invite: 3, crate: 0 }, moverBoost: 0.6, askPace: 1, burnoutDecay: 1 },
  { name: 'Tuesday', title: 'Design review', quote: 'Can we make it pop?', brief: 'Standups everywhere: lead with the PM. Invites still need a slide.', mix: { bug: 1, meeting: 5, chair: 2, invite: 4, crate: 1 }, moverBoost: 0.8, askPace: 1, burnoutDecay: 1 },
  { name: 'Wednesday', title: 'Build', quote: 'It works on my machine.', brief: 'Bugs and tech debt, and the bugs scuttle. Lead with the Engineer.', mix: { bug: 6, meeting: 1, chair: 1, invite: 1, crate: 3 }, moverBoost: 1.6, askPace: 1, burnoutDecay: 1 },
  { name: 'Thursday', title: 'Crunch', quote: "We're so close.", brief: 'Asks come faster and burnout fades slower.', mix: { bug: 3, meeting: 3, chair: 2, invite: 2, crate: 1 }, moverBoost: 1, askPace: 0.72, burnoutDecay: 0.45 },
  { name: 'Friday', title: 'Ship', quote: 'Never deploy on a Friday.', brief: 'Everything at once. Get the stack to five o\'clock.', mix: { bug: 3, meeting: 3, chair: 2, invite: 2, crate: 3 }, moverBoost: 1.3, askPace: 0.62, burnoutDecay: 0.8 },
]
