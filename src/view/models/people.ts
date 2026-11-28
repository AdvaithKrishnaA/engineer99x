import * as THREE from 'three'
import { geo, group, hash, labelTexture, mat, metal, outline, part } from '../kit'
import { PALETTE } from '../palette'
import { HEAD, Rig, stand, type Look } from '../rig'
import { BOX, makeBox } from './boxes'

/**
 * The cast. Everyone is built from primitives in code (no downloaded assets),
 * jointed through `Rig` and dressed here.
 */

const LOOKS: Look[] = [
  { skin: 0xd9b79a, top: 0x8a95ff, bottom: 0x26262e, shoe: 0xf2f2f2, hair: 0x4a3a2e },
  { skin: 0x8e5b3c, top: 0xff6b5e, bottom: 0x26262e, shoe: 0xf2561d, hair: 0x1c1c22 },
  { skin: 0xf1cba6, top: 0x14664e, bottom: 0x26262e, shoe: 0xffffff, hair: 0xc7742b },
  { skin: 0xb7774e, top: 0xf2561d, bottom: 0x26262e, shoe: 0x1c1c22, hair: 0x1c1c22 },
  { skin: 0xebbe96, top: 0x8f5fe8, bottom: 0x26262e, shoe: 0xffffff, hair: 0x3a2418 },
  { skin: 0xc98e63, top: 0xf4f1e8, bottom: 0x26262e, shoe: 0x3b2a17, hair: 0x1c1c22 },
]

export function coworker(seed: number): Rig {
  return new Rig(LOOKS[Math.floor(hash(seed) * LOOKS.length)])
}

export interface Engineer {
  rig: Rig
  /** Where the stack sits. Lowered and tipped back during a slide. */
  carry: THREE.Group
}

export function makeEngineer(): Engineer {
  const rig = new Rig({ skin: 0xc98e63, top: PALETTE.eng, bottom: 0x26262e, shoe: 0xf2561d, hair: 0x1e1b22, girth: 1.5 })
  const dark = mat(PALETTE.engDark)
  const f = rig.front
  const k = rig.back

  // Hoodie: a hood resting on the shoulders, a front pocket over the belly, a ribbed hem.
  const hood = part(geo.ball(0.2), dark, 0, 0.55, 0.14)
  hood.scale.set(1.25, 0.7, 0.95)
  const hem = part(geo.cyl(0.235, 0.225, 0.07), dark, 0, 0.03, -0.03)
  hem.scale.z = 0.95
  const pocket = part(geo.box(0.3, 0.13, 0.04), dark, 0, 0.15, -f + 0.005)
  rig.upper.add(hood, hem, pocket, part(geo.cyl(0.012, 0.012, 0.16), mat(0xf4f4f4), -0.05, 0.46, -f + 0.07), part(geo.cyl(0.012, 0.012, 0.16), mat(0xf4f4f4), 0.05, 0.46, -f + 0.07))

  // Backpack with a flap, a patch, a water bottle and straps over the shoulders.
  const pack = mat(0x4b5bff)
  const packDark = mat(0x2a36c9)
  rig.upper.add(
    part(geo.box(0.42, 0.46, 0.2), pack, 0, 0.3, k + 0.1),
    part(geo.box(0.43, 0.15, 0.21), packDark, 0, 0.48, k + 0.1),
    part(geo.box(0.2, 0.11, 0.012), mat(PALETTE.note), 0, 0.3, k + 0.205),
    part(geo.box(0.07, 0.2, 0.07), packDark, 0.24, 0.2, k + 0.08),
    part(geo.cyl(0.035, 0.035, 0.18), mat(0x8a95ff), 0.24, 0.33, k + 0.08),
    part(geo.box(0.06, 0.42, 0.03), packDark, -0.17, 0.36, -f * 0.55),
    part(geo.box(0.06, 0.42, 0.03), packDark, 0.17, 0.36, -f * 0.55),
  )
  // Lanyard and badge #099, resting on the belly.
  const badge = new THREE.Mesh(geo.box(0.1, 0.13, 0.01), new THREE.MeshBasicMaterial({ map: labelTexture('099', '#ffffff', '#0E0E10', 96, 128, 44) }))
  badge.position.set(0, 0.3, -f - 0.012)
  rig.upper.add(badge, part(geo.box(0.014, 0.2, 0.014), mat(PALETTE.note), 0, 0.43, -f + 0.03))

  // Chunky lilac headphones worn over the hair.
  const white = mat(0xc08cf7)
  const band = part(geo.torus(HEAD.r + 0.03, 0.028, Math.PI), white, 0, HEAD.y + 0.02, 0)
  const cupL = part(geo.cyl(0.075, 0.075, 0.06), white, -(HEAD.r + 0.02), HEAD.y - 0.01, 0)
  const cupR = part(geo.cyl(0.075, 0.075, 0.06), white, HEAD.r + 0.02, HEAD.y - 0.01, 0)
  cupL.rotation.z = cupR.rotation.z = Math.PI / 2
  rig.head.add(band, cupL, cupR)
  // Round cheeks.
  for (const x of [-0.12, 0.12]) rig.head.add(part(geo.ball(0.075), mat(0xc98e63), x, HEAD.y - 0.07, -0.08))

  outline(rig.root)
  const carry = new THREE.Group()
  carry.position.set(-0.84, 0.92, -0.16)
  rig.root.add(carry)
  return { rig, carry }
}

