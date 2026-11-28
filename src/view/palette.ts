/**
 * The game's colours. A small, loud set, each with a job:
 *
 *   paper   the track, walls and cards: the quiet ground everything sits on
 *   ink     outlines, frames, lane lines, type
 *   blue    the floor, and the Engineer's side of things
 *   lilac   the PM: the roadmap lane, the main buttons
 *   orange  action and attention: NO, the lead marker, asks, chai
 *   green   the team and anything that went well
 *   coral   burnout and anything that hurt
 *   kraft   cardboard: the tasks themselves
 *
 * The CSS custom properties in src/styles/tokens.css mirror these values.
 */
export const C = {
  paper: 0xf7f6f2,
  white: 0xffffff,
  ink: 0x0e0e10,
  dark: 0x1c1c22, // solid dark parts, a shade off the outline so they still read
  blue: 0x4b5bff,
  blueLight: 0x8a95ff,
  blueDeep: 0x2a36c9,
  lilac: 0xc08cf7,
  lilacDeep: 0x8f5fe8,
  orange: 0xf2561d,
  /** A quiet terracotta for the building itself: columns and the wall band. */
  clay: 0xb9765a,
  green: 0x0a3f2f,
  greenBright: 0x14664e, // the mid green: hoodie, plants, tokens
  coral: 0xff6b5e,
  kraft: 0xd9a066,
  kraftDark: 0xb9824a,
}

/** A palette colour as a CSS string, for canvas textures. */
export const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`

/** What the colours are used for in the scene, so models never name a raw one. */
export const PALETTE = {
  sky: 0xf7f6f2,
  eng: 0x14664e,
  engDark: 0x0a3f2f,
  pm: 0x8f5fe8,
  note: 0xf2561d,
  ink: 0x0e0e10,
  bug: 0xff4a3d,
  token: 0x14664e,
  wood: 0xffffff,
  woodDark: 0x1c1c22,
}
