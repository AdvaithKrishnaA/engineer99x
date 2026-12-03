import * as THREE from 'three'
import { vec } from './kit'
import { BOX_RISE, makeBox, makeCEO, makeDesigner, makeEngineer, makePM, makeProp, makeQA, makeVP, type Rider } from './models'
import { stand, type Pose, type Rig } from './rig'

/**
 * Photograph the cast and the props, one at a time, against nothing. The
 * instructions, the day cards and the end screen use these pictures, so what
 * they show is exactly what turns up in the game. Returns PNG data URLs by name.
 */
export function takePortraits(renderer: THREE.WebGLRenderer): Record<string, string> {
  const size = 320
  const target = new THREE.WebGLRenderTarget(size, size)
  const studio = new THREE.Scene()
  studio.add(new THREE.HemisphereLight(0xffffff, 0x8f9bb5, 1.7))
  const key = new THREE.DirectionalLight(0xffffff, 2.4)
  studio.add(key)
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60)
  // The target holds linear colour; images want sRGB.
  const toSrgb = new Uint8ClampedArray(256)
  for (let i = 0; i < 256; i++) {
    const c = i / 255
    toSrgb[i] = Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255)
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const pixels = new Uint8Array(size * size * 4)
  const oldColor = renderer.getClearColor(new THREE.Color())
  const oldAlpha = renderer.getClearAlpha()

  /**
   * `side` is which way the subject faces: people face -z, obstacles face +z.
   * `turn` swings the camera round it. The camera backs off exactly as far as
   * it takes for every corner of the subject to be in the picture, with a little
   * air around it, so nothing is ever cropped; `zoom` above 1 moves in closer.
   */
  const shoot = (obj: THREE.Object3D, side: 1 | -1, turn = 0.5, zoom = 1): string => {
    studio.add(obj)
    obj.updateMatrixWorld(true)
    // Measured over what will actually be drawn: a part that is hidden for the
    // shot (a stakeholder's "!" sign) should not leave an empty space in the picture.
    const box = new THREE.Box3()
    obj.traverseVisible((o) => {
      if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) box.expandByObject(o)
    })
    const c = box.getCenter(vec())
    const half = box.getSize(vec()).multiplyScalar(0.5)
    // From the middle of the subject towards the camera, and the camera's own right and up.
    const towards = vec(Math.sin(turn), 0.2, side * Math.cos(turn)).normalize()
    const right = vec(0, 1, 0).cross(towards).normalize()
    const up = towards.clone().cross(right)
    const spread = Math.tan(THREE.MathUtils.degToRad(13))
    let dist = 0
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corner = vec(sx * half.x, sy * half.y, sz * half.z)
          const across = Math.max(Math.abs(corner.dot(right)), Math.abs(corner.dot(up)))
          dist = Math.max(dist, corner.dot(towards) + across / spread)
        }
      }
    }
    dist = (dist * 1.06) / zoom
    cam.position.copy(c).addScaledVector(towards, dist)
    cam.lookAt(c)
    key.position.copy(cam.position).add(vec(-2, 3, 0))
    key.target = obj
    renderer.setRenderTarget(target)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(studio, cam)
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
    studio.remove(obj)
    const img = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) {
      const from = (size - 1 - y) * size * 4
      const to = y * size * 4
      for (let x = 0; x < size * 4; x += 4) {
        img.data[to + x] = toSrgb[pixels[from + x]]
        img.data[to + x + 1] = toSrgb[pixels[from + x + 1]]
        img.data[to + x + 2] = toSrgb[pixels[from + x + 2]]
        img.data[to + x + 3] = pixels[from + x + 3]
      }
    }
    ctx.putImageData(img, 0, 0)
    return canvas.toDataURL('image/png')
  }

  const engineer = (boxes: number, lean: number) => {
    const e = makeEngineer()
    e.rig.set({ ...stand(), shLx: 0.35, shLz: -0.8, elL: 1.3 })
    e.carry.rotation.z = lean
    for (let i = 0; i < boxes; i++) {
      const b = makeBox(i < 3 ? 'mvp' : 'ask', i < 3 ? i : i - 3)
      b.position.set(0, i * BOX_RISE + BOX_RISE / 2, 0)
      e.carry.add(b)
    }
    return e.rig.root
  }
  const person = (rig: Rig, pose: Partial<Pose> = {}) => {
    rig.set({ ...stand(), ...pose })
    return rig.root
  }
  const riderShot = (r: Rider) => {
    r.bang.visible = false
    return r.root
  }
  const pmShot = makePM()
  // The cup alone, without the beam of light it stands in or the glow behind it:
  // both are made for the moving scene and come out as a grey square in a still.
  const cup = makeProp('chai', 6).obj.children[1]
  for (const glow of cup.children.filter((o) => (o as THREE.Sprite).isSprite)) cup.remove(glow)
  const tasks = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const b = makeBox(i < 2 ? 'mvp' : 'ask', i)
    b.position.set(i === 1 ? 0.05 : 0, i * BOX_RISE + BOX_RISE / 2, 0)
    b.rotation.y = (i - 1) * 0.14
    tasks.add(b)
  }

  const out: Record<string, string> = {
    eng: shoot(engineer(3, 0), -1, -0.55),
    engHeavy: shoot(engineer(9, -0.16), -1, -0.55),
    pm: shoot(person(pmShot.rig, { shLx: 0.5, shLz: -0.06, elL: 1.7, shRz: 1.3, elR: 0.1 }), -1),
    designer: shoot(person(makeDesigner(), { shRx: 0.6, elR: 1.5 }), -1),
    qa: shoot(person(makeQA(), { shRx: 0.9, elR: 1.2, shRz: 0.3 }), -1),
    vp: shoot(riderShot(makeVP()), -1, 0.6),
    ceo: shoot(riderShot(makeCEO()), -1, 0.6),
    bug: shoot(makeProp('bug', 1).obj, 1, 0.6),
    meeting: shoot(makeProp('meeting', 2).obj, 1, 0.4),
    chair: shoot(makeProp('chair', 3).obj, 1, 0.7),
    invite: shoot(makeProp('invite', 4).obj, 1, 0.3),
    crate: shoot(makeProp('crate', 5).obj, 1, 0.6),
    tasks: shoot(tasks, 1, 0.6),
    chai: shoot(cup, 1, 0.4, 1.15),
  }

  renderer.setRenderTarget(null)
  renderer.setClearColor(oldColor, oldAlpha)
  target.dispose()
  return out
}
