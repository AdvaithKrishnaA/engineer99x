/**
 * Everything the game remembers between visits. All of it lives in this browser
 * and nowhere else: the best run, whether sound is muted, and whether the guide
 * has been read. Private windows and blocked storage are fine; every read falls
 * back to a default and every write is allowed to fail quietly.
 */
const PREFIX = 'engineer99x.'

export function recall(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key)
  } catch {
    return null
  }
}

export function remember(key: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + key, value)
  } catch {
    // Nothing to do: it simply will not survive a reload.
  }
}

export const recallFlag = (key: string): boolean => recall(key) === '1'
export const rememberFlag = (key: string, on: boolean): void => remember(key, on ? '1' : '0')

export interface Best {
  score: number
  week: number
}

export function loadBest(): Best {
  try {
    const raw = JSON.parse(recall('best') ?? 'null')
    // Early builds saved the week under the name "sprint".
    const week = raw?.week ?? raw?.sprint
    if (typeof raw?.score === 'number' && typeof week === 'number') return { score: raw.score, week }
  } catch {
    // A value this code did not write. Start again from nothing.
  }
  return { score: 0, week: 0 }
}

export function saveBest(best: Best): void {
  remember('best', JSON.stringify(best))
}
