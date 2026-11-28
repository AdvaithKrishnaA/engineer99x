/**
 * The band on the title sheet: a contribution graph, five rows for the five
 * working days, quiet on the left and busy by the right-hand edge. It is drawn to
 * fit whole squares into whatever width it has, so none is ever cut off.
 */
const ROWS = 5
const CELL = 11
const GAP = 3

/** The same square always gets the same shade, so a resize does not reshuffle it. */
function noise(col: number, row: number): number {
  const n = Math.sin(col * 127.1 + row * 311.7) * 43758.5453
  return n - Math.floor(n)
}

export function drawActivity(el: HTMLElement): void {
  const width = el.clientWidth
  // Hidden (zero width) or already drawn at this size: nothing to do.
  if (!width || el.dataset.width === String(width)) return
  el.dataset.width = String(width)
  const cols = Math.max(1, Math.floor((width + GAP) / (CELL + GAP)))
  el.style.setProperty('--cols', String(cols))
  const cells: HTMLElement[] = []
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < cols; col++) {
      const busy = noise(col, row) * 0.75 + (col / cols) * 0.55
      const level = busy < 0.32 ? 0 : busy < 0.5 ? 1 : busy < 0.7 ? 2 : busy < 0.9 ? 3 : 4
      const cell = document.createElement('i')
      if (level) cell.className = `l${level}`
      cells.push(cell)
    }
  }
  el.replaceChildren(...cells)
}
