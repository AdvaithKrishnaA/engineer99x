import { describe, expect, it } from 'vitest'
import { CFG } from '../src/sim/config'
import { command, load } from '../src/sim/sim'
import type { Command } from '../src/sim/types'
import { lab, run } from './helpers'

describe('the stack', () => {
  it('three boxes survive a lane change', () => {
    const s = lab()
    command(s, 'left')
    run(s, 2)
    expect(s.stats.boxesDropped).toBe(0)
  })

  it('three boxes survive weaving across the whole track', () => {
    const s = lab()
    const moves: Command[] = ['left', 'right', 'right', 'left', 'left', 'right']
    let i = 0
    let next = 0
    run(s, 4, (st) => {
      if (st.time >= next && i < moves.length) {
        next += 0.45
        return [moves[i++]]
      }
    })
    expect(s.stats.boxesDropped).toBe(0)
  })

  it('a tall stack drops boxes when thrown about', () => {
    const s = lab()
    for (let i = 0; i < 7; i++) s.stack.boxes.push('ask')
    command(s, 'right')
    run(s, 3) // one gentle move is fine, even at ten boxes
    expect(s.stats.boxesDropped).toBe(0)
    command(s, 'left')
    run(s, 0.2)
    command(s, 'left') // straight across the track is not
    run(s, 2)
    expect(s.stats.boxesDropped).toBeGreaterThan(0)
  })

  it('never drops the last box', () => {
    const s = lab()
    s.stack.boxes = ['mvp']
    s.stack.omega = 50
    run(s, 2)
    expect(s.stack.boxes.length).toBe(1)
  })

  it('settles back upright when left alone', () => {
    const s = lab()
    command(s, 'right')
    run(s, 4)
    expect(Math.abs(s.stack.theta)).toBeLessThan(0.01)
  })
})

describe('a heavy stack', () => {
  it('costs nothing up to the free weight', () => {
    const s = lab()
    while (s.stack.boxes.length < CFG.load.free) s.stack.boxes.push('ask')
    s.burnout = 30
    run(s, 5)
    expect(s.burnout).toBeLessThan(30)
    expect(load(s)).toBe(0)
  })

  it('wears you down faster than you recover once it is big', () => {
    const s = lab()
    while (s.stack.boxes.length < CFG.load.free + 4) s.stack.boxes.push('ask')
    s.burnout = 30
    const ev = run(s, 5)
    expect(s.burnout).toBeGreaterThan(30)
    expect(ev.filter((e) => e.type === 'heavy').length).toBe(1)
  })

  it('takes height off the jump, but never so much that a chair cannot be cleared', () => {
    const apex = (boxes: number) => {
      const s = lab()
      while (s.stack.boxes.length < boxes) s.stack.boxes.push('ask')
      command(s, 'jump')
      let top = 0
      run(s, 1, (st) => {
        top = Math.max(top, st.y)
      })
      return top
    }
    expect(apex(9)).toBeLessThan(apex(3))
    expect(apex(CFG.stack.max)).toBeGreaterThan(1)
  })

  it('cutting a task takes the weight off again', () => {
    const s = lab()
    while (s.stack.boxes.length < CFG.load.free + 1) s.stack.boxes.push('ask')
    expect(load(s)).toBe(1)
    command(s, 'noDown')
    run(s, 1)
    expect(load(s)).toBe(0)
  })
})
