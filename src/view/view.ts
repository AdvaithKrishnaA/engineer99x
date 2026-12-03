import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { CFG } from '../sim/config'
import { bestLane } from '../sim/roadmap'
import { load } from '../sim/sim'
import { roster, type Mate } from '../sim/team'
import type { GameEvent, Kind, State } from '../sim/types'
import { Env } from './env'
import { Bits } from './fx'
import { bubble, canvasTexture, damp, geo, starTexture, vec } from './kit'
import { BOX, BOX_RISE, boxColor, makeBigAsk, makeBox, makeCEO, makeDesigner, makeEngineer, makePM, makeProp, makeQA, makeVP, type Prop, type Rider } from './models'
import { PALETTE } from './palette'
import { takePortraits } from './portraits'
import { HIP, air, run, slide, stand, talk, type Pose, type Rig } from './rig'

const LANE = CFG.laneWidth
/** An obstacle this far behind the team (in metres ahead, so negative) is behind the camera. */
const PASSED = -10.5
/** Obstacles nearer than this many metres are drawn with their ink outline. */
const OUTLINE_WITHIN = 42
/** Frames slower than this (under 48 a second), for a while, mean the device is struggling. */
const SLOW_FRAME = 1 / 48
/** The scene is never drawn at less than this share of full sharpness. */
const MIN_QUALITY = 0.5
/** What a standup says as it catches the Engineer. */
const GOTCHAS = ['Got a minute?', 'Quick sync?', 'Can you hop on?']
/** The most pixels the scene is ever drawn at: about a 13-inch laptop at double density, full screen. */
const PIXEL_BUDGET = 5.6e6
const FOLLOW_Z = 1.6
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

type Fx = '' | 'squash' | 'pop' | 'knock' | 'scatter' | 'shake' | 'gotcha' | 'bite' | 'cheer'

interface Flying {
  obj: THREE.Object3D
  vel: THREE.Vector3
  spin: THREE.Vector3
}

/** One obstacle or pickup on screen, plus whatever it is doing after being hit. */
interface Live {
  model: Prop
  kind: Kind
  fx: Fx
  t: number
  off: THREE.Vector3
  vel: THREE.Vector3
  spin: THREE.Vector3
  parts: Flying[]
  yaw: number
  say?: THREE.Sprite
  /** Its ink outline: one extra mesh per part, hidden while it is too far off for the line to show. */
  shells: THREE.Object3D[]
  far: boolean
}

interface Sample {
  t: number
  y: number
  vy: number
  slide: boolean
}

interface Actor {
  rig: Rig
  isEng: boolean
  off: number
}

/** A teammate who runs behind and copies the squad a beat later. */
interface Follower {
  rig: Rig
  who: Mate
  x: number
  z: number
  delay: number
  here: boolean
}

