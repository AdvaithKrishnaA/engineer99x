import * as THREE from 'three'
import { bake, distant, geo, group, hash, mat, metal, part } from '../kit'
import { PALETTE } from '../palette'
import { sit } from '../rig'
import { coworker } from './people'

/** Furniture and scenery for the office either side of the track. */

const SCREENS = [0x8a95ff, 0xf2561d, 0xc08cf7, 0xff6b5e, 0x14664e]

function desk(seed: number, withPerson: boolean): THREE.Group {
  const g = new THREE.Group()
  const top = mat(0xffffff)
  const leg = metal(0x1c1c22)
  g.add(part(geo.box(1.7, 0.06, 0.85), top, 0, 0.76, 0))
  for (const x of [-0.78, 0.78]) g.add(part(geo.box(0.05, 0.74, 0.75), leg, x, 0.37, 0))
  const screen = SCREENS[Math.floor(hash(seed) * SCREENS.length)]
  // Monitor (sometimes two), keyboard, mug, and a stack of sticky notes.
  const monitors = hash(seed + 3) > 0.55 ? [-0.36, 0.36] : [0]
  for (const x of monitors) {
    g.add(part(geo.box(0.62, 0.38, 0.04), mat(0x1c1c22), x, 1.18, -0.24), part(geo.box(0.56, 0.32, 0.01), mat(screen, { emissive: screen }), x, 1.18, -0.216), part(geo.box(0.05, 0.2, 0.05), leg, x, 0.9, -0.26), part(geo.box(0.24, 0.02, 0.16), leg, x, 0.8, -0.26))
  }
  g.add(part(geo.box(0.44, 0.02, 0.15), mat(0x1c1c22), 0, 0.8, 0.12), part(geo.cyl(0.04, 0.035, 0.09), mat(0xf2561d), 0.55, 0.835, 0.15), part(geo.box(0.1, 0.03, 0.1), mat(PALETTE.note), -0.6, 0.805, 0.2))
  // A chair, and now and then somebody in it.
  const chair = group([part(geo.box(0.5, 0.08, 0.5), mat(0x34404f), 0, 0.48, 0), part(geo.box(0.46, 0.5, 0.07), mat(0x46546a), 0, 0.8, 0.24), part(geo.cyl(0.03, 0.03, 0.4), leg, 0, 0.26, 0), part(geo.cyl(0.26, 0.26, 0.04, 5), mat(0x1c1c22), 0, 0.05, 0)], 0, 0, 0.7)
  g.add(chair)
  if (withPerson) {
    const p = coworker(seed + 11)
    p.set(sit())
    p.root.position.set(0, 0, 0.62)
    g.add(p.root)
  }
  return g
}

function deskPod(seed: number): THREE.Group {
  const g = new THREE.Group()
  const a = desk(seed, hash(seed + 1) > 0.35)
  const b = desk(seed + 5, hash(seed + 2) > 0.5)
  b.rotation.y = Math.PI
  b.position.z = -0.95
  // A low divider between the two desks.
  g.add(a, b, part(geo.box(1.7, 0.5, 0.04), mat(0x8a95ff), 0, 1.04, -0.47))
  return g
}

function whiteboard(seed: number): THREE.Group {
  const g = new THREE.Group()
  const frame = metal(0x1c1c22)
  g.add(part(geo.box(2.2, 1.3, 0.06), frame, 0, 1.5, 0), part(geo.box(2.08, 1.18, 0.02), mat(0xffffff), 0, 1.5, 0.035))
  for (const x of [-1, 1]) g.add(part(geo.box(0.06, 0.9, 0.06), frame, x, 0.45, 0), part(geo.box(0.06, 0.06, 0.7), frame, x, 0.04, 0))
  const notes = [0xf2561d, 0xff6b5e, 0x8a95ff, 0x14664e, 0xc08cf7]
  for (let i = 0; i < 9; i++) {
    const n = part(geo.box(0.17, 0.17, 0.012), mat(notes[Math.floor(hash(seed + i) * 5)]), -0.8 + (i % 5) * 0.32 + hash(seed + i * 3) * 0.1, 1.2 + Math.floor(i / 5) * 0.4 + hash(seed + i * 7) * 0.12, 0.05)
    n.rotation.z = hash(seed + i * 5) * 0.3 - 0.15
    g.add(n)
  }
  g.add(part(geo.box(0.9, 0.02, 0.012), mat(0x4b5bff), 0.3, 1.92, 0.05), part(geo.box(0.6, 0.02, 0.012), mat(0xf2561d), 0.45, 1.84, 0.05))
  return g
}

