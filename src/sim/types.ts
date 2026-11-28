export type Lead = 'eng' | 'pm'
export type Lane = -1 | 0 | 1
export type ObstacleKind = 'bug' | 'meeting' | 'chair' | 'invite' | 'crate'
export type PickupKind = 'chai' | 'token'
export type Kind = ObstacleKind | PickupKind
export type BoxType = 'mvp' | 'ask'
export type Phase = 'ready' | 'running' | 'dayEnd' | 'finished' | 'burnout'
export type Command = 'left' | 'right' | 'jump' | 'slide' | 'swap' | 'noDown' | 'noUp'

export interface Entity {
  id: number
  kind: Kind
  lane: Lane
  /** Distance ahead of the squad. Negative once it is behind. */
  z: number
  resolved: boolean
  /** Sideways position in lane units. Equal to `lane` unless it is moving across. */
  x: number
  /** Some bugs and chairs change lane on the way in. This is where they end up. */
  to?: Lane
  moveAt?: number
  moveTime?: number
  moving?: boolean
}

export interface Ask {
  id: number
  /** Which side of the track the stakeholder is on. */
  side: -1 | 1
  phase: 'warn' | 'fly'
  t: number
  /** How long this one is telegraphed before the throw. */
  warn: number
  from: 'vp' | 'ceo'
  /** How many tasks land if nobody says no. */
  tasks: number
}

export interface Stack {
  boxes: BoxType[]
  /** Lean in radians. Positive leans toward +x (the player's right). */
  theta: number
  omega: number
  toppleCooldown: number
}

export interface Stats {
  bugsSquashed: number
  meetingsPopped: number
  meetingsSat: number
  asksDeclined: number
  asksLanded: number
  boxesDropped: number
  boxesCut: number
  hits: number
  peakStack: number
  chai: number
  bestCombo: number
}

export type GameEvent =
  | { type: 'squash' | 'pop' | 'clear'; kind: Kind; lane: Lane; id: number }
  | { type: 'hit'; kind: ObstacleKind; lane: Lane; id: number; amount: number }
  | { type: 'pickup'; kind: PickupKind; lane: Lane; id: number }
  | { type: 'jump' | 'land' | 'slide' | 'noEmpty' | 'finish' | 'burnout' }
  | { type: 'swap'; lead: Lead }
  | { type: 'dayEnd'; day: number }
  | { type: 'askStart'; side: -1 | 1; id: number; from: 'vp' | 'ceo' }
  | { type: 'askThrown'; side: -1 | 1; id: number }
  | { type: 'askBlocked'; side: -1 | 1; id: number }
  | { type: 'askLanded'; side: -1 | 1; id: number; tasks: number }
  | { type: 'topple'; dir: -1 | 1; box: BoxType }
  | { type: 'regen' }
  | { type: 'heavy' }
  | { type: 'combo'; mult: number }
  | { type: 'scuttle'; id: number; to: Lane }
  | { type: 'cut'; box: BoxType }
  | { type: 'hint'; kind: Kind }

export interface State {
  rand: () => number
  phase: Phase
  /** Seconds into the current day. */
  time: number
  /** 1 to 5, Monday to Friday. */
  day: number
  /** Which week this is. Each one is faster than the last. */
  week: number
  distance: number
  speed: number

  lane: Lane
  x: number
  vx: number
  y: number
  vy: number
  airborne: boolean
  sliding: number
  slideQueued: boolean

  lead: Lead
  swapCooldown: number

  burnout: number
  invuln: number
  /** Seconds of stumble left after a hit. */
  stagger: number
  score: number
  streak: number

  noCharges: number
  noHeld: boolean
  noHoldT: number
  /** True once this press has done its job (blocked an ask or boxesCut). */
  noSpent: boolean
  cutCooldown: number
  noRegenT: number
  /** Whether the player has been told what a heavy stack costs. */
  warnedHeavy: boolean

  stack: Stack
  entities: Entity[]
  nextId: number
  spawning: boolean
  rowTimer: number
  rowIndex: number

  ask: Ask | null
  askTimer: number
  askSide: -1 | 1

  stats: Stats
  hinted: Set<Kind>
  events: GameEvent[]
}
