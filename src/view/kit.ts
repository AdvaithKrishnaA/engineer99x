import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Shared building blocks: cached materials and geometry, textures, and baking. */

/**
 * Make something the first time it is asked for and hand back the same one
 * after that. Obstacles come and go all game; anything they can share (a
 * texture, a material that never changes) is made once instead of per obstacle.
 */
export function once<T>(make: () => T): () => T {
  let made: T | undefined
  return () => (made ??= make())
}

/**
 * Cel shading: light falls on every surface in three flat bands instead of a
 * smooth gradient. This one texture is what makes the whole game read as a cartoon.
 */
const bands = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat)
bands.minFilter = bands.magFilter = THREE.NearestFilter
bands.needsUpdate = true

const mats = new Map<string, THREE.MeshToonMaterial>()

export function mat(color: number, opts: { emissive?: number; glass?: number } = {}): THREE.MeshToonMaterial {
  const key = `${color}:${opts.emissive ?? 0}:${opts.glass ?? 1}`
  let m = mats.get(key)
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: bands,
      emissive: opts.emissive ?? 0,
      // Screens and lamps are pushed past white so they glow through the bloom pass.
      emissiveIntensity: opts.emissive ? 3.2 : 0,
      transparent: opts.glass !== undefined,
      opacity: opts.glass ?? 1,
      depthWrite: opts.glass === undefined,
    })
    mats.set(key, m)
  }
  return m
}

/** Chair frames, desk legs, the Segway. In a cartoon, metal is just a cool grey. */
export const metal = (color: number) => mat(color)

let grain: THREE.CanvasTexture | undefined
const woods = new Map<number, THREE.MeshToonMaterial>()

/** Wood with a few bold grain lines, for desks, shelves, crates and beams. */
export function wood(color: number): THREE.MeshToonMaterial {
  let m = woods.get(color)
  if (!m) {
    grain ??= canvasTexture(256, 256, (ctx) => {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 16; i++) {
        const y = hash(i * 3) * 256
        ctx.strokeStyle = `rgba(60,35,10,${0.16 + hash(i) * 0.14})`
        ctx.lineWidth = 2 + hash(i * 7) * 3
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(hash(i * 2) * 60, y)
        ctx.bezierCurveTo(80, y + hash(i * 5) * 14 - 7, 170, y + hash(i * 11) * 14 - 7, 256 - hash(i * 9) * 60, y + hash(i * 13) * 6 - 3)
        ctx.stroke()
      }
    })
    m = new THREE.MeshToonMaterial({ color, map: grain, gradientMap: bands })
    woods.set(color, m)
  }
  return m
}

const ink = new THREE.MeshBasicMaterial({ color: 0x0e0e10, side: THREE.BackSide })

/**
 * Draw an ink line around a model: every solid part gets a slightly larger,
 * inside-out copy in dark ink behind it. Used for the cast and the obstacles;
 * scenery goes without, which keeps the eye on what matters.
 */
export function outline(root: THREE.Object3D, thickness = 0.02): void {
  const solid: THREE.Mesh[] = []
  root.traverse((o) => {
    const m = o as THREE.Mesh
    const material = m.material as THREE.Material | undefined
    if (m.isMesh && !m.userData.ink && material && !material.transparent && (material as THREE.MeshToonMaterial).isMeshToonMaterial) solid.push(m)
  })
  const size = new THREE.Vector3()
  for (const m of solid) {
    m.geometry.computeBoundingBox()
    m.geometry.boundingBox!.getSize(size)
    if (Math.min(size.x, size.y, size.z) < 1e-3) continue
    const shell = new THREE.Mesh(m.geometry, ink)
    shell.userData.ink = true
    // Grow by a fixed width rather than a ratio, so thin parts keep a visible line.
    shell.scale.set(1 + (2 * thickness) / (size.x * m.scale.x), 1 + (2 * thickness) / (size.y * m.scale.y), 1 + (2 * thickness) / (size.z * m.scale.z))
    m.add(shell)
  }
}

const geos = new Map<string, THREE.BufferGeometry>()
function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geos.get(key)
  if (!g) geos.set(key, (g = make()))
  return g as T
}

/** Set while far-off scenery is being built. See `distant`. */
let coarse = false

/**
 * Build something that will only ever be seen from across the room. Round
 * shapes made inside get about a quarter of the usual triangles: a head ten
 * metres away is a few pixels across, and the people at the far desks were most
 * of the triangles in every frame.
 */
export function distant<T>(make: () => T): T {
  coarse = true
  try {
    return make()
  } finally {
    coarse = false
  }
}

/** Fewer sides on a round shape while building distant scenery, never fewer than eight. */
const sides = (n: number) => (coarse ? Math.max(8, Math.round(n * 0.55)) : n)
const lod = () => (coarse ? 'far' : '')

