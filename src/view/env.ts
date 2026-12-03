import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { CFG } from '../sim/config'
import { bake, canvasTexture, geo, group, hash, mat, part } from './kit'
import { makePendant, makeScenery } from './models'
import { PALETTE } from './palette'
import { C, css } from './palette'

const LANE = CFG.laneWidth
const LEN = 260
const MID_Z = -LEN / 2 + 16
const WALL_X = 14.5
const CEILING = 7.4

/** Lighting for one day of the week. Unlit surfaces (walls, ceiling, city) are tinted to match. */
interface Mood {
  sky: number
  hemiSky: number
  hemiGround: number
  hemi: number
  sun: number
  sunPower: number
  bars: number
  wall: number
  city: number
  ceiling: number
  /** How strongly surfaces reflect the room around them. */
  reflect: number
}

const MOODS: Mood[] = [
  // Monday: clean daylight.
  { sky: 0xf7f6f2, hemiSky: 0xffffff, hemiGround: 0xe8e8ee, hemi: 1.5, sun: 0xffffff, sunPower: 2.0, bars: 0, wall: 0xffffff, city: 0xffffff, ceiling: 0xffffff, reflect: 0.25 },
  // Tuesday: a warm, peachy noon.
  { sky: 0xfff0e8, hemiSky: 0xffffff, hemiGround: 0xf2e4de, hemi: 1.5, sun: 0xfff4ea, sunPower: 2.0, bars: 0, wall: 0xfff3ee, city: 0xffe6de, ceiling: 0xfff6f2, reflect: 0.3 },
  // Wednesday: deep blue, screens glowing.
  { sky: 0x14174f, hemiSky: 0x8f9bff, hemiGround: 0x14174f, hemi: 1.25, sun: 0xaab4ff, sunPower: 1.7, bars: 0, wall: 0x5560c8, city: 0x2a318f, ceiling: 0x5560c8, reflect: 0.2 },
  // Thursday: lilac night.
  { sky: 0x2a1250, hemiSky: 0xc9a6ff, hemiGround: 0x241046, hemi: 1.25, sun: 0xffa0d8, sunPower: 1.7, bars: 0, wall: 0x7a52c4, city: 0x40207a, ceiling: 0x7a52c4, reflect: 0.2 },
  // Friday: burnt orange alarm.
  { sky: 0x6b160a, hemiSky: 0xffb49e, hemiGround: 0x4a0f06, hemi: 1.25, sun: 0xff8a4a, sunPower: 2.3, bars: 0, wall: 0xd0583a, city: 0x8a2a18, ceiling: 0xd0583a, reflect: 0.25 },
]

interface Recycled {
  obj: THREE.Object3D
  /** Distance ahead at which it starts, and the length of the loop it repeats on. */
  at: number
  span: number
}

/**
 * The office: a long open-plan floor with window walls, a skyline beyond them,
 * a lit ceiling with beams and pendant lamps, columns, desks with people at
 * them, and sunlight falling across the floor. Nothing here affects play; it
 * is all there to give the run a place and a sense of speed.
 */
export class Env {
  private scrollY: Array<{ tex: THREE.Texture; per: number }> = []
  private scrollX: Array<{ tex: THREE.Texture; per: number }> = []
  private items: Recycled[] = []
  private motes: THREE.Points
  private mood: Mood = MOODS[0]
  private sky = new THREE.Color(PALETTE.sky)
  private hemi = new THREE.HemisphereLight(0xffffff, 0xe8e8ee, 1.5)
  private sun: THREE.DirectionalLight
  private bars!: THREE.MeshBasicMaterial
  private barsMesh!: THREE.Mesh
  private tint = new THREE.Color()
  private walls: THREE.MeshBasicMaterial[] = []
  private cities: THREE.MeshBasicMaterial[] = []
  private ceiling!: THREE.MeshBasicMaterial

  constructor(private scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    scene.background = this.sky
    // A neutral room wrapped around the scene, so every surface picks up soft
    // reflections and bounce light instead of flat colour.
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    // The generator's own working buffers are not needed once the map is made.
    pmrem.dispose()
    scene.environmentIntensity = 0.25
    scene.fog = new THREE.Fog(PALETTE.sky, 62, 150)

    scene.add(this.hemi)
    const sun = new THREE.DirectionalLight(0xffffff, 2.0)
    this.sun = sun
    sun.position.set(-10, 15, 6)
    sun.target.position.set(0, 0, -10)
    sun.castShadow = true
    const coarse = window.matchMedia('(pointer: coarse)').matches
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048)
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 26, bottom: -14, near: 1, far: 60 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.03
    // Light, clean shadows: a tint on the floor rather than a dark smudge.
    sun.shadow.intensity = 0.4
    sun.shadow.radius = 2
    sun.shadow.blurSamples = 8
    scene.add(sun, sun.target)

