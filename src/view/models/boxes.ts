import * as THREE from 'three'
import type { BoxType } from '../../sim/types'
import { geo, mat, outline, part } from '../kit'

/** The tasks themselves: one box each, stacked on the Engineer and thrown by stakeholders. */

/** One ticket box. The stack is the star of the game, so it is drawn large. */
export const BOX = { w: 0.74, h: 0.27, d: 0.56 }
/** How far apart boxes sit in a stack: a box, and a sliver of air. */
export const BOX_RISE = BOX.h + 0.008

const MVP = [0xd7a369, 0xc48f58]
const ASK = [0xf2561d, 0xff6b5e, 0x8a95ff, 0x14664e, 0xc08cf7, 0xffffff]

export function boxColor(type: BoxType, index: number): number {
  return type === 'mvp' ? MVP[index % 2] : ASK[index % ASK.length]
}

const tapeMat = mat(0xf4e7c8)
export function makeBox(type: BoxType, index: number): THREE.Group {
  const g = new THREE.Group()
  const body = part(geo.box(BOX.w, BOX.h, BOX.d), mat(boxColor(type, index)))
  body.receiveShadow = true
  // Packing tape and a ticket label make it read as a parcel, not a brick.
  g.add(body, part(geo.box(0.1, BOX.h + 0.006, BOX.d + 0.006), tapeMat), part(geo.box(0.22, 0.11, 0.01), mat(0xffffff), 0.2, 0, BOX.d / 2 + 0.004))
  outline(body, 0.018)
  return g
}