export interface PM {
  rig: Rig
  ponytail: THREE.Group
}

export function makePM(): PM {
  const rig = new Rig({ skin: 0xebbe96, top: PALETTE.pm, bottom: 0xe0cba8, shoe: 0xffffff, hair: 0x8a3b1c })
  const navy = mat(0x1c1c22)
  const f = rig.front

  // Blazer: a flared hem over the hips, lapels, and a shirt collar.
  const hem = part(geo.cyl(0.175, 0.225, 0.18), mat(PALETTE.pm), 0, 0.03, 0)
  hem.scale.z = 0.8
  rig.upper.add(
    hem,
    part(geo.box(0.075, 0.3, 0.02), navy, -0.075, 0.36, -f - 0.008),
    part(geo.box(0.075, 0.3, 0.02), navy, 0.075, 0.36, -f - 0.008),
    part(geo.box(0.075, 0.26, 0.016), mat(0xf4f6fb), 0, 0.38, -f - 0.004),
    part(geo.box(0.22, 0.05, 0.15), mat(0xf4f6fb), 0, 0.55, -0.01),
    part(geo.box(0.014, 0.2, 0.014), mat(0xff6b5e), 0, 0.39, -f - 0.02),
    part(geo.box(0.08, 0.1, 0.01), mat(0xffffff), 0, 0.27, -f - 0.022),
  )
  // A watch on the right wrist.
  rig.foreR.add(part(geo.cyl(0.068, 0.068, 0.035), mat(0xf2561d), 0, -0.2, 0))

  // Big hair and a ponytail that swings as she runs.
  const hair = mat(0x8a3b1c)
  const back = part(geo.ball(HEAD.r), hair, 0, HEAD.y - 0.02, 0.05)
  back.scale.set(1.06, 1.12, 0.95)
  const ponytail = new THREE.Group()
  ponytail.position.set(0, HEAD.y + 0.1, HEAD.r - 0.01)
  const tail = part(geo.capsule(0.07, 0.24), hair, 0, -0.2, 0.04)
  ponytail.add(part(geo.cyl(0.055, 0.055, 0.045), mat(0xff6b5e), 0, 0, 0.01), tail, part(geo.ball(0.085), hair, 0, -0.36, 0.05))
  rig.head.add(back, ponytail)

  // The roadmap lives on the tablet.
  const tablet = group([part(geo.box(0.24, 0.32, 0.02), mat(0x1c1c22)), part(geo.box(0.2, 0.27, 0.006), mat(0x8a95ff, { emissive: 0x8a95ff }), 0, 0, -0.013)], 0.02, -0.33, -0.08)
  tablet.rotation.x = -0.5
  rig.foreL.add(tablet)
  outline(rig.root)
  return { rig, ponytail }
}

