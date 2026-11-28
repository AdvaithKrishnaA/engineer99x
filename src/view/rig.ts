import * as THREE from 'three'
import { damp, geo, mat, part } from './kit'

/**
 * A jointed figure built from capsules: hips, a twisting upper body, a head,
 * and two-segment arms and legs. Poses are plain sets of joint angles, so
 * running, sliding, stumbling and sitting are all the same rig.
 */

export interface Look {
  skin: number
  top: number
  bottom: number
  shoe: number
  hair: number
  eyes?: boolean
  /** 1 is average. The Engineer is about 1.5: round belly, thick limbs, soft chin. */
  girth?: number
}

export interface Pose {
  bodyY: number
  bodyRx: number
  bodyRz: number
  twist: number
  headRx: number
  headRy: number
  shLx: number
  shLz: number
  elL: number
  shRx: number
  shRz: number
  elR: number
  hipL: number
  knL: number
  hipR: number
  knR: number
}

export const HIP = 0.84
/** Where the head sits inside its group, for hats, hair and headphones. Cartoon-big. */
export const HEAD = { r: 0.215, y: 0.2 }
const KEYS: Array<keyof Pose> = ['bodyY', 'bodyRx', 'bodyRz', 'twist', 'headRx', 'headRy', 'shLx', 'shLz', 'elL', 'shRx', 'shRz', 'elR', 'hipL', 'knL', 'hipR', 'knR']

export function stand(): Pose {
  return { bodyY: HIP, bodyRx: 0, bodyRz: 0, twist: 0, headRx: 0, headRy: 0, shLx: 0, shLz: -0.1, elL: 0.15, shRx: 0, shRz: 0.1, elR: 0.15, hipL: 0, knL: 0, hipR: 0, knR: 0 }
}

/** One stride per 2π of phase. Knees fold as each leg swings through. */
export function run(phase: number): Pose {
  const s = Math.sin(phase)
  const c = Math.cos(phase)
  return {
    bodyY: HIP - 0.035 + Math.abs(s) * 0.05,
    bodyRx: -0.2,
    bodyRz: 0,
    twist: s * 0.16,
    headRx: 0.14,
    headRy: -s * 0.1,
    shLx: -s * 0.85,
    shLz: -0.14,
    elL: 1.25 - s * 0.3,
    shRx: s * 0.85,
    shRz: 0.14,
    elR: 1.25 + s * 0.3,
    hipL: s * 0.95 + 0.12,
    knL: -(0.2 + 1.2 * Math.max(0, c)),
    hipR: -s * 0.95 + 0.12,
    knR: -(0.2 + 1.2 * Math.max(0, -c)),
  }
}

/** Hurdling on the way up, reaching for the ground on the way down. */
export function air(vy: number): Pose {
  const u = Math.max(0, Math.min(1, vy / 22 + 0.5))
  const mix = (down: number, up: number) => down + (up - down) * u
  return {
    bodyY: HIP,
    bodyRx: mix(-0.02, -0.16),
    bodyRz: 0,
    twist: mix(0, 0.2),
    headRx: 0.05,
    headRy: 0,
    shLx: mix(0.2, -0.6),
    shLz: mix(-1.05, -0.3),
    elL: mix(0.3, 0.9),
    shRx: mix(0.2, 1.7),
    shRz: mix(1.05, 0.3),
    elR: mix(0.3, 0.5),
    hipL: mix(0.4, 1.3),
    knL: mix(-0.45, -1.75),
    hipR: mix(0.2, 0.3),
    knR: mix(-0.25, -1.0),
  }
}

/** A baseball slide: leaning right back, one leg out, one folded under, an arm thrown up. */
export function slide(): Pose {
  return {
    bodyY: 0.3,
    bodyRx: 1.1,
    bodyRz: 0,
    twist: 0.12,
    headRx: -0.95,
    headRy: 0,
    shLx: -1.2,
    shLz: -0.4,
    elL: 0.2,
    shRx: 1.9,
    shRz: 0.3,
    elR: 0.3,
    hipL: 0.75,
    knL: -1.95,
    hipR: 0.2,
    knR: -0.08,
  }
}