    this.buildFloor()
    this.buildWalls()
    this.buildCeiling()
    this.buildScenery()
    this.motes = this.buildMotes()
  }

  private flat(w: number, y: number, material: THREE.Material, x = 0, faceDown = false): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, LEN), material)
    m.rotation.x = faceDown ? Math.PI / 2 : -Math.PI / 2
    m.position.set(x, y, MID_Z)
    m.receiveShadow = !faceDown
    this.scene.add(m)
    return m
  }

  private buildFloor(): void {
    // The floor: electric blue with a dot grid, half a metre between dots.
    const carpet = canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = css(C.blue)
      ctx.fillRect(0, 0, 256, 256)
      ctx.fillStyle = css(C.blueLight)
      for (let y = 16; y < 256; y += 32) {
        for (let x = 16; x < 256; x += 32) {
          ctx.beginPath()
          ctx.arc(x, y, 5, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    })
    carpet.repeat.set(64 / 4, LEN / 4)
    this.scrollY.push({ tex: carpet, per: 4 })
    this.flat(64, 0, new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 }))

    // The running track: off-white, three lanes, dashed ink dividers.
    const track = canvasTexture(384, 512, (ctx) => {
      ctx.fillStyle = css(C.paper)
      ctx.fillRect(0, 0, 384, 512)
      // Bold ink dashes between the lanes.
      ctx.fillStyle = css(C.ink)
      for (const x of [128, 256]) {
        ctx.fillRect(x - 5, 0, 10, 150)
        ctx.fillRect(x - 5, 256, 10, 150)
      }
      // A dotted centre line down each lane, echoing the floor.
      ctx.fillStyle = 'rgba(14,14,16,0.16)'
      for (const x of [64, 192, 320]) {
        for (let y = 32; y < 512; y += 64) {
          ctx.beginPath()
          ctx.arc(x, y, 5, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    })
    track.repeat.set(1, LEN / 6.4)
    this.scrollY.push({ tex: track, per: 6.4 })
    // Polished enough to catch the ceiling lights.
    this.flat(LANE * 3, 0.01, new THREE.MeshStandardMaterial({ map: track, roughness: 0.45 }))
    // A dark border, so the edge of the track is never in doubt.
    for (const side of [-1, 1]) this.flat(0.34, 0.012, new THREE.MeshStandardMaterial({ color: C.ink, roughness: 0.7 }), side * (LANE * 1.5 + 0.17))

    // Sunlight through the left-hand windows, lying across the floor in bars.
    const light = canvasTexture(256, 256, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 256, 0)
      g.addColorStop(0, 'rgba(255,255,255,0.7)')
      g.addColorStop(0.7, 'rgba(255,255,255,0.28)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(0, 40)
      ctx.lineTo(256, 120)
      ctx.lineTo(256, 226)
      ctx.lineTo(0, 150)
      ctx.closePath()
      ctx.fill()
    })
    light.repeat.set(1, LEN / 9)
    this.scrollY.push({ tex: light, per: 9 })
    this.bars = new THREE.MeshBasicMaterial({ map: light, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    this.barsMesh = this.flat(18, 0.022, this.bars, -WALL_X + 9)
    this.barsMesh.receiveShadow = false
  }

  private buildWalls(): void {
    // A city beyond the glass. It scrolls slower than the wall, which gives depth.
    const skyline = (seed: number) =>
      canvasTexture(1024, 256, (ctx) => {
        const sky = ctx.createLinearGradient(0, 0, 0, 256)
        sky.addColorStop(0, '#CFE0F2')
        sky.addColorStop(1, '#F7F6F2')
        ctx.fillStyle = sky
        ctx.fillRect(0, 0, 1024, 256)
        for (let layer = 0; layer < 2; layer++) {
          let x = 0
          for (let i = 0; x < 1024; i++) {
            const w = 30 + hash(seed + i * 3 + layer * 50) * 50
            const h = 50 + hash(seed + i * 7 + layer * 90) * (layer ? 120 : 170)
            ctx.fillStyle = layer ? css(C.green) : '#8FA3B8'
            ctx.fillRect(x, 256 - h, w, h)
            ctx.fillStyle = layer ? 'rgba(247,246,242,0.7)' : 'rgba(255,255,255,0.55)'
            for (let wy = 256 - h + 8; wy < 250; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 9) if (hash(wx * 3 + wy * 5 + seed) > 0.5) ctx.fillRect(wx, wy, 4, 6)
            x += w + 4 + hash(seed + i) * 14
          }
        }
      })
    // The wall itself: plaster with a window cut out of every nine-metre bay.
    const wall = () =>
      canvasTexture(256, 256, (ctx) => {
        ctx.fillStyle = css(C.paper)
        ctx.fillRect(0, 0, 256, 256)
        ctx.fillStyle = css(C.clay)
        ctx.fillRect(0, 0, 256, 22)
        // A dark skirting band grounds the wall against the floor.
        ctx.fillStyle = '#0E0E10'
        ctx.fillRect(0, 226, 256, 30)
        ctx.clearRect(22, 44, 212, 150)
        ctx.fillStyle = '#0E0E10'
        ctx.fillRect(124, 44, 8, 150)
        ctx.fillRect(22, 92, 212, 6)
        ctx.strokeStyle = '#0E0E10'
        ctx.lineWidth = 8
        ctx.strokeRect(22, 44, 212, 150)
        ctx.fillStyle = css(C.ink)
        ctx.fillRect(22, 194, 212, 10)
      })
    for (const side of [-1, 1]) {
      const far = skyline(side * 31)
      far.repeat.set(LEN / 70, 1)
      this.scrollX.push({ tex: far, per: (side < 0 ? 70 : -70) / 0.3 })
      const cityMat = new THREE.MeshBasicMaterial({ map: far })
      this.cities.push(cityMat)
      const city = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 18), cityMat)
      city.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      city.position.set(side * (WALL_X + 9), 7, MID_Z)
      this.scene.add(city)

      const near = wall()
      near.repeat.set(LEN / 9, 1)
      this.scrollX.push({ tex: near, per: side < 0 ? 9 : -9 })
      // Cut out by alpha test alone: marking it transparent as well would put the
      // walls in the sorted, blended list for no visible difference.
      const wallMat = new THREE.MeshBasicMaterial({ map: near, alphaTest: 0.5 })
      this.walls.push(wallMat)
      const m = new THREE.Mesh(new THREE.PlaneGeometry(LEN, CEILING), wallMat)
      m.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      m.position.set(side * WALL_X, CEILING / 2, MID_Z)
      this.scene.add(m)
    }

    // Columns between the bays, with a poster on each.
    const posters = [C.blue, C.lilac, C.greenBright, C.coral, C.green]
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const c = group([part(geo.box(0.9, CEILING, 0.9), mat(C.clay), 0, CEILING / 2, 0), part(geo.box(1.1, 0.4, 1.1), mat(C.dark), 0, 0.2, 0), part(geo.box(1.1, 0.3, 1.1), mat(C.dark), 0, CEILING - 0.15, 0)])
        c.add(part(geo.box(0.02, 1.3, 0.62), mat(C.white), -side * 0.46, 2.6, 0), part(geo.box(0.025, 0.7, 0.5), mat(posters[(i + (side > 0 ? 2 : 0)) % 5]), -side * 0.47, 2.8, 0))
        const col = bake(c)
        col.position.x = side * (WALL_X - 1.4)
        this.scene.add(col)
        this.items.push({ obj: col, at: i * 26 + (side > 0 ? 13 : 0), span: 130 })
      }
    }
  }

  private buildCeiling(): void {
    const tiles = canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = '#EFEEE8'
      ctx.fillRect(0, 0, 256, 256)
      ctx.strokeStyle = 'rgba(14,14,16,0.28)'
      ctx.lineWidth = 2
      for (let i = 0; i <= 256; i += 64) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i, 256)
        ctx.moveTo(0, i)
        ctx.lineTo(256, i)
        ctx.stroke()
      }
      // A recessed light panel in each tile group.
      ctx.fillStyle = css(C.ink)
      ctx.fillRect(70, 34, 116, 60)
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(78, 42, 100, 44)
    })
    tiles.repeat.set(32 / 5, LEN / 5)
    this.scrollY.push({ tex: tiles, per: -5 })
    this.ceiling = new THREE.MeshBasicMaterial({ map: tiles })
    this.flat(32, CEILING, this.ceiling, 0, true)

    // Beams crossing overhead, each with a pair of pendant lamps. Passing under
    // them is the strongest speed cue in the scene.
    const pendant = makePendant()
    for (let i = 0; i < 10; i++) {
      const beam = group([part(geo.box(30, 0.42, 0.5), mat(C.dark), 0, CEILING - 0.21, 0)])
      for (const x of [-5.2, 5.2]) {
        const p = pendant.clone()
        p.position.set(x, CEILING - 0.4, 0)
        beam.add(p)
      }
      // One beam and its two lamps become two meshes instead of five.
      const baked = bake(beam, false)
      for (const m of baked.children) m.receiveShadow = false
      this.scene.add(baked)
      this.items.push({ obj: baked, at: i * 13, span: 130 })
    }
  }

  private buildScenery(): void {
    const gap = 8
    const count = 16
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const seed = i * 2 + (side > 0 ? 101 : 1)
        const { near, far } = makeScenery(seed)
        const turn = side < 0 ? Math.PI / 2 : -Math.PI / 2
        near.rotation.y = turn + (hash(seed) - 0.5) * 0.5
        near.position.x = side * (6.5 + hash(seed + 1) * 0.7)
        far.rotation.y = turn
        far.position.x = side * (9.8 + hash(seed + 2) * 1.2)
        this.scene.add(near, far)
        const at = i * gap + (side > 0 ? gap / 2 : 0)
        this.items.push({ obj: near, at: at + 3, span: gap * count })
        this.items.push({ obj: far, at, span: gap * count })
      }
    }
  }

  private buildMotes(): THREE.Points {
    const n = 160
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (hash(i) - 0.5) * 26
      pos[i * 3 + 1] = 0.6 + hash(i * 3) * 6
      pos[i * 3 + 2] = 8 - hash(i * 7) * 80
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const points = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.6, depthWrite: false }))
    this.scene.add(points)
    return points
  }

  /** Change the lighting to the given day (1 to 5). It fades over a couple of seconds. */
  setDay(day: number, instant = false): void {
    this.mood = MOODS[(day - 1) % MOODS.length]
    if (instant) this.fade(1)
  }

  private fade(k: number): void {
    const m = this.mood
    const tmp = this.tint
    this.sky.lerp(tmp.set(m.sky), k)
    ;(this.scene.fog as THREE.Fog).color.copy(this.sky)
    this.hemi.color.lerp(tmp.set(m.hemiSky), k)
    this.hemi.groundColor.lerp(tmp.set(m.hemiGround), k)
    this.hemi.intensity += (m.hemi - this.hemi.intensity) * k
    this.sun.color.lerp(tmp.set(m.sun), k)
    this.sun.intensity += (m.sunPower - this.sun.intensity) * k
    this.bars.opacity += (m.bars - this.bars.opacity) * k
    // Faded out, the sunlight plane would still be drawn across the whole floor.
    this.barsMesh.visible = this.bars.opacity > 0.004
    for (const w of this.walls) w.color.lerp(tmp.set(m.wall), k)
    for (const c of this.cities) c.color.lerp(tmp.set(m.city), k)
    this.ceiling.color.lerp(tmp.set(m.ceiling), k)
    this.scene.environmentIntensity += (m.reflect - this.scene.environmentIntensity) * k
  }

  update(distance: number, dt: number, speed: number, t: number, realDt: number): void {
    this.fade(1 - Math.exp(-2.2 * realDt))
    for (const { tex, per } of this.scrollY) tex.offset.y = distance / per
    for (const { tex, per } of this.scrollX) tex.offset.x = distance / per
    for (const it of this.items) {
      let ahead = it.at - (distance % it.span)
      if (ahead < -20) ahead += it.span
      it.obj.position.z = -ahead
    }
    // Dust in the sunlight drifts past at a fraction of running speed. While the
    // game is held still, so is the dust, and nothing is sent to the GPU.
    if (dt > 0) {
      const a = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let i = 0; i < a.count; i++) {
        let z = a.getZ(i) + speed * 0.3 * dt
        if (z > 8) z -= 80
        a.setZ(i, z)
        a.setY(i, a.getY(i) + Math.sin(t * 0.7 + i) * 0.12 * dt)
      }
      a.needsUpdate = true
    }
  }
}