export class View {
  readonly renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300)
  private env: Env
  private bits: Bits
  /** Bloom and tone mapping. Left out on phones, where it costs too much. */
  private composer: EffectComposer | null = null

  private eng = makeEngineer()
  private pm = makePM()
  private actors: Actor[]
  private followers: Follower[]
  private boxes: THREE.Group[] = []
  private ring: THREE.Mesh
  private marker: THREE.Mesh
  private history: Sample[] = []
  private clock = 0
  private stride = 0
  private stumble = 0
  private knock = 0
  /** Squash (positive) on landing and stretch (negative) on take-off. */
  private bounce = 0
  private dustT = 0
  private sweatT = 0
  private gesture: { kind: 'no' | 'cut'; t: number; side: number; span: number } | null = null

  private props = new Map<number, Live>()
  private roadmap: THREE.Mesh
  private roadmapTex: THREE.Texture
  private stars: Array<{ sprite: THREE.Sprite; t: number }> = []

  /** The two stakeholders. Whichever one is asking right now is `vp`. */
  private riders: Record<'vp' | 'ceo', Rider> = { vp: makeVP(), ceo: makeCEO() }
  private fliers: Record<'vp' | 'ceo', THREE.Group> = { vp: makeBox('ask', 0), ceo: makeBigAsk() }
  private vp = this.riders.vp
  private flyBox = this.fliers.vp
  private vpSide = 1
  private vpX = 14
  private vpMode: 'hidden' | 'in' | 'out' = 'hidden'
  private vpThrow = 0
  private flyFrom = vec()

  private camX = 0
  private dip = 0
  private shake = 0
  private fovKick = 0
  private portrait = false
  /** Extra ground covered while the game itself is between days. */
  private coast = 0
  /** Set when the player has asked their device for less motion. */
  calm = false

  /** How sharply the scene is drawn, as a share of full sharpness. See `pace`. */
  private quality = 1
  private adapting = true
  private frameAvg = 1 / 60
  private slowFor = 0
  private settle = 2
  private trial = 0
  private avgBefore = 0
  private qualityBefore = 1
  private misses = 0

  constructor(canvas: HTMLCanvasElement) {
    // Phones skip bloom and tone mapping, which cost too much there. Everything
    // else renders through an offscreen buffer that does its own anti-aliasing, so
    // asking the canvas for it as well would only hold a second, unused set of samples.
    const post = !window.matchMedia('(pointer: coarse)').matches
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !post, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    // Neutral keeps hue and saturation, so orange stays orange and green stays green.
    // The filmic curve used before washed the palette out.
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.0

    this.env = new Env(this.scene, this.renderer)
    this.bits = new Bits(this.scene)

    this.actors = [
      { rig: this.eng.rig, isEng: true, off: -0.38 },
      { rig: this.pm.rig, isEng: false, off: 0.58 },
    ]
    for (const a of this.actors) this.scene.add(a.rig.root)
    this.pm.rig.root.position.z = FOLLOW_Z

    // The Designer and QA fall in behind, one more each morning.
    this.followers = [
      { rig: makeDesigner(), who: 'designer', x: -1.0, z: 2.2, delay: 0.22, here: false },
      { rig: makeQA(), who: 'qa', x: 1.15, z: 2.6, delay: 0.27, here: false },
    ]
    for (const f of this.followers) {
      f.rig.root.visible = false
      this.scene.add(f.rig.root)
    }

    // Who is in front: a ring on the floor and a pointer overhead.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.74, 40), new THREE.MeshBasicMaterial({ color: PALETTE.note, transparent: true, opacity: 0.9, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2
    this.marker = new THREE.Mesh(geo.cone(0.13, 0.22), new THREE.MeshBasicMaterial({ color: PALETTE.note }))
    this.marker.rotation.x = Math.PI
    this.scene.add(this.ring, this.marker)

    // The roadmap: a lit lane ahead of the squad, drawn by the PM.
    this.roadmapTex = canvasTexture(64, 64, (ctx) => {
      ctx.fillStyle = 'rgba(192, 140, 247, 0.45)'
      ctx.fillRect(0, 0, 64, 64)
      ctx.strokeStyle = '#8F5FE8'
      ctx.lineWidth = 9
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(12, 44)
      ctx.lineTo(32, 20)
      ctx.lineTo(52, 44)
      ctx.stroke()
    })
    this.roadmapTex.repeat.set(1, 6)
    // The lit lane fades in at the squad's feet and out again into the distance,
    // so neither end is a hard edge.
    const fade = document.createElement('canvas')
    fade.width = 4
    fade.height = 128
    const fctx = fade.getContext('2d')!
    const ramp = fctx.createLinearGradient(0, 0, 0, 128)
    ramp.addColorStop(0, '#000') // far end: gone
    ramp.addColorStop(0.45, '#fff')
    ramp.addColorStop(0.7, '#fff')
    ramp.addColorStop(1, '#000') // near end: gone too
    fctx.fillStyle = ramp
    fctx.fillRect(0, 0, 4, 128)
    const fadeTex = new THREE.CanvasTexture(fade)
    this.roadmap = new THREE.Mesh(
      new THREE.PlaneGeometry(LANE * 0.9, 17),
      new THREE.MeshBasicMaterial({ map: this.roadmapTex, alphaMap: fadeTex, transparent: true, opacity: 0, depthWrite: false }),
    )
    this.roadmap.rotation.x = -Math.PI / 2
    this.roadmap.position.set(0, 0.04, -13)
    this.scene.add(this.roadmap)

    const star = starTexture()
    for (let i = 0; i < 3; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthTest: false }))
      sprite.visible = false
      sprite.renderOrder = 9
      this.scene.add(sprite)
      this.stars.push({ sprite, t: 1 })
    }

    for (const k of ['vp', 'ceo'] as const) this.scene.add(this.riders[k].root, this.fliers[k])

    if (post) {
      // This buffer is the largest thing the game holds, and every sample is a full
      // copy of it. On a dense screen two samples per pixel smooth edges as well as
      // four do on an ordinary one.
      const samples = window.devicePixelRatio > 1.5 ? 2 : 4
      // Nothing reads this buffer's depth afterwards, so it is not copied out each frame.
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples, resolveDepthBuffer: false })
      this.composer = new EffectComposer(this.renderer, target)
      this.composer.addPass(new RenderPass(this.scene, this.camera))
      // Only light sources glow: lamps and screens are pushed well past white, and
      // the threshold sits above anything that is merely lit.
      const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.4, 1.7)
      // A glow is soft by nature, so it is worked out at half the size of the
      // picture: a quarter of the pixels to blur, and it was the costliest step
      // of every frame.
      const fullSize = bloom.setSize.bind(bloom)
      bloom.setSize = (w, h) => fullSize(w / 2, h / 2)
      this.composer.addPass(bloom)
      // The last pass draws to the screen. Left to swap buffers as passes do by
      // default, it would make the scene alternate between two full-size buffers,
      // and the second one (well over a hundred megabytes) would exist for nothing.
      const out = new OutputPass()
      out.needsSwap = false
      this.composer.addPass(out)
    }

    this.resize()
    this.warmUp()
    for (const k of ['vp', 'ceo'] as const) this.riders[k].root.visible = this.fliers[k].visible = false
  }

  /**
   * Get every shader compiled and every texture uploaded before play starts.
   * Both happen the first time something is drawn, and each costs a dropped
   * frame, so anything first seen mid-game (the first bug, the first ask, the
   * first impact star, Tuesday's Designer) would stutter as it arrived.
   *
   * So one real frame is drawn here with everything showing at once: a sample of
   * each obstacle, the things that only exist for a moment, and everyone who is
   * hidden until their day. It goes through the same buffers as play does, which
   * matters: a shader compiled for the screen is not the one the bloom pass uses.
   */
  private warmUp(): void {
    const kinds: Kind[] = ['bug', 'meeting', 'chair', 'invite', 'crate', 'chai', 'token']
    const samples: THREE.Object3D[] = kinds.map((k, i) => makeProp(k, i).obj)
    const says = GOTCHAS.map((line) => bubble(line))
    samples.push(...says, makeBox('mvp', 0), makeBox('ask', 0))
    samples.forEach((o, i) => {
      o.position.set((i % 3) - 1, 0, -6 - i)
      this.scene.add(o)
    })
    this.bits.burst(vec(0, 1, -5), PALETTE.note, 1)
    this.bits.dust(vec(0, 0.1, -5), 1)

    const hidden: THREE.Object3D[] = []
    const culled: THREE.Object3D[] = []
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o)
        o.visible = true
      }
      // Wherever it happens to be standing, it gets drawn this once.
      if (o.frustumCulled) {
        culled.push(o)
        o.frustumCulled = false
      }
    })
    this.camera.position.set(0, 4.5, 7.4)
    this.camera.lookAt(0, 1.4, -9)
    this.camera.updateMatrixWorld()
    this.render()

    for (const o of hidden) o.visible = false
    for (const o of culled) o.frustumCulled = true
    for (const o of samples) this.scene.remove(o)
    for (const say of says) say.material.dispose()
    this.bits.clear()
  }

  resize(): void {
    const w = window.innerWidth
    const h = window.innerHeight
    // Sharp on a laptop, but never more pixels than PIXEL_BUDGET: on a very large or
    // very dense screen the buffers would otherwise run to hundreds of megabytes.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(PIXEL_BUDGET / (w * h))) * this.quality)
    this.renderer.setSize(w, h, false)
    this.composer?.setPixelRatio(this.renderer.getPixelRatio())
    this.composer?.setSize(w, h)
    this.camera.aspect = w / h
    this.portrait = w / h < 0.85
  }

  setDay(day: number, instant = false): void {
    this.env.setDay(day, instant)
  }

  /** Pictures of the cast and the props, for the instructions, day cards and end screen. */
  art(): Record<string, string> {
    return takePortraits(this.renderer)
  }

  /** Throw away everything left over from the previous run. */
  reset(): void {
    for (const p of this.props.values()) this.drop(p)
    this.props.clear()
    this.bits.clear()
    for (const k of ['vp', 'ceo'] as const) this.riders[k].root.visible = this.fliers[k].visible = false
    this.vpMode = 'hidden'
    this.history.length = 0
    for (const f of this.followers) {
      f.here = false
      f.rig.root.visible = false
    }
    this.shake = this.stumble = this.knock = 0
    this.gesture = null
  }

  /**
   * Take an obstacle out of the scene and free what was its alone. Geometry and
   * textures are shared between obstacles and stay; a material one obstacle
   * animated by itself (marked `own`) goes with it.
   */
  private drop(p: Live): void {
    this.scene.remove(p.model.obj)
    p.model.obj.traverse((o) => {
      const material = (o as THREE.Mesh).material as THREE.Material | undefined
      if (material?.userData.own) material.dispose()
    })
    this.hush(p)
  }

  /** Take down an obstacle's speech bubble, if it has one up. */
  private hush(p: Live): void {
    if (!p.say) return
    this.scene.remove(p.say)
    p.say.material.dispose()
    p.say = undefined
  }

  private stackTop(extra = 0): THREE.Vector3 {
    this.eng.rig.root.updateWorldMatrix(true, true)
    return this.eng.carry.localToWorld(vec(0, (this.boxes.length + extra) * BOX_RISE, 0))
  }

  private leadPos(s: State): THREE.Vector3 {
    return (s.lead === 'eng' ? this.eng : this.pm).rig.root.position
  }

  private star(at: THREE.Vector3): void {
    const free = this.stars.find((x) => !x.sprite.visible) ?? this.stars[0]
    free.sprite.position.copy(at)
    free.sprite.visible = true
    free.t = 0
  }

  /** Start an obstacle's reaction to being hit, cleared, squashed or popped. */
  private react(p: Live, fx: Fx): void {
    p.fx = fx
    p.t = 0
    const side = Math.random() < 0.5 ? -1 : 1
    const fly = (obj: THREE.Object3D, vel: THREE.Vector3): Flying => ({ obj, vel, spin: vec(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)) })
    switch (fx) {
      case 'knock':
        // Sent spinning down the corridor ahead of the squad.
        p.vel.set(side * rnd(2.5, 4.5), rnd(5.5, 7), -rnd(7, 10))
        p.spin.set(rnd(5, 9), rnd(-6, 6), side * rnd(4, 8))
        break
      case 'scatter':
        p.parts = p.model.pieces.map((o) => fly(o, vec(rnd(-4, 4), rnd(2.5, 6), rnd(-5, 1))))
        break
      case 'shake':
        p.parts = p.model.pieces.map((o) => fly(o, vec(side * rnd(1.5, 3), rnd(3, 5), rnd(-3, 0))))
        break
      case 'pop':
        p.parts = [
          ...p.model.rigs.map((r) => fly(r.root, vec(r.root.position.x * rnd(7, 10), rnd(4.5, 7), r.root.position.z * rnd(7, 10) - 2))),
          ...p.model.pieces.map((o) => fly(o, vec(rnd(-2, 2), rnd(5, 8), rnd(-4, -1)))),
        ]
        break
    }
  }

  private stepFx(p: Live, dt: number): void {
    const o = p.model.obj
    p.t += dt
    const flyParts = (gravity: number) => {
      for (const f of p.parts) {
        f.vel.y -= gravity * dt
        f.obj.position.addScaledVector(f.vel, dt)
        f.obj.rotation.x += f.spin.x * dt
        f.obj.rotation.z += f.spin.z * dt
      }
    }
    switch (p.fx) {
      case 'squash': {
        const k = Math.min(1, p.t / 0.13)
        const bounce = 1 + Math.sin(Math.min(1, p.t / 0.3) * Math.PI) * 0.25
        o.scale.set((1 + k * 0.7) * bounce, Math.max(0.1, 1 - k * 0.9), (1 + k * 0.7) * bounce)
        p.model.legs.forEach((l, i) => (l.rotation.x = (i % 2 ? 1 : -1) * k * 1.1))
        break
      }
      case 'pop':
        flyParts(20)
        if (p.t > 0.3) o.scale.setScalar(Math.max(0.01, 1 - (p.t - 0.3) / 0.4))
        if (p.t > 0.7) o.visible = false
        break
      case 'knock':
        p.vel.y -= 24 * dt
        p.off.addScaledVector(p.vel, dt)
        if (p.off.y < 0) {
          p.off.y = 0
          p.vel.y *= -0.45
          p.vel.x *= 0.6
          p.vel.z *= 0.6
          p.spin.multiplyScalar(0.5)
        }
        o.rotation.x += p.spin.x * dt
        o.rotation.y += p.spin.y * dt
        o.rotation.z += p.spin.z * dt
        break
      case 'scatter':
        flyParts(16)
        break
      case 'shake':
        flyParts(22)
        o.rotation.z = Math.sin(p.t * 46) * 0.11 * Math.exp(-p.t * 6)
        o.rotation.x = -0.12 * Math.exp(-p.t * 3.5)
        break
      case 'bite':
        if (p.t < 0.42) {
          p.off.y = Math.sin((p.t / 0.42) * Math.PI) * 1.1
          o.rotation.y = p.t * 15
        } else {
          p.off.y = 0
        }
        break
      case 'cheer':
        if (p.t < 0.6 && p.model.pieces[0]) p.model.pieces[0].rotation.y += dt * 16
        break
      case 'gotcha':
        if (p.say) {
          p.say.position.set(o.position.x, 3.1 + Math.sin(p.t * 9) * 0.05, o.position.z)
          p.say.scale.set(2.6, 0.65, 1).multiplyScalar(Math.min(1, p.t / 0.12))
          if (p.t > 1.1) this.hush(p)
        }
        break
    }
  }

  handle(events: GameEvent[], s: State): void {
    let taken = 0
    for (const e of events) {
      switch (e.type) {
        case 'squash': {
          const p = this.props.get(e.id)
          if (!p) break
          this.react(p, 'squash')
          const at = p.model.obj.position.clone().setY(0.4)
          this.bits.burst(at, PALETTE.bug, 9)
          this.bits.burst(at, 0x14664e, 6, 4)
          break
        }
        case 'pop': {
          const p = this.props.get(e.id)
          if (!p) break
          this.react(p, 'pop')
          const at = p.model.obj.position.clone().setY(1.6)
          this.bits.burst(at, 0xffffff, 10, 7)
          this.bits.burst(at, 0xff6b5e, 6, 7)
          this.bits.burst(at, PALETTE.note, 6, 7)
          break
        }
        case 'clear': {
          const p = this.props.get(e.id)
          if (p && p.kind === 'chair') this.react(p, 'cheer')
          break
        }
        case 'pickup': {
          const p = this.props.get(e.id)
          if (!p) break
          p.model.obj.visible = false
          this.bits.burst(p.model.obj.position.clone().setY(1), e.kind === 'chai' ? 0xffb38a : PALETTE.token, 10, 4)
          break
        }
        case 'hit': {
          this.stumble = 1
          this.knock = 0.75
          this.shake = this.calm ? 0 : 0.7
          this.fovKick = this.calm ? 0 : 5
          const lane = e.lane * LANE
          this.star(vec(lane, 1.25, -0.7))
          const p = this.props.get(e.id)
          if (!p) break
          const at = p.model.obj.position.clone()
          if (e.kind === 'chair') {
            this.react(p, 'knock')
          } else if (e.kind === 'invite') {
            this.react(p, 'scatter')
            this.bits.burst(at.setY(1.6), 0xffffff, 8, 5)
          } else if (e.kind === 'crate') {
            this.react(p, 'shake')
            this.bits.burst(at.setY(1.0).add(vec(0, 0, 0.9)), 0xb9824a, 14, 6)
            this.bits.burst(at, 0x1c1c22, 6, 5)
          } else if (e.kind === 'meeting') {
            this.react(p, 'gotcha')
            p.say = bubble(GOTCHAS[e.id % GOTCHAS.length])
            this.scene.add(p.say)
          } else {
            this.react(p, 'bite')
            this.bits.burst(at.setY(0.8), PALETTE.bug, 8, 5)
          }
          break
        }
        case 'jump':
          this.bounce = -0.2
          this.bits.dust(this.leadPos(s).clone(), 4, 0.5)
          break
        case 'land':
          this.bounce = 0.26
          this.bits.dust(this.leadPos(s).clone(), 7, 0.8)
          break
        case 'topple':
        case 'cut': {
          const box = this.boxes[this.boxes.length - 1 - taken]
          taken++
          if (!box) break
          const pos = box.getWorldPosition(vec())
          const vel = e.type === 'topple' ? vec(e.dir * 4.5, 3.5, s.speed * 0.5) : vec(1.6, 6, 5)
          this.bits.add(pos, vel, box.userData.color as number, vec(BOX.w, BOX.h, BOX.d), 1.6)
          if (e.type === 'cut') this.gesture = { kind: 'cut', t: 0, side: -1, span: 0.45 }
          break
        }
        case 'swap':
          this.ring.scale.setScalar(2.2)
          break
        case 'askStart':
          // The VP most days; on Friday it may be the CEO.
          this.vp.root.visible = this.flyBox.visible = false
          this.vp = this.riders[e.from]
          this.flyBox = this.fliers[e.from]
          this.vpSide = e.side
          this.vpX = e.side * 13
          this.vpMode = 'in'
          this.vp.root.visible = true
          this.vp.box.visible = true
          this.vp.bang.visible = true
          this.vp.root.rotation.y = e.side > 0 ? Math.PI / 2 : -Math.PI / 2
          this.vpThrow = 0
          break
        case 'askThrown':
          this.vp.box.visible = false
          this.vp.bang.visible = false
          this.flyBox.visible = true
          this.vp.box.getWorldPosition(this.flyFrom)
          this.vpThrow = 1
          break
        case 'askLanded':
          this.flyBox.visible = false
          this.vpMode = 'out'
          this.bits.dust(this.stackTop(), 5, 0.5)
          break
        case 'askBlocked': {
          const from = this.flyBox.visible ? this.flyBox.position.clone() : this.vp.box.getWorldPosition(vec())
          this.flyBox.visible = false
          this.vp.box.visible = false
          this.vp.bang.visible = false
          this.vpMode = 'out'
          this.gesture = { kind: 'no', t: 0, side: e.side, span: 0.4 }
          const mid = this.pm.rig.root.position.clone().add(vec(e.side * 1.0, 1.5, -0.4))
          this.bits.add(from.lerp(mid, 0.6), vec(e.side * 9, 6, 4), PALETTE.note, vec(BOX.w, BOX.h, BOX.d), 1.4)
          this.bits.burst(mid, PALETTE.note, 12, 6)
          this.star(mid)
          break
        }
        case 'dayEnd':
          this.vpMode = this.vpMode === 'hidden' ? 'hidden' : 'out'
          this.flyBox.visible = false
          break
        case 'finish': {
          const at = this.leadPos(s).clone().setY(2.6)
          for (const c of [PALETTE.note, 0xff6b5e, 0x4b5bff, 0x14664e]) this.bits.burst(at, c, 12, 8)
          break
        }
      }
    }
  }

  private pose(a: Actor, s: State, lead: boolean, late: Sample, running: boolean): { pose: Pose; sliding: boolean; y: number; extraX: number } {
    const y = lead ? s.y : late.y
    const vy = lead ? s.vy : late.vy
    const sliding = lead ? s.sliding > 0 : late.slide
    const t = this.clock
    let pose: Pose
    if (sliding) pose = slide()
    else if (y > 0.03) pose = air(vy)
    else if (running) pose = run(this.stride + (lead ? 0 : 1.7))
    else if (s.phase === 'finished') pose = { ...stand(), shLx: 2.9, shRx: 2.9, shLz: -0.3, shRz: 0.3, bodyY: HIP + Math.abs(Math.sin(t * 9)) * 0.12 }
    else pose = stand()

    let extraX = 0
    if (a.isEng) {
      // The left arm is always under the stack.
      if (sliding) Object.assign(pose, { shLx: 1.0, shLz: -0.9, elL: 0.4 })
      else Object.assign(pose, { shLx: 0.35, shLz: -0.8, elL: 1.3 })
    } else {
      if (!sliding && y <= 0.03 && s.phase !== 'finished') Object.assign(pose, { shLx: 0.5, shLz: -0.06, elL: 1.7 })
      const g = this.gesture
      if (g) {
        const k = Math.sin(Math.min(1, g.t / g.span) * Math.PI)
        if (g.kind === 'no') {
          if (g.side > 0) Object.assign(pose, { shRz: 1.5, shRx: 0.25, elR: 0.05 })
          else Object.assign(pose, { shLz: -1.5, shLx: 0.25, elL: 0.05 })
          extraX = g.side * 0.85 * k
        } else {
          Object.assign(pose, { shLz: -1.45, shLx: 0.5, elL: 0.15, shRx: 1.1, shRz: -0.75, elR: 0.3 })
          extraX = -0.8 * k
        }
      }
    }

    // A hit: pitched forward, arms out, knees buckling.
    // Carrying too much: bent at the knees and leaning back against the weight.
    if (a.isEng && !sliding && y <= 0.03) {
      const strain = Math.min(1, load(s) / 5)
      pose.bodyRx += 0.22 * strain
      pose.bodyY -= 0.07 * strain
      pose.knL -= 0.25 * strain
      pose.knR -= 0.25 * strain
    }

    const st = this.stumble * (lead ? 1 : 0.45)
    if (st > 0.01) {
      pose.bodyRx -= 0.8 * st
      pose.headRx += 0.55 * st
      pose.bodyY -= 0.13 * st
      pose.shRz += 1.05 * st
      pose.shRx += Math.sin(t * 30) * 0.7 * st
      pose.knL -= 0.5 * st
      pose.knR -= 0.3 * st
      if (!a.isEng) pose.shLz -= 1.05 * st
    }
    return { pose, sliding, y, extraX }
  }

  /**
   * Bring the scene up to date with the game. `ahead` is how many seconds of
   * play the rules have not stepped through yet; the corridor and everything in
   * it are drawn that much further on, so they glide between steps.
   */
  sync(s: State, dt: number, animate: boolean, ahead = 0): void {
    if (animate) this.clock += dt
    const t = this.clock
    // Between days the squad keeps running down an empty corridor while the light changes.
    const running = s.phase === 'running' || s.phase === 'dayEnd'
    if (animate && s.phase === 'dayEnd') this.coast += s.speed * dt
    const lead = animate && s.phase === 'running' ? s.speed * ahead : 0
    const travel = s.distance + this.coast + lead
    if (animate && running) this.stride += dt * (8.5 + s.speed * 0.45)

    // --- the squad
    // Only while time is moving: held on a menu, the same moment would be recorded
    // sixty times a second and never trimmed.
    if (animate || this.history.length === 0) this.history.push({ t, y: s.y, vy: s.vy, slide: s.sliding > 0 })
    while (this.history.length > 2 && this.history[1].t < t - 0.5) this.history.shift()
    /** What the lead was doing this long ago. */
    const ago = (delay: number) => this.history.find((h) => h.t >= t - delay) ?? this.history[this.history.length - 1]
    const late = ago(0.13)

    if (this.gesture) {
      this.gesture.t += dt
      if (this.gesture.t >= this.gesture.span) this.gesture = null
    }
    this.stumble = Math.max(0, this.stumble - dt * 2.3)
    this.knock = damp(this.knock, 0, 5, dt)
    this.bounce = damp(this.bounce, 0, 11, dt)

    const blink = s.invuln > 0 && Math.floor(t * 18) % 2 === 0
    let engSliding = false
    let leadSliding = false
    for (const a of this.actors) {
      const lead = a.isEng === (s.lead === 'eng')
      const { pose, sliding, y, extraX } = this.pose(a, s, lead, late, running)
      a.rig.blend(pose, 26, dt)
      const p = a.rig.root.position
      p.x = damp(p.x, s.x + a.off + extraX, lead ? 30 : 11, dt)
      p.z = damp(p.z, (lead ? 0 : FOLLOW_Z) + this.knock, 12, dt)
      p.y = y
      a.rig.root.rotation.z = damp(a.rig.root.rotation.z, -s.vx * 0.03, 12, dt)
      a.rig.root.visible = !blink
      a.rig.root.scale.set(1 + this.bounce * 0.5, 1 - this.bounce, 1 + this.bounce * 0.5)
      if (a.isEng) engSliding = sliding
      if (lead) leadSliding = sliding
    }

    // The rest of the team: each copies the lead a beat later, so a jump ripples down the line.
    const team = roster(s)
    this.followers.forEach((f, i) => {
      const root = f.rig.root
      if (!team[f.who]) {
        f.here = false
        root.visible = false
        return
      }
      if (!f.here) {
        // Just joined: run in from behind the camera.
        f.here = true
        root.position.set(s.x + f.x, 0, 11)
      }
      const then = ago(f.delay)
      let pose: Pose
      if (then.slide) pose = slide()
      else if (then.y > 0.03) pose = air(then.vy)
      else if (running) pose = run(this.stride + 2.1 * (i + 2))
      else if (s.phase === 'finished') pose = { ...stand(), shLx: 2.9, shRx: 2.9, shLz: -0.3, shRz: 0.3, bodyY: HIP + Math.abs(Math.sin(t * 9 + i)) * 0.12 }
      else pose = stand()
      const st = this.stumble * 0.3
      pose.bodyRx -= 0.6 * st
      pose.shRz += st
      pose.shLz -= st
      f.rig.blend(pose, 24, dt)
      root.position.x = damp(root.position.x, s.x + f.x, 8 - i, dt)
      root.position.z = damp(root.position.z, f.z + this.knock * 0.5, 4, dt)
      root.position.y = then.y
      root.rotation.z = damp(root.rotation.z, -s.vx * 0.03, 10, dt)
      root.visible = !blink
    })

    // The ponytail trails the head: up in a jump, flat in a slide, bouncing on the run.
    const pmY = this.pm.rig.root.position.y
    const tail = pmY > 0.05 ? 1.3 : this.pm.rig.pose.bodyRx > 0.5 ? -0.9 : running ? 0.45 + Math.sin(this.stride * 2) * 0.3 : 0.1
    this.pm.ponytail.rotation.x = damp(this.pm.ponytail.rotation.x, tail, 14, dt)
    this.pm.ponytail.rotation.z = damp(this.pm.ponytail.rotation.z, s.vx * 0.08, 10, dt)

    if (animate && leadSliding) {
      this.dustT -= dt
      if (this.dustT <= 0) {
        this.dustT = 0.035
        for (const a of this.actors) this.bits.dust(a.rig.root.position.clone().add(vec(0, 0, 0.2)), 1, 0.5)
      }
    }

    // Under a heavy stack the Engineer sweats, more the heavier it gets.
    const weight = load(s)
    if (animate && running && weight > 0) {
      this.sweatT -= dt
      if (this.sweatT <= 0) {
        this.sweatT = Math.max(0.12, 0.5 - weight * 0.06)
        const head = this.eng.rig.root.position.clone().add(vec(rnd(-0.25, 0.25), 1.75, 0))
        this.bits.add(head, vec(rnd(-1.6, 1.6), rnd(1.5, 2.6), rnd(0.5, 2)), 0x7fd3ff, vec(0.07, 0.11, 0.07), 0.45, 12)
      }
    }

    const leader = (s.lead === 'eng' ? this.eng : this.pm).rig.root.position
    this.ring.position.set(leader.x, 0.05, leader.z)
    this.ring.scale.setScalar(damp(this.ring.scale.x, 1, 10, dt))
    this.marker.position.set(leader.x, leader.y + (leadSliding ? 1.25 : 2.2) + Math.sin(t * 5) * 0.05, leader.z)
    this.marker.rotation.y = t * 2

    // --- the stack: held low and tipped back to get under things in a slide
    const want = s.stack.boxes
    while (this.boxes.length > want.length) this.eng.carry.remove(this.boxes.pop()!)
    while (this.boxes.length < want.length) {
      const i = this.boxes.length
      const sameBefore = want.slice(0, i).filter((b) => b === want[i]).length
      const m = makeBox(want[i], sameBefore)
      m.userData.color = boxColor(want[i], sameBefore)
      m.userData.skew = ((i * 37) % 7) * 0.035 - 0.1
      this.eng.carry.add(m)
      this.boxes.push(m)
    }
    const c = this.eng.carry
    c.position.y = damp(c.position.y, engSliding ? 0.34 : 0.92 + (this.eng.rig.pose.bodyY - HIP), 20, dt)
    c.rotation.x = damp(c.rotation.x, engSliding ? 1.0 : 0, 18, dt)
    c.rotation.z = -s.stack.theta
    // With the Designer on the team the boxes sit square; before that they are a little askew.
    this.boxes.forEach((m, i) => {
      m.position.set(s.stack.theta * 0.05 * i, i * BOX_RISE + BOX_RISE / 2, 0)
      m.rotation.y = damp(m.rotation.y, team.designer ? 0 : (m.userData.skew as number), 8, dt)
    })

    // --- obstacles and pickups
    const alive = new Set<number>()
    for (const e of s.entities) {
      alive.add(e.id)
      let p = this.props.get(e.id)
      if (!p) {
        const model = makeProp(e.kind, e.id)
        const shells: THREE.Object3D[] = []
        model.obj.traverse((part) => {
          if (part.userData.ink) shells.push(part)
        })
        p = { model, kind: e.kind, fx: '', t: 0, off: vec(), vel: vec(), spin: vec(), parts: [], yaw: 0, shells, far: false }
        this.props.set(e.id, p)
        this.scene.add(model.obj)
      }
      // An outline doubles what an obstacle costs to draw. Far down the corridor it
      // is thinner than a pixel, so it is only drawn once the obstacle is close.
      const far = e.z > OUTLINE_WITHIN
      if (far !== p.far) {
        p.far = far
        for (const shell of p.shells) shell.visible = !far
      }
      const o = p.model.obj
      if (p.fx !== 'squash') p.model.tick?.(t)
      if (p.fx === '') {
        // Bugs turn to face where they are scuttling. Rolling chairs spin.
        if (e.kind === 'bug') {
          p.yaw = damp(p.yaw, e.moving && e.to !== undefined ? Math.sign(e.to - e.x) * 1.0 : 0, 12, dt)
          o.rotation.y = p.yaw
        } else if (e.kind === 'chair' && e.moving) {
          p.yaw += dt * 5
          o.rotation.y = p.yaw
        }
      }
      if (p.fx !== 'pop') {
        const scared = p.fx === 'gotcha' && p.t < 0.9
        p.model.rigs.forEach((r, i) => r.blend(scared ? { ...stand(), shLx: 2.7, shRx: 2.7, shLz: -0.4, shRz: 0.4, headRy: 0 } : talk(t, e.id + i * 2), 12, dt))
      }
      if (p.fx !== '') this.stepFx(p, dt)
      o.position.set(e.x * LANE + p.off.x, p.off.y, lead - e.z + p.off.z)
      // Once it is behind the camera it is out of the picture, but it would
      // still be drawn into the shadow map until the rules let go of it.
      if (e.z < PASSED && o.visible) o.visible = false
    }
    for (const [id, p] of this.props) {
      if (!alive.has(id)) {
        this.drop(p)
        this.props.delete(id)
      }
    }

    // --- the stakeholder and the thrown ask
    if (this.vpMode !== 'hidden') {
      const target = this.vpMode === 'in' ? this.vpSide * 4.9 : this.vpSide * 16
      const before = this.vpX
      this.vpX = damp(this.vpX, target, this.vpMode === 'in' ? 7 : 3.5, dt)
      const v = (this.vpX - before) / Math.max(dt, 1e-4)
      this.vp.root.position.set(this.vpX, 0, -6.5)
      for (const w of this.vp.wheels) w.rotation.x += v * dt * 4
      this.vp.bang.position.y = 3.1 + Math.sin(t * 10) * 0.12
      this.vpThrow = damp(this.vpThrow, 0, 3, dt)
      const reach = this.vpThrow
      this.vp.rig.blend({ ...stand(), shLx: 0.9 + reach * 1.2, elL: 0.5 - reach * 0.4, shRx: 0.9 + reach * 1.2, elR: 0.5 - reach * 0.4, bodyRx: -0.08 - reach * 0.25, headRy: Math.sin(t * 2) * 0.1 }, 14, dt)
      if (this.vpMode === 'out' && Math.abs(this.vpX) > 14) {
        this.vpMode = 'hidden'
        this.vp.root.visible = false
      }
    }
    if (this.flyBox.visible && s.ask?.phase === 'fly') {
      const k = Math.min(1, s.ask.t / CFG.ask.fly)
      this.flyBox.position.lerpVectors(this.flyFrom, this.stackTop(0.5), k)
      this.flyBox.position.y += Math.sin(k * Math.PI) * 1.7
      this.flyBox.rotation.set(k * 5, k * 3, 0)
    }

    for (const st of this.stars) {
      if (!st.sprite.visible) continue
      st.t += dt
      const k = st.t / 0.26
      st.sprite.scale.setScalar(0.8 + k * 2.4)
      st.sprite.material.opacity = Math.max(0, 1 - k * k)
      st.sprite.material.rotation = k * 0.5
      if (k >= 1) st.sprite.visible = false
    }

    this.env.update(travel, animate ? dt : 0, s.speed, t, dt)
    this.roadmapTex.offset.y = travel / 2.6
    const lit = this.roadmap.material as THREE.MeshBasicMaterial
    lit.opacity = damp(lit.opacity, s.phase === 'running' ? (s.lead === 'pm' ? 0.95 : 0.5) : 0, 8, dt)
    this.roadmap.position.x = damp(this.roadmap.position.x, bestLane(s) * LANE, 10, dt)

    this.bits.update(dt)

    // --- the camera: drops with a slide, punches in on a hit, widens with speed
    this.camX = damp(this.camX, s.x * 0.5, 6, dt)
    this.dip = damp(this.dip, leadSliding ? 1 : 0, 9, dt)
    this.shake = Math.max(0, this.shake - dt * 2.4)
    this.fovKick = damp(this.fovKick, 0, 7, dt)
    const sx = (Math.random() - 0.5) * this.shake * 0.5
    const sy = (Math.random() - 0.5) * this.shake * 0.4
    this.camera.fov = (this.portrait ? 70 : 56) + Math.max(0, s.speed - CFG.baseSpeed) * 0.7 - this.fovKick
    this.camera.updateProjectionMatrix()
    if (this.portrait) this.camera.position.set(this.camX + sx, 5.9 - this.dip * 1.1 + sy, 9.6)
    else this.camera.position.set(this.camX + sx, 4.5 - this.dip * 0.9 + sy, 7.4)
    this.camera.lookAt(this.camX * 0.85, 1.45 - this.dip * 0.2, -9)
  }

  render(): void {
    if (this.composer) this.composer.render()
    else this.renderer.render(this.scene, this.camera)
  }

  /**
   * Keep the game smooth on a device that cannot hold the pace: a thin laptop
   * warming up over a long run, or a very large window. Told how long each frame
   * really took, it draws the scene a step less sharply once frames have been
   * slow for a while, because a softer picture is far better than a slow game.
   *
   * If a step down buys nothing, the cause is something else (a browser saving
   * power by halving its frame rate, say), so the step is undone and it stops trying.
   */
  pace(frame: number): void {
    if (!this.adapting) return
    // A stall (the tab was away, the system hiccuped) is not the game being slow.
    if (frame > 0.25) {
      this.settle = 1
      return
    }
    if (this.settle > 0) {
      this.settle -= frame
      return
    }
    this.frameAvg += (frame - this.frameAvg) * 0.08

    if (this.trial > 0) {
      // Just stepped down: give it a moment, then see whether it helped.
      this.trial -= frame
      if (this.trial > 0) return
      if (this.frameAvg > this.avgBefore * 0.9) {
        // No faster. A screen only shows whole refresh intervals, so one step can
        // cut the work and still not show: a second is tried before concluding that
        // sharpness is not what is holding the game back.
        if (++this.misses >= 2 || this.quality <= MIN_QUALITY) {
          this.quality = this.qualityBefore
          this.adapting = false
          this.resize()
        }
      } else {
        this.misses = 0
      }
      this.slowFor = 0
      return
    }

    this.slowFor = this.frameAvg > SLOW_FRAME ? this.slowFor + frame : 0
    if (this.slowFor < 1.5 || this.quality <= MIN_QUALITY) return
    // While a step is still unproven, remember where sharpness stood before it.
    if (this.misses === 0) {
      this.avgBefore = this.frameAvg
      this.qualityBefore = this.quality
    }
    this.quality = Math.max(MIN_QUALITY, this.quality * 0.8)
    this.slowFor = 0
    this.settle = 0.5
    this.trial = 2
    this.resize()
  }
}