export function sit(): Pose {
  return { ...stand(), bodyY: 0.5, bodyRx: -0.06, hipL: 1.5, knL: -1.5, hipR: 1.5, knR: -1.5, shLx: 0.95, elL: 0.7, shRx: 0.95, elR: 0.7 }
}

/** Standing and holding forth, for people in meetings. */
export function talk(t: number, seed: number): Pose {
  return {
    ...stand(),
    shRx: 0.5 + Math.sin(t * 3 + seed) * 0.35,
    elR: 1.4 + Math.sin(t * 4.3 + seed * 2) * 0.35,
    shRz: 0.25,
    elL: 0.5,
    headRy: Math.sin(t * 1.3 + seed) * 0.35,
    headRx: Math.sin(t * 2.1 + seed) * 0.08,
    bodyRz: Math.sin(t * 0.9 + seed) * 0.03,
  }
}

function limb(color: number, radius: number, length: number): { pivot: THREE.Group; lower: THREE.Group } {
  const pivot = new THREE.Group()
  pivot.add(part(geo.capsule(radius, length), mat(color), 0, -(length / 2 + radius * 0.6), 0))
  const lower = new THREE.Group()
  lower.position.y = -(length + radius * 1.6)
  pivot.add(lower)
  return { pivot, lower }
}

export class Rig {
  readonly root = new THREE.Group()
  readonly body = new THREE.Group()
  /** Chest, arms and head. Attach clothing here. */
  readonly upper = new THREE.Group()
  readonly head = new THREE.Group()
  readonly foreL: THREE.Group
  readonly foreR: THREE.Group
  private armL: THREE.Group
  private armR: THREE.Group
  private legL: THREE.Group
  private legR: THREE.Group
  private shinL: THREE.Group
  private shinR: THREE.Group
  pose: Pose = stand()

  /** How far the chest and belly stick out front and back, for fitting clothes and bags. */
  readonly front: number
  readonly back: number
  readonly girth: number

