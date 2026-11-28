import * as THREE from 'three'
import type { Kind } from '../../sim/types'
import { canvasTexture, geo, group, labelTexture, mat, metal, once, outline, part, wood } from '../kit'
import { PALETTE } from '../palette'
import { Rig } from '../rig'
import { coworker } from './people'

/** Obstacles and pickups. Each has enough separate parts to react when it is hit. */

export interface Prop {
  obj: THREE.Group
  /** Pieces that fly apart when it is hit or cleared. */
  pieces: THREE.Object3D[]
  rigs: Rig[]
  legs: THREE.Object3D[]
  tick?: (t: number) => void
}

const prop = (obj: THREE.Group, extra: Partial<Prop> = {}): Prop => ({ obj, pieces: [], rigs: [], legs: [], ...extra })

function makeBug(): Prop {
  const g = new THREE.Group()
  const shell = mat(PALETTE.bug)
  const dark = mat(0x1c1c22)
  const abdomen = part(geo.ball(0.5), shell, 0, 0.4, -0.12)
  abdomen.scale.set(1, 0.62, 1.2)
  const thorax = part(geo.ball(0.3), dark, 0, 0.36, 0.5)
  thorax.scale.set(1, 0.8, 0.9)
  const head = part(geo.ball(0.2), dark, 0, 0.33, 0.78)
  g.add(abdomen, thorax, head, part(geo.box(0.03, 0.02, 1.1), dark, 0, 0.71, -0.12))
  for (const [x, z] of [[-0.22, -0.3], [0.2, 0.05], [-0.15, 0.2], [0.24, -0.45]]) g.add(part(geo.ball(0.07), dark, x, 0.66, z))
  for (const x of [-0.11, 0.11]) g.add(part(geo.ball(0.1), mat(0xffffff), x, 0.46, 0.9), part(geo.ball(0.05), mat(0x0e0e10), x, 0.45, 0.975))
  for (const side of [-1, 1]) {
    const feeler = part(geo.capsule(0.015, 0.3), dark, side * 0.12, 0.6, 0.98)
    feeler.rotation.set(0.9, 0, side * -0.4)
    const jaw = part(geo.cone(0.04, 0.14, 6), dark, side * 0.07, 0.27, 0.97)
    jaw.rotation.set(Math.PI / 2, 0, side * 0.3)
    g.add(feeler, jaw)
  }
  // Six legs, each a pivot so they can scuttle.
  const legs: THREE.Object3D[] = []
  for (const side of [-1, 1]) {
    for (const z of [-0.3, 0.08, 0.44]) {
      const hipJoint = new THREE.Group()
      hipJoint.position.set(side * 0.3, 0.36, z)
      const upper = part(geo.capsule(0.03, 0.32), dark, side * 0.2, 0.08, 0)
      upper.rotation.z = side * -1.0
      const lower = part(geo.capsule(0.025, 0.36), dark, side * 0.48, -0.08, 0)
      lower.rotation.z = side * 0.5
      hipJoint.add(upper, lower)
      g.add(hipJoint)
      legs.push(hipJoint)
    }
  }
  outline(g, 0.024)
  return prop(g, {
    legs,
    tick: (t) => {
      legs.forEach((l, i) => {
        l.rotation.y = Math.sin(t * 22 + i * 2.1) * 0.45
        l.rotation.z = Math.sin(t * 22 + i * 2.1 + 1.5) * 0.12
      })
      abdomen.position.y = 0.4 + Math.sin(t * 22) * 0.02
    },
  })
}

const inviteFace = once(
  () =>
    new THREE.MeshBasicMaterial({
      map: canvasTexture(
        128,
        112,
        (ctx) => {
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, 128, 112)
          ctx.fillStyle = '#f2561d'
          ctx.fillRect(0, 0, 128, 30)
          ctx.fillStyle = '#fff'
          ctx.font = '800 20px system-ui'
          ctx.fillText('SYNC', 10, 22)
          for (let r = 0; r < 3; r++)
            for (let c = 0; c < 5; c++) {
              ctx.fillStyle = r === 1 && c === 2 ? '#f2561d' : '#C9C9CF'
              ctx.fillRect(12 + c * 22, 42 + r * 22, 14, 14)
            }
        },
        false,
      ),
    }),
)

