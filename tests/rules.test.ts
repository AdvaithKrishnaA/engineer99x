import { describe, expect, it } from 'vitest'
import { CFG } from '../src/sim/config'
import { bestLane } from '../src/sim/roadmap'
import { command } from '../src/sim/sim'
import { lab, put, run } from './helpers'

describe('who leads decides what hurts', () => {
  it('the Engineer squashes bugs', () => {
    const s = lab()
    put(s, 'bug')
    const ev = run(s, 1)
    expect(ev.some((e) => e.type === 'squash')).toBe(true)
    expect(s.stats.bugsSquashed).toBe(1)
    expect(s.stats.hits).toBe(0)
  })

  it('a bug hurts the PM', () => {
    const s = lab()
    command(s, 'swap')
    put(s, 'bug')
    run(s, 1)
    expect(s.stats.hits).toBe(1)
    expect(s.burnout).toBeGreaterThan(CFG.burnout.bug - 2)
  })

  it('the PM pops meetings', () => {
    const s = lab()
    command(s, 'swap')
    put(s, 'meeting')
    run(s, 1)
    expect(s.stats.meetingsPopped).toBe(1)
    expect(s.stats.hits).toBe(0)
  })

  it('a meeting hurts the Engineer', () => {
    const s = lab()
    put(s, 'meeting')
    run(s, 1)
    expect(s.stats.meetingsSat).toBe(1)
  })

  it('swapping in time saves you', () => {
    const s = lab()
    put(s, 'meeting', 0, 8)
    command(s, 'swap')
    run(s, 1)
    expect(s.stats.hits).toBe(0)
  })
})

describe('moves', () => {
  it('jumping clears a chair, running into it does not', () => {
    const a = lab()
    put(a, 'chair', 0, 3)
    command(a, 'jump')
    run(a, 1)
    expect(a.stats.hits).toBe(0)

    const b = lab()
    put(b, 'chair', 0, 3)
    run(b, 1)
    expect(b.stats.hits).toBe(1)
  })

  it('sliding clears an invite, jumping into it does not', () => {
    const a = lab()
    put(a, 'invite', 0, 3)
    command(a, 'slide')
    run(a, 1)
    expect(a.stats.hits).toBe(0)

    const b = lab()
    put(b, 'invite', 0, 3)
    command(b, 'jump')
    run(b, 1)
    expect(b.stats.hits).toBe(1)
  })

  it('changing lane avoids a crate', () => {
    const s = lab()
    put(s, 'crate', 0, 8)
    command(s, 'left')
    run(s, 1.2)
    expect(s.stats.hits).toBe(0)
    expect(s.lane).toBe(-1)
  })

  it('cannot leave the track', () => {
    const s = lab()
    command(s, 'left')
    command(s, 'left')
    command(s, 'left')
    expect(s.lane).toBe(-1)
  })
})

describe('asks and No', () => {
  it('an ask nobody refuses lands on the stack', () => {
    const s = lab()
    s.askTimer = 0.1
    const ev = run(s, 0.2 + CFG.ask.warn + CFG.ask.fly + 0.1)
    s.askTimer = 1e9
    expect(ev.some((e) => e.type === 'askLanded')).toBe(true)
    expect(s.stack.boxes).toEqual(['mvp', 'mvp', 'mvp', 'ask'])
  })

  it('No blocks it and costs one charge', () => {
    const s = lab()
    s.askTimer = 0.1
    run(s, 0.5)
    expect(s.ask).not.toBeNull()
    command(s, 'noDown')
    command(s, 'noUp')
    s.askTimer = 1e9
    run(s, 3)
    expect(s.stack.boxes.length).toBe(3)
    expect(s.noCharges).toBe(CFG.no.start - 1)
    expect(s.stats.asksDeclined).toBe(1)
  })

  it('with no charges left the ask gets through', () => {
    const s = lab()
    s.noCharges = 0
    s.askTimer = 0.1
    run(s, 0.5)
    command(s, 'noDown')
    command(s, 'noUp')
    s.askTimer = 1e9
    run(s, 3)
    expect(s.stack.boxes.length).toBe(4)
  })

  it('a merge token refills a charge', () => {
    const s = lab()
    s.noCharges = 1
    put(s, 'token')
    run(s, 1)
    expect(s.noCharges).toBe(2)
  })

  it('holding No with nothing to refuse cuts the top task, once per hold, for one charge', () => {
    const s = lab()
    s.stack.boxes.push('ask', 'ask')
    command(s, 'noDown')
    run(s, 2)
    expect(s.stack.boxes.length).toBe(4)
    expect(s.stats.boxesCut).toBe(1)
    expect(s.noCharges).toBe(CFG.no.start - 1)
  })

  it('with no charges left there is nothing to cut with', () => {
    const s = lab()
    s.stack.boxes.push('ask', 'ask')
    s.noCharges = 0
    command(s, 'noDown')
    const ev = run(s, 1)
    expect(s.stack.boxes.length).toBe(5)
    expect(ev.some((e) => e.type === 'noEmpty')).toBe(true)
  })

  it('a quick tap with nothing to refuse does nothing', () => {
    const s = lab()
    command(s, 'noDown')
    run(s, 0.1)
    command(s, 'noUp')
    run(s, 1)
    expect(s.stack.boxes.length).toBe(3)
    expect(s.noCharges).toBe(CFG.no.start)
  })

  it('starts one charge short, so the first token of the week is worth collecting', () => {
    const s = lab()
    expect(s.noCharges).toBe(CFG.no.max - 1)
    put(s, 'token')
    run(s, 1)
    expect(s.noCharges).toBe(CFG.no.max)
  })
})

describe('things that move', () => {
  it('a scuttling bug ends up in the next lane, and the roadmap knew', () => {
    const s = lab()
    s.entities.push({ id: s.nextId++, kind: 'bug', lane: 0, z: 40, resolved: false, x: 0, to: 1, moveAt: CFG.movers.scuttleAt, moveTime: CFG.movers.scuttleTime })
    command(s, 'swap') // PM in front: the bug is a threat
    run(s, 0.9) // close enough for the roadmap to care, not yet moved
    expect(s.entities[0].lane).toBe(0)
    expect(bestLane(s)).toBe(0) // staying put is right: it will be gone from here
    const ev = run(s, 3)
    expect(ev.some((e) => e.type === 'scuttle')).toBe(true)
    expect(s.stats.hits).toBe(0)
  })

  it('it hurts if you follow it', () => {
    const s = lab()
    s.entities.push({ id: s.nextId++, kind: 'crate', lane: 0, z: 40, resolved: false, x: 0, to: 1, moveAt: 30, moveTime: 0.4 })
    command(s, 'right')
    run(s, 4)
    expect(s.stats.hits).toBe(1)
  })
})

describe('combos and stumbles', () => {
  it('a run of clean plays multiplies the score, and a hit resets it', () => {
    const s = lab()
    for (let i = 0; i < CFG.combo.every; i++) put(s, 'bug', 0, 4 + i * 6)
    const ev = run(s, 3)
    expect(ev.some((e) => e.type === 'combo' && e.mult === 2)).toBe(true)
    put(s, 'crate', 0, 3)
    run(s, 1)
    expect(s.streak).toBe(0)
  })

  it('a hit never slows the run down', () => {
    const clean = lab()
    run(clean, 2)
    const hit = lab()
    put(hit, 'crate', 0, 2)
    run(hit, 2)
    expect(hit.stats.hits).toBe(1)
    expect(hit.distance).toBeCloseTo(clean.distance)
  })
})