export const geo = {
  box: (w: number, h: number, d: number) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  ball: (r: number) => cached(`s${r}${lod()}`, () => (coarse ? new THREE.SphereGeometry(r, 10, 7) : new THREE.SphereGeometry(r, 18, 14))),
  cyl: (top: number, bottom: number, h: number, seg = 16) => cached(`c${top},${bottom},${h},${sides(seg)}`, () => new THREE.CylinderGeometry(top, bottom, h, sides(seg))),
  capsule: (r: number, len: number) => cached(`p${r},${len}${lod()}`, () => (coarse ? new THREE.CapsuleGeometry(r, len, 3, 8) : new THREE.CapsuleGeometry(r, len, 5, 12))),
  cone: (r: number, h: number, seg = 14) => cached(`k${r},${h},${sides(seg)}`, () => new THREE.ConeGeometry(r, h, sides(seg))),
  /** The top of a sphere, for hair and domes. `cover` is how far down it reaches (0 to 1). */
  cap: (r: number, cover: number) => cached(`h${r},${cover}${lod()}`, () => (coarse ? new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI * cover) : new THREE.SphereGeometry(r, 18, 12, 0, Math.PI * 2, 0, Math.PI * cover))),
  torus: (r: number, tube: number, arc = Math.PI * 2) => cached(`t${r},${tube},${arc}${lod()}`, () => (coarse ? new THREE.TorusGeometry(r, tube, 6, 12, arc) : new THREE.TorusGeometry(r, tube, 8, 22, arc))),
  plane: (w: number, h: number) => cached(`q${w},${h}`, () => new THREE.PlaneGeometry(w, h)),
  disc: (r: number, seg = 28) => cached(`d${r},${seg}`, () => new THREE.CircleGeometry(r, seg)),
  ring: (inner: number, outer: number, seg = 48) => cached(`r${inner},${outer},${seg}`, () => new THREE.RingGeometry(inner, outer, seg)),
  /** A cylinder with no ends, for shafts of light. */
  tube: (top: number, bottom: number, h: number, seg = 28) => cached(`o${top},${bottom},${h},${seg}`, () => new THREE.CylinderGeometry(top, bottom, h, seg, 1, true)),
}


export function part(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  return mesh
}

/** A group holding the given children, optionally placed. */
export function group(children: THREE.Object3D[], x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group()
  g.add(...children)
  g.position.set(x, y, z)
  return g
}

/** The one material every plainly coloured part of the scenery shares: each part's colour travels with its corners. */
const painted = once(() => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: bands }))

/** Is this an ordinary flat-coloured material, with nothing but its colour to tell it from another? */
function plain(material: THREE.Material): material is THREE.MeshToonMaterial {
  const m = material as THREE.MeshToonMaterial
  return m.isMeshToonMaterial === true && !m.map && !m.transparent && m.emissiveIntensity === 0
}

/**
 * Collapse a static model into as few meshes as it can be drawn with. Scenery
 * is built from dozens of small parts in a handful of colours. Everything plainly
 * coloured becomes a single mesh, with each part's colour written onto its
 * corners; only what needs a material of its own (a glowing screen, glass)
 * stays separate. A desk with two people at it goes from a dozen draw calls to
 * two or three, and it is drawn twice a frame: once for the picture, once for
 * the shadows.
 */
export function bake(src: THREE.Object3D, castShadow = true): THREE.Group {
  src.updateMatrixWorld(true)
  const inverse = new THREE.Matrix4().copy(src.matrixWorld).invert()
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>()
  src.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const g = m.geometry.clone()
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, m.matrixWorld))
    let material = m.material as THREE.Material
    if (plain(material)) {
      const { r, g: green, b } = material.color
      const n = g.attributes.position.count
      const colours = new Float32Array(n * 3)
      for (let k = 0; k < n; k++) colours.set([r, green, b], k * 3)
      g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
      material = painted()
    }
    const list = byMaterial.get(material) ?? []
    list.push(g)
    byMaterial.set(material, list)
  })
  const out = new THREE.Group()
  for (const [material, parts] of byMaterial) {
    // Kept indexed wherever every part is: corners are shared instead of repeated,
    // which makes the merged mesh several times smaller for the same picture.
    const list = parts.every((g) => g.index) ? parts : parts.map((g) => (g.index ? g.toNonIndexed() : g))
    const mesh = new THREE.Mesh(mergeGeometries(list), material)
    // Glass does not throw a solid shadow.
    mesh.castShadow = castShadow && !material.transparent
    mesh.receiveShadow = true
    out.add(mesh)
  }
  return out
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

export function labelTexture(text: string, bg: string, fg: string, w = 256, h = 96, size = 40): THREE.CanvasTexture {
  return canvasTexture(
    w,
    h,
    (ctx) => {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = fg
      ctx.font = `800 ${size}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, w / 2, h / 2 + 2)
    },
    false,
  )
}

const bubbles = new Map<string, THREE.CanvasTexture>()

/**
 * A speech bubble that always faces the camera. There are only a handful of
 * lines, so each is drawn once and reused; the sprite's own material is the
 * caller's to dispose of.
 */
export function bubble(text: string): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(text), depthTest: false, transparent: true }))
  s.scale.set(2.6, 0.65, 1)
  s.renderOrder = 10
  return s
}

function bubbleTexture(text: string): THREE.CanvasTexture {
  const known = bubbles.get(text)
  if (known) return known
  const w = 512
  const h = 128
  const tex = canvasTexture(
    w,
    h,
    (ctx) => {
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = '#0E0E10'
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.roundRect(6, 6, w - 12, h - 12, 54)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#0E0E10'
      ctx.font = '800 54px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, w / 2, h / 2 + 3)
    },
    false,
  )
  bubbles.set(text, tex)
  return tex
}

/** A comic impact star. */
export function starTexture(): THREE.CanvasTexture {
  return canvasTexture(
    128,
    128,
    (ctx) => {
      ctx.translate(64, 64)
      ctx.fillStyle = '#f2561d'
      ctx.strokeStyle = '#0E0E10'
      ctx.lineWidth = 5
      ctx.lineJoin = 'round'
      ctx.beginPath()
      for (let i = 0; i < 20; i++) {
        const r = i % 2 ? 30 : 58
        const a = (i / 20) * Math.PI * 2
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    },
    false,
  )
}

/** A vector, in fewer keystrokes. */
export const vec = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

export const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))

/** Deterministic 0..1 from an integer, so scenery looks the same every run. */
export const hash = (n: number) => {
  const v = Math.sin(n * 12.9898) * 43758.5453
  return v - Math.floor(v)
}