function inviteCard(): THREE.Group {
  const face = inviteFace()
  const g = new THREE.Group()
  const front = new THREE.Mesh(geo.box(0.78, 0.66, 0.01), face)
  front.position.z = 0.028
  const backFace = front.clone()
  backFace.position.z = -0.028
  g.add(part(geo.box(0.8, 0.68, 0.05), mat(0xffffff)), front, backFace)
  return g
}

function makeMeeting(seed: number): Prop {
  const g = new THREE.Group()
  const rigs: Rig[] = []
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    const rig = coworker(seed * 7 + i)
    rig.root.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62)
    rig.root.rotation.y = -a + Math.PI / 2
    rig.root.scale.setScalar(0.9)
    g.add(rig.root)
    rigs.push(rig)
  }
  // A standing table with a laptop and a cup: the reason nobody can leave.
  const table = group([part(geo.cyl(0.36, 0.36, 0.04, 20), mat(PALETTE.wood), 0, 1.02, 0), part(geo.cyl(0.04, 0.04, 1.0), mat(0x1c1c22), 0, 0.5, 0), part(geo.cyl(0.24, 0.26, 0.04, 20), mat(0x1c1c22), 0, 0.02, 0)])
  table.add(part(geo.box(0.26, 0.015, 0.18), mat(0x1c1c22), 0.05, 1.05, 0), part(geo.cyl(0.035, 0.03, 0.08), mat(0xf7f1e3), -0.18, 1.08, 0.1))
  // No calendar card above them: that sign belongs to invites, which are slid
  // under. A standup is just the people and their table.
  g.add(table)
  return prop(g, { rigs, pieces: [table] })
}

function makeInvite(seed: number): Prop {
  const g = new THREE.Group()
  const cards = [-0.62, 0.02, 0.66].map((x, i) => {
    const c = inviteCard()
    c.scale.setScalar(0.82)
    c.position.set(x, 1.66 + (i === 1 ? 0.08 : 0), 0)
    g.add(c)
    return c
  })
  // Speed lines behind them so the height reads at a glance.
  const trail = mat(0xf2561d, { glass: 0.45 })
  for (const y of [1.5, 1.82]) g.add(part(geo.box(2.0, 0.03, 0.03), trail, 0, y, -0.4))
  return prop(g, {
    pieces: cards,
    tick: (t) => cards.forEach((c, i) => {
      c.rotation.y = Math.sin(t * 5 + seed + i) * 0.5
      c.rotation.z = Math.sin(t * 7 + i * 2) * 0.12
    }),
  })
}

function makeChair(): Prop {
  const g = new THREE.Group()
  const frame = metal(0x1c1c22)
  // Chairs are a burnt, dark blue-grey: furniture, not a signal colour.
  const fabric = mat(0x34404f)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    const spoke = part(geo.box(0.42, 0.04, 0.06), frame, Math.cos(a) * 0.2, 0.09, Math.sin(a) * 0.2)
    spoke.rotation.y = -a
    g.add(spoke, part(geo.ball(0.05), frame, Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4))
  }
  const seat = new THREE.Group()
  seat.position.y = 0.55
  const cushion = part(geo.box(0.78, 0.12, 0.74), fabric)
  const backrest = part(geo.box(0.72, 0.72, 0.1), mat(0x46546a), 0, 0.5, -0.36)
  backrest.rotation.x = -0.08
  seat.add(cushion, backrest, part(geo.box(0.06, 0.34, 0.06), frame, 0, 0.14, -0.36))
  for (const x of [-0.42, 0.42]) seat.add(part(geo.box(0.06, 0.04, 0.4), frame, x, 0.26, 0), part(geo.box(0.04, 0.22, 0.04), frame, x, 0.14, 0.12))
  g.add(seat, part(geo.cyl(0.04, 0.05, 0.42), metal(0x1c1c22), 0, 0.3, 0))
  outline(g, 0.022)
  return prop(g, { pieces: [seat] })
}

const crateLabel = once(() => new THREE.MeshBasicMaterial({ map: labelTexture('TECH DEBT', '#F4E7C8', '#0E0E10') }))