  constructor(look: Look) {
    this.root.add(this.body)
    const g = (this.girth = look.girth ?? 1)
    const wide = 1 + (g - 1) * 0.55
    const top = mat(look.top)
    const skin = mat(look.skin)

    // Hips and short, sturdy legs ending in big shoes.
    const pelvis = part(geo.cyl(0.17 * wide, 0.16 * wide, 0.2), mat(look.bottom))
    pelvis.scale.z = 0.76 * (1 + (g - 1) * 0.5)
    this.body.add(pelvis)
    const leg = (x: number) => {
      const thigh = limb(look.bottom, 0.085 * (1 + (g - 1) * 0.5), 0.24)
      thigh.pivot.position.set(x, -0.02, 0)
      const shin = limb(look.bottom, 0.068 * (1 + (g - 1) * 0.35), 0.25)
      thigh.lower.add(shin.pivot)
      const toe = part(geo.ball(0.085), mat(look.shoe), 0, -0.4, -0.11)
      toe.scale.set(0.95, 0.72, 1.25)
      shin.pivot.add(toe, part(geo.box(0.14, 0.085, 0.2), mat(look.shoe), 0, -0.4, 0), part(geo.box(0.15, 0.035, 0.34), mat(0xf4f4f4), 0, -0.455, -0.05))
      this.body.add(thigh.pivot)
      return { hip: thigh.pivot, knee: shin.pivot }
    }
    const l = leg(-0.1 * wide)
    const r = leg(0.1 * wide)
    this.legL = l.hip
    this.shinL = l.knee
    this.legR = r.hip
    this.shinR = r.knee

    // Chest and shoulders, and a belly for anyone who has one.
    this.body.add(this.upper)
    const chestR = 0.2 * wide
    const chest = part(geo.cyl(chestR, 0.165 * wide, 0.5), top, 0, 0.31, 0)
    chest.scale.z = 0.72 * (1 + (g - 1) * 0.35)
    const shoulder = 0.215 * (1 + (g - 1) * 0.4)
    this.upper.add(chest, part(geo.ball(0.095), top, -shoulder, 0.5, 0), part(geo.ball(0.095), top, shoulder, 0.5, 0))
    this.front = chestR * chest.scale.z
    this.back = chestR * chest.scale.z
    if (g > 1.1) {
      const belly = part(geo.ball(0.23 * wide), top, 0, 0.2, -0.05)
      belly.scale.set(1.02, 0.9, 0.96)
      this.upper.add(belly)
      this.front = 0.23 * wide * 0.96 + 0.05
      this.back = 0.23 * wide * 0.96 - 0.05
    }
    this.upper.add(part(geo.cyl(0.062, 0.07, 0.1), skin, 0, 0.58, 0))

    // A big head: round skull, soft jaw, ears, and large eyes for anyone seen from the front.
    this.head.position.set(0, 0.6, 0)
    this.upper.add(this.head)
    const skull = part(geo.ball(HEAD.r), skin, 0, HEAD.y, 0)
    skull.scale.set(1, 1.06, 1)
    const jaw = part(geo.ball(HEAD.r * 0.8), skin, 0, HEAD.y - 0.09, -0.01)
    jaw.scale.set(1 + (g - 1) * 0.5, 0.75, 1)
    const hair = part(geo.cap(HEAD.r + 0.014, 0.58), mat(look.hair), 0, HEAD.y + 0.012, 0.012)
    hair.rotation.x = 0.32
    hair.scale.set(1, 1.06, 1.02)
    this.head.add(skull, jaw, hair, part(geo.ball(0.05), skin, -HEAD.r + 0.005, HEAD.y - 0.02, 0.01), part(geo.ball(0.05), skin, HEAD.r - 0.005, HEAD.y - 0.02, 0.01))
    if (look.eyes !== false) {
      const white = mat(0xffffff)
      const pupil = mat(0x1a1f33)
      for (const x of [-0.078, 0.078]) {
        const eye = part(geo.ball(0.052), white, x, HEAD.y + 0.02, -HEAD.r + 0.03)
        eye.scale.set(1, 1.2, 0.6)
        this.head.add(eye, part(geo.ball(0.026), pupil, x, HEAD.y + 0.015, -HEAD.r + 0.004))
        const brow = part(geo.box(0.085, 0.022, 0.02), mat(look.hair), x, HEAD.y + 0.105, -HEAD.r + 0.02)
        brow.rotation.z = x < 0 ? -0.15 : 0.15
        this.head.add(brow)
      }
      this.head.add(part(geo.ball(0.034), skin, 0, HEAD.y - 0.045, -HEAD.r - 0.005))
    }

    // Arms with mitten hands.
    const arm = (x: number) => {
      const upper = limb(look.top, 0.066 * (1 + (g - 1) * 0.45), 0.18)
      upper.pivot.position.set(x, 0.5, 0)
      const fore = limb(look.top, 0.058 * (1 + (g - 1) * 0.35), 0.17)
      upper.lower.add(fore.pivot)
      fore.pivot.add(part(geo.ball(0.078), skin, 0, -0.3, 0))
      this.upper.add(upper.pivot)
      return { shoulder: upper.pivot, elbow: fore.pivot }
    }
    const al = arm(-shoulder - 0.045)
    const ar = arm(shoulder + 0.045)
    this.armL = al.shoulder
    this.foreL = al.elbow
    this.armR = ar.shoulder
    this.foreR = ar.elbow

    this.apply()
  }

  /** Snap to a pose. */
  set(p: Pose): void {
    this.pose = { ...p }
    this.apply()
  }

  /** Ease toward a pose. Higher rates follow more tightly. */
  blend(target: Pose, rate: number, dt: number): void {
    for (const k of KEYS) this.pose[k] = damp(this.pose[k], target[k], rate, dt)
    this.apply()
  }

  private apply(): void {
    const p = this.pose
    this.body.position.y = p.bodyY
    this.body.rotation.set(p.bodyRx, 0, p.bodyRz)
    this.upper.rotation.y = p.twist
    this.head.rotation.set(p.headRx, p.headRy, 0)
    this.armL.rotation.set(p.shLx, 0, p.shLz)
    this.foreL.rotation.x = p.elL
    this.armR.rotation.set(p.shRx, 0, p.shRz)
    this.foreR.rotation.x = p.elR
    this.legL.rotation.x = p.hipL
    this.shinL.rotation.x = p.knL
    this.legR.rotation.x = p.hipR
    this.shinR.rotation.x = p.knR
  }
}