function plants(seed: number): THREE.Group {
  const g = new THREE.Group()
  const leafA = mat(0x0a3f2f)
  const leafB = mat(0x14664e)
  g.add(part(geo.cyl(0.34, 0.26, 0.6, 14), mat(0xff6b5e), 0, 0.3, 0), part(geo.cyl(0.36, 0.36, 0.06, 14), mat(0xe04a3d), 0, 0.6, 0))
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + hash(seed + i)
    const leaf = part(geo.ball(0.3), i % 2 ? leafA : leafB, Math.cos(a) * 0.3, 1.1 + hash(seed + i * 3) * 0.9, Math.sin(a) * 0.3)
    leaf.scale.set(0.5, 1.5, 0.9)
    leaf.rotation.set(Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5)
    g.add(leaf)
  }
  g.add(part(geo.cyl(0.18, 0.14, 0.3, 12), mat(0xf4f1e8), 0.7, 0.15, 0.3), part(geo.cone(0.26, 0.6, 10), leafB, 0.7, 0.6, 0.3))
  return g
}

function lounge(seed: number): THREE.Group {
  const g = new THREE.Group()
  const fabric = mat([0xff6b5e, 0x8f5fe8, 0x14664e, 0xf2561d][Math.floor(hash(seed) * 4)])
  g.add(part(geo.box(2.0, 0.4, 0.8), fabric, 0, 0.3, 0), part(geo.box(2.0, 0.6, 0.2), fabric, 0, 0.7, -0.4))
  for (const x of [-1.05, 1.05]) g.add(part(geo.box(0.2, 0.6, 0.85), fabric, x, 0.45, 0))
  g.add(part(geo.box(0.45, 0.28, 0.1), mat(PALETTE.note), -0.5, 0.65, -0.25), part(geo.cyl(0.42, 0.42, 0.05, 20), mat(PALETTE.wood), 0, 0.42, 1.0), part(geo.cyl(0.05, 0.05, 0.42), mat(0x1c1c22), 0, 0.21, 1.0))
  g.add(part(geo.cyl(0.03, 0.03, 1.7), mat(0x1c1c22), 1.4, 0.85, -0.3), part(geo.cone(0.26, 0.3, 14), mat(0xfff1c2, { emissive: 0xffd98a }), 1.4, 1.75, -0.3))
  if (hash(seed + 4) > 0.5) {
    const p = coworker(seed + 9)
    p.set({ ...sit(), bodyY: 0.62, shLx: 0.4, shRx: 0.4 })
    p.root.position.set(0.45, 0, 0.1)
    g.add(p.root)
  }
  return g
}

function cooler(): THREE.Group {
  const g = new THREE.Group()
  g.add(part(geo.box(0.42, 1.0, 0.42), mat(0xf4f6fb), 0, 0.5, 0), part(geo.cyl(0.17, 0.17, 0.46, 16), mat(0x8a95ff, { glass: 0.6 }), 0, 1.23, 0), part(geo.box(0.1, 0.06, 0.04), mat(0x4b5bff), 0, 0.72, 0.23))
  g.add(part(geo.cyl(0.2, 0.17, 0.5, 14), mat(0x1c1c22), 0.75, 0.25, 0))
  return g
}

function bookshelf(seed: number): THREE.Group {
  const g = new THREE.Group()
  const timber = mat(0x1c1c22)
  g.add(part(geo.box(1.6, 2.0, 0.06), timber, 0, 1.0, -0.17))
  for (const x of [-0.8, 0.8]) g.add(part(geo.box(0.06, 2.0, 0.4), timber, x, 1.0, 0))
  const colors = [0xf2561d, 0x4b5bff, 0xf2561d, 0x14664e, 0xf4f1e8, 0x8f5fe8]
  for (let shelf = 0; shelf < 4; shelf++) {
    const y = 0.04 + shelf * 0.5
    g.add(part(geo.box(1.6, 0.05, 0.4), timber, 0, y, 0))
    let x = -0.7
    for (let i = 0; x < 0.62; i++) {
      const w = 0.06 + hash(seed + shelf * 13 + i) * 0.07
      const h = 0.28 + hash(seed + shelf * 7 + i * 3) * 0.14
      g.add(part(geo.box(w, h, 0.26), mat(colors[Math.floor(hash(seed + shelf + i * 5) * colors.length)]), x + w / 2, y + 0.03 + h / 2, 0))
      x += w + 0.012
    }
  }
  g.add(part(geo.box(1.6, 0.05, 0.4), timber, 0, 2.0, 0))
  return g
}