function makeCrate(): Prop {
  const g = new THREE.Group()
  const planks = wood(0xb9824a)
  const dark = wood(0x1c1c22)
  const label = crateLabel()
  const big = group([part(geo.box(1.7, 1.5, 1.7), planks, 0, 0.75, 0)])
  for (const y of [0.12, 0.75, 1.38]) big.add(part(geo.box(1.76, 0.1, 1.76), dark, 0, y, 0))
  for (const x of [-0.82, 0.82]) for (const z of [-0.82, 0.82]) big.add(part(geo.box(0.12, 1.5, 0.12), dark, x, 0.75, z))
  for (const [x, z, ry] of [[0, 0.86, 0], [0.86, 0, Math.PI / 2], [-0.86, 0, -Math.PI / 2]] as const) {
    const plate = new THREE.Mesh(geo.plane(1.3, 0.44), label)
    plate.position.set(x, 0.42, z)
    plate.rotation.y = ry
    big.add(plate)
  }
  const small = group([part(geo.box(0.9, 0.7, 0.9), wood(0xc98f56)), part(geo.box(0.94, 0.08, 0.94), dark, 0, 0.3, 0), part(geo.box(0.94, 0.08, 0.94), dark, 0, -0.3, 0)], 0.2, 1.87, -0.1)
  small.rotation.y = 0.4
  // Hazard tape across the front.
  const tape = part(geo.box(1.9, 0.14, 0.02), mat(PALETTE.note), 0, 1.05, 0.9)
  tape.rotation.z = 0.18
  g.add(big, small, tape)
  outline(g, 0.026)
  return prop(g, { pieces: [small, tape] })
}

const shaftFade = once(() => {
  // Brightest near the floor and gone by the top, with no hard rim.
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 128)
  g.addColorStop(0, '#000')
  g.addColorStop(0.55, '#3a3a3a')
  g.addColorStop(0.92, '#d0d0d0')
  g.addColorStop(1, '#707070')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 4, 128)
  return new THREE.CanvasTexture(c)
})

const poolGlow = once(() =>
  canvasTexture(
    128,
    128,
    (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
      g.addColorStop(0, 'rgba(255,255,255,0.95)')
      g.addColorStop(0.45, 'rgba(255,255,255,0.45)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    },
    false,
  ),
)

/** The parts of a beacon that never change, one set per colour. */
const beaconStill = new Map<number, { shaft: THREE.MeshBasicMaterial; pool: THREE.MeshBasicMaterial }>()

/** A material one obstacle animates by itself. The view disposes of it with the obstacle. */
function own<T extends THREE.Material>(material: T): T {
  material.userData.own = true
  return material
}

interface Beacon {
  group: THREE.Group
  tick: (t: number) => void
}

/**
 * What marks a pickup from a distance: a soft shaft of light that fades out
 * as it rises, a glow pooled on the floor, and a ring that ripples outward.
 * Kept faint on purpose: a hint of light, not a spotlight.
 */
function beacon(color: number): Beacon {
  let still = beaconStill.get(color)
  if (!still) {
    still = {
      shaft: new THREE.MeshBasicMaterial({ color, alphaMap: shaftFade(), transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide }),
      pool: new THREE.MeshBasicMaterial({ color, map: poolGlow(), transparent: true, opacity: 0.28, depthWrite: false }),
    }
    beaconStill.set(color, still)
  }
  const group = new THREE.Group()
  // Two nested shafts read as one soft column. The inner one breathes, so it has its own material.
  const inner = own(new THREE.MeshBasicMaterial({ color, alphaMap: shaftFade(), transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }))
  for (const [radius, material] of [[0.5, still.shaft], [0.28, inner]] as const) {
    const m = new THREE.Mesh(geo.tube(radius * 0.78, radius, 2.6), material)
    m.position.y = 1.3
    group.add(m)
  }
  const pool = new THREE.Mesh(geo.plane(1.8, 1.8), still.pool)
  pool.rotation.x = -Math.PI / 2
  pool.position.y = 0.05
  const fade = own(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))
  const ripple = new THREE.Mesh(geo.ring(0.88, 0.92), fade)
  ripple.rotation.x = -Math.PI / 2
  ripple.position.y = 0.06
  group.add(pool, ripple)
  return {
    group,
    tick: (t) => {
      // The ring spreads and fades, then starts again from the middle.
      const k = (t * 0.6) % 1
      ripple.scale.setScalar(0.5 + k * 0.6)
      fade.opacity = (1 - k) * 0.3
      pool.scale.setScalar(1 + Math.sin(t * 3) * 0.04)
      inner.opacity = 0.1 + Math.sin(t * 3) * 0.02
    },
  }
}

const chaiHalo = once(
  () =>
    new THREE.SpriteMaterial({
      map: canvasTexture(128, 128, (ctx) => {
        const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62)
        grad.addColorStop(0, 'rgba(255,214,120,0.95)')
        grad.addColorStop(0.5, 'rgba(255,150,60,0.5)')
        grad.addColorStop(1, 'rgba(255,120,40,0)')
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 128, 128)
      }, false),
      transparent: true,
      depthWrite: false,
      opacity: 0.4,
    }),
)