/** The Designer: beanie with a bobble, pink jumper, a poster tube slung across the back. */
export function makeDesigner(): Rig {
  const rig = new Rig({ skin: 0x8e5b3c, top: 0xff6b5e, bottom: 0x26262e, shoe: 0xf2561d, hair: 0x1c1c22 })
  const beanie = part(geo.cap(HEAD.r + 0.035, 0.52), mat(0xc08cf7), 0, HEAD.y + 0.02, 0.01)
  beanie.rotation.x = 0.2
  const band = part(geo.torus(HEAD.r + 0.02, 0.035), mat(0x8f5fe8), 0, HEAD.y + 0.02, 0.01)
  band.rotation.x = Math.PI / 2 + 0.2
  rig.head.add(beanie, band, part(geo.ball(0.07), mat(0x8f5fe8), 0, HEAD.y + HEAD.r + 0.07, 0.05))
  const tube = part(geo.cyl(0.06, 0.06, 0.7), mat(0x8a95ff), 0, 0.32, rig.back + 0.08)
  tube.rotation.z = 0.7
  const strap = part(geo.box(0.04, 0.62, 0.02), mat(0x1c1c22), 0, 0.32, -rig.front - 0.004)
  strap.rotation.z = 0.7
  rig.upper.add(tube, strap, part(geo.cyl(0.065, 0.065, 0.04), mat(0xff6b5e), 0.23, 0.51, rig.back + 0.08))
  rig.foreR.add(part(geo.cyl(0.014, 0.014, 0.3), mat(0xf4f6fb), 0, -0.34, -0.05))
  outline(rig.root)
  return rig
}

/** QA: glasses, a headlamp, a magnifying glass, and a checklist clipped to the back. */
export function makeQA(): Rig {
  const rig = new Rig({ skin: 0xf1cba6, top: 0x4b5bff, bottom: 0x26262e, shoe: 0xffffff, hair: 0xd9772b })
  const strap = part(geo.torus(HEAD.r + 0.012, 0.028), mat(0x1c1c22), 0, HEAD.y + 0.09, 0)
  strap.rotation.x = Math.PI / 2
  const lamp = part(geo.cyl(0.06, 0.07, 0.07), mat(0x1c1c22), 0, HEAD.y + 0.09, -HEAD.r - 0.02)
  lamp.rotation.x = Math.PI / 2
  const glasses = [-0.078, 0.078].map((x) => part(geo.torus(0.062, 0.01), mat(0x1c1c22), x, HEAD.y + 0.02, -HEAD.r + 0.012))
  rig.head.add(strap, lamp, part(geo.ball(0.045), mat(0xfff6b0, { emissive: 0xfff6b0 }), 0, HEAD.y + 0.09, -HEAD.r - 0.06), part(geo.box(0.09, 0.07, 0.05), mat(0x1c1c22), 0, HEAD.y + 0.09, HEAD.r + 0.02), ...glasses)
  // The checklist: every line ticked but one.
  const board = part(geo.box(0.3, 0.38, 0.025), mat(0x9c7648), 0, 0.3, rig.back + 0.02)
  const sheet = part(geo.box(0.25, 0.31, 0.012), mat(0xffffff), 0, 0.29, rig.back + 0.036)
  rig.upper.add(board, sheet, part(geo.box(0.1, 0.04, 0.03), mat(0x1c1c22), 0, 0.48, rig.back + 0.04))
  for (let i = 0; i < 4; i++) rig.upper.add(part(geo.box(0.035, 0.035, 0.008), mat(i === 2 ? 0xf2561d : 0x14664e), -0.08, 0.39 - i * 0.07, rig.back + 0.044), part(geo.box(0.12, 0.018, 0.008), mat(0x1c1c22), 0.035, 0.39 - i * 0.07, rig.back + 0.044))
  const glass = group([part(geo.torus(0.1, 0.018), mat(0x1c1c22)), part(geo.cyl(0.018, 0.018, 0.16), mat(0x1c1c22), 0, -0.18, 0)], 0, -0.44, -0.04)
  rig.foreR.add(glass)
  outline(rig.root)
  return rig
}

/** A stakeholder who glides alongside on a Segway, holding out an ask. */
export interface Rider {
  root: THREE.Group
  rig: Rig
  wheels: THREE.Object3D[]
  /** The ask held out, ready to throw. */
  box: THREE.Group
  bang: THREE.Sprite
}