function meetingPod(seed: number): THREE.Group {
  const g = new THREE.Group()
  // Glass is clear: a faint cool white, never tinted.
  const glass = mat(0xe6eef5, { glass: 0.22 })
  const frame = metal(0x1c1c22)
  g.add(part(geo.box(3.0, 2.4, 0.04), glass, 0, 1.2, 1.2), part(geo.box(0.04, 2.4, 2.4), glass, -1.5, 1.2, 0), part(geo.box(0.04, 2.4, 2.4), glass, 1.5, 1.2, 0), part(geo.box(3.1, 0.1, 2.5), frame, 0, 2.45, 0))
  for (const x of [-1.5, 1.5]) for (const z of [-1.2, 1.2]) g.add(part(geo.box(0.08, 2.4, 0.08), frame, x, 1.2, z))
  g.add(part(geo.box(1.6, 0.06, 0.9), mat(0xffffff), 0, 0.76, 0), part(geo.box(0.08, 0.74, 0.08), frame, 0, 0.37, 0))
  for (const [x, ry] of [[-0.5, Math.PI], [0.5, Math.PI]] as const) {
    const p = coworker(seed + x * 10)
    p.set(sit())
    p.root.position.set(x, 0, 0.75)
    p.root.rotation.y = ry * 0
    g.add(p.root)
  }
  const screen = part(geo.box(1.4, 0.8, 0.04), mat(0x1c1c22), 0, 1.5, -1.16)
  g.add(screen, part(geo.box(1.3, 0.7, 0.01), mat(0x14664e, { emissive: 0x14664e }), 0, 1.5, -1.135))
  return g
}

function printer(): THREE.Group {
  const g = new THREE.Group()
  g.add(part(geo.box(0.9, 0.7, 0.6), mat(PALETTE.woodDark), 0, 0.35, 0), part(geo.box(0.7, 0.34, 0.5), mat(0xe9ecf3), 0, 0.87, 0), part(geo.box(0.5, 0.02, 0.3), mat(0xffffff), 0, 0.82, 0.3), part(geo.box(0.16, 0.05, 0.02), mat(0x14664e, { emissive: 0x14664e }), 0.2, 0.96, 0.251))
  g.add(part(geo.box(0.34, 0.3, 0.26), mat(0xd7a369), -0.75, 0.15, 0.1), part(geo.box(0.34, 0.3, 0.26), mat(0xc48f58), -0.72, 0.45, 0.06))
  return g
}

/** Scenery for one slot beside the track, facing +z until placed. Baked to a few meshes. */
export function makeScenery(seed: number): { near: THREE.Group; far: THREE.Group } {
  const nearKinds = [() => plants(seed), () => whiteboard(seed), () => cooler(), () => printer(), () => plants(seed + 2), () => whiteboard(seed + 4)]
  const farKinds = [() => deskPod(seed), () => deskPod(seed + 20), () => lounge(seed), () => bookshelf(seed), () => meetingPod(seed), () => deskPod(seed + 40)]
  const near = bake(nearKinds[Math.floor(hash(seed * 3 + 1) * nearKinds.length)]())
  // The back row sits ten metres from the track and is never seen close up.
  const far = bake(distant(() => farKinds[Math.floor(hash(seed * 5 + 2) * farKinds.length)]()))
  return { near, far }
}

export function makePendant(): THREE.Group {
  return bake(group([part(geo.cyl(0.012, 0.012, 1.6), mat(0x1c1c22), 0, -0.8, 0), part(geo.cone(0.34, 0.3, 16), mat(0x1c1c22), 0, -1.7, 0), part(geo.ball(0.13), mat(0xfff1c2, { emissive: 0xffe2a0 }), 0, -1.86, 0)]), false)
}