function makeChai(): Prop {
  const g = new THREE.Group()
  const light = beacon(0xf2561d)
  const lift = new THREE.Group()
  lift.position.y = 1.15

  // A clay cup of chai, twice life size, on a bright saucer, with a ring of steam.
  const clay = mat(0xf2561d)
  const cup = part(geo.cyl(0.36, 0.25, 0.56, 22), clay)
  const rim = part(geo.torus(0.36, 0.04), mat(0xff8a5a), 0, 0.28, 0)
  rim.rotation.x = Math.PI / 2
  const tea = part(geo.cyl(0.32, 0.32, 0.03, 22), mat(0xb9703a, { emissive: 0x8a4a1c }), 0, 0.27, 0)
  const saucer = part(geo.cyl(0.5, 0.42, 0.06, 24), mat(0xfff3d6), 0, -0.31, 0)
  const handle = part(geo.torus(0.15, 0.045, Math.PI), clay, 0.36, 0, 0)
  handle.rotation.z = -Math.PI / 2
  const solid = group([cup, rim, saucer, handle])
  outline(solid, 0.03)
  lift.add(solid, tea)
  const steam = [0, 1, 2].map((i) => {
    const s = part(geo.ball(0.11), mat(0xffffff, { glass: 0.85 }), (i - 1) * 0.16, 0.5, 0)
    lift.add(s)
    return s
  })
  // A halo behind it that always faces the camera.
  const halo = new THREE.Sprite(chaiHalo())
  halo.scale.set(1.5, 1.5, 1)
  lift.add(halo)
  g.add(light.group, lift)
  return prop(g, {
    tick: (t) => {
      lift.position.y = 1.15 + Math.sin(t * 4) * 0.12
      solid.rotation.y = t * 1.8
      light.tick(t)
      halo.scale.setScalar(1.5 + Math.sin(t * 3) * 0.06)
      steam.forEach((s, i) => {
        const k = (t * 0.9 + i * 0.33) % 1
        s.position.y = 0.42 + k * 0.6
        s.scale.setScalar(1.1 - k * 0.8)
      })
    },
  })
}

const tokenFace = once(
  () =>
    new THREE.MeshBasicMaterial({
      map: canvasTexture(
        128,
        128,
        (ctx) => {
          ctx.fillStyle = '#14664e'
          ctx.fillRect(0, 0, 128, 128)
          ctx.strokeStyle = '#fff'
          ctx.fillStyle = '#fff'
          ctx.lineWidth = 9
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(46, 34)
          ctx.lineTo(46, 94)
          ctx.moveTo(46, 60)
          ctx.quadraticCurveTo(46, 84, 82, 84)
          ctx.stroke()
          for (const [x, y] of [[46, 32], [46, 96], [84, 84]]) {
            ctx.beginPath()
            ctx.arc(x, y, 11, 0, Math.PI * 2)
            ctx.fill()
          }
        },
        false,
      ),
    }),
)

function makeToken(): Prop {
  const g = new THREE.Group()
  const face = tokenFace()
  const coin = new THREE.Group()
  coin.position.y = 1.0
  const rim = part(geo.cyl(0.34, 0.34, 0.08, 28), mat(0x0a3f2f))
  rim.rotation.x = Math.PI / 2
  const a = new THREE.Mesh(geo.disc(0.3), face)
  a.position.z = 0.042
  const b = a.clone()
  b.position.z = -0.042
  b.rotation.y = Math.PI
  coin.add(rim, a, b)
  coin.scale.setScalar(1.5)
  outline(rim, 0.03)
  const light = beacon(0x14664e)
  g.add(light.group, coin)
  return prop(g, {
    tick: (t) => {
      coin.rotation.y = t * 3.4
      coin.position.y = 1.15 + Math.sin(t * 4 + 1) * 0.12
      light.tick(t)
    },
  })
}

export function makeProp(kind: Kind, seed: number): Prop {
  switch (kind) {
    case 'bug':
      return makeBug()
    case 'meeting':
      return makeMeeting(seed)
    case 'invite':
      return makeInvite(seed)
    case 'chair':
      return makeChair()
    case 'crate':
      return makeCrate()
    case 'chai':
      return makeChai()
    case 'token':
      return makeToken()
  }
}