function rider(rig: Rig, deck: number, box: THREE.Group): Rider {
  const root = new THREE.Group()
  rig.root.position.y = 0.3
  rig.set({ ...stand(), shLx: 0.9, elL: 0.5, shRx: 0.9, elR: 0.5, bodyRx: -0.08 })
  root.add(rig.root)
  root.add(part(geo.box(0.66, 0.08, 0.46), metal(deck), 0, 0.27, 0), part(geo.box(0.54, 0.014, 0.4), mat(0x1c1c22), 0, 0.315, 0))
  const wheels = [-0.45, 0.45].map((x) => {
    const w = group([part(geo.cyl(0.27, 0.27, 0.12, 20), mat(0x1c1c22)), part(geo.cyl(0.13, 0.13, 0.13, 6), metal(0x1c1c22))], x, 0.27, 0)
    w.rotation.z = Math.PI / 2
    root.add(w)
    return w
  })
  root.add(part(geo.cyl(0.03, 0.03, 1.0), metal(0x1c1c22), 0, 0.8, -0.28), part(geo.box(0.6, 0.05, 0.05), mat(0x1c1c22), 0, 1.3, -0.28))
  box.position.set(0, 1.72, -0.64)
  root.add(box)
  outline(root)
  const bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture('!', '#f2561d', '#FFFFFF', 96, 96, 70), depthTest: false }))
  bang.scale.set(0.7, 0.7, 1)
  bang.position.set(0, 3.0, 0)
  root.add(bang)
  return { root, rig, wheels, box, bang }
}

/** The VP: grey suit, red tie, glasses. "One small ask." */
export function makeVP(): Rider {
  const rig = new Rig({ skin: 0xe2b08a, top: 0x3a3a44, bottom: 0x26262e, shoe: 0x1c1c22, hair: 0xd3d6de })
  const hem = part(geo.cyl(0.18, 0.2, 0.16), mat(0x3a3a44), 0, 0.03, 0)
  hem.scale.z = 0.76
  rig.upper.add(hem, part(geo.box(0.12, 0.3, 0.016), mat(0xf4f6fb), 0, 0.37, -rig.front - 0.004), part(geo.box(0.05, 0.26, 0.02), mat(0xff6b5e), 0, 0.36, -rig.front - 0.012))
  rig.head.add(...[-0.078, 0.078].map((x) => part(geo.torus(0.062, 0.01), mat(0x1c1c22), x, HEAD.y + 0.02, -HEAD.r + 0.012)))
  return rider(rig, 0x1c1c22, makeBox('ask', 0))
}

/** What the CEO throws: two tasks taped together, glowing with ambition. */
export function makeBigAsk(): THREE.Group {
  const g = new THREE.Group()
  for (const [y, c] of [[0, 0xc08cf7], [BOX.h + 0.01, 0x8f5fe8]] as const) {
    const b = part(geo.box(BOX.w, BOX.h, BOX.d), mat(c, { emissive: 0x4a2a9a }), 0, y, 0)
    outline(b, 0.018)
    g.add(b)
  }
  const tag = new THREE.Mesh(geo.box(0.34, 0.2, 0.01), new THREE.MeshBasicMaterial({ map: labelTexture('+AI', '#ffffff', '#4a2a9a', 128, 80, 46) }))
  tag.position.set(0, BOX.h / 2, BOX.d / 2 + 0.008)
  const back = tag.clone()
  back.position.z = -BOX.d / 2 - 0.008
  back.rotation.y = Math.PI
  g.add(tag, back)
  return g
}

/** The CEO: black turtleneck, big ideas, a gold Segway. "What if it also did AI?" */
export function makeCEO(): Rider {
  const rig = new Rig({ skin: 0xedc4a2, top: 0x1c1c22, bottom: 0x2a36c9, shoe: 0xffffff, hair: 0x1c1c22 })
  const neck = part(geo.cyl(0.085, 0.09, 0.1), mat(0x1c1c22), 0, 0.58, 0)
  rig.upper.add(neck)
  // Round tinted glasses and a smartwatch.
  rig.head.add(...[-0.078, 0.078].map((x) => part(geo.cyl(0.058, 0.058, 0.02), mat(0x8a95ff, { emissive: 0x4b5bff }), x, HEAD.y + 0.02, -HEAD.r + 0.004)).map((m) => ((m.rotation.x = Math.PI / 2), m)))
  rig.foreL.add(part(geo.cyl(0.068, 0.068, 0.04), mat(0xf2561d), 0, -0.2, 0))
  return rider(rig, 0x8f5fe8, makeBigAsk())
}
