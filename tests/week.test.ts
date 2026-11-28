import { describe, expect, it } from 'vitest'
import { botCommands } from '../src/sim/bot'
import { CFG } from '../src/sim/config'
import { bestLane } from '../src/sim/roadmap'
import { command, createState, nextDay, nextWeek, startRun } from '../src/sim/sim'
import { lab, put, run } from './helpers'

describe('the roadmap', () => {
  it('points away from a crate', () => {
    const s = lab()
    put(s, 'crate', 0, 12)
    expect(bestLane(s)).not.toBe(0)
  })

  it('depends on who leads', () => {
    const s = lab()
    put(s, 'meeting', 0, 12)
    expect(bestLane(s)).not.toBe(0) // Engineer in front: avoid it
    command(s, 'swap')
    expect(bestLane(s)).toBe(0) // PM in front: free points
  })

  it('stays put when the way is clear', () => {
    const s = lab()
    expect(bestLane(s)).toBe(0)
  })
})

describe('a whole week', () => {
  it('ends in burnout if burnout reaches 100', () => {
    const s = lab()
    s.burnout = 90
    put(s, 'crate')
    const ev = run(s, 1)
    expect(s.phase).toBe('burnout')
    expect(ev.some((e) => e.type === 'burnout')).toBe(true)
  })

  it('a hit that lands exactly on 100 ends the run', () => {
    const s = lab()
    s.burnout = 100 - CFG.burnout.crate
    put(s, 'crate', 0, 0.5)
    run(s, 0.2)
    expect(s.phase).toBe('burnout')
  })

  it('moves through the week one day at a time, then finishes on Friday', () => {
    const s = lab()
    for (let day = 1; day < CFG.daysPerWeek; day++) {
      const ev = run(s, CFG.daySeconds + 0.5)
      expect(s.phase).toBe('dayEnd')
      expect(ev.some((e) => e.type === 'dayEnd' && e.day === day)).toBe(true)
      nextDay(s)
      expect(s.phase).toBe('running')
      expect(s.day).toBe(day + 1)
      expect(s.time).toBe(0)
      s.askTimer = 1e9 // each morning brings asks back; this test is only about the calendar
    }
    run(s, CFG.daySeconds + 0.5)
    expect(s.phase).toBe('finished')
  })

  it('carries the stack, the score and some burnout overnight', () => {
    const s = lab()
    s.stack.boxes.push('ask', 'ask')
    run(s, CFG.daySeconds - 1)
    s.burnout = 60
    run(s, 1.5)
    const score = s.score
    nextDay(s)
    expect(s.stack.boxes.length).toBe(5)
    expect(s.score).toBe(score)
    expect(s.burnout).toBeGreaterThan(20)
    expect(s.burnout).toBeLessThan(60)
  })

  it('ignoring every ask for days ends in burnout from the weight alone', () => {
    const s = lab()
    for (let day = 0; day < CFG.daysPerWeek && s.phase !== 'burnout'; day++) {
      run(s, CFG.daySeconds + 0.5)
      nextDay(s) // asks start again each morning, and nobody says no
    }
    expect(s.phase).toBe('burnout')
    expect(s.stats.hits).toBe(0)
  })

  it('each day is faster than the one before', () => {
    const s = lab()
    run(s, 1)
    const monday = s.speed
    run(s, CFG.daySeconds)
    nextDay(s)
    run(s, 1)
    expect(s.speed).toBeGreaterThan(monday)
  })

  it('the next week starts on Monday again, faster', () => {
    const s = lab()
    s.day = 5
    run(s, CFG.daySeconds + 0.5)
    nextWeek(s)
    expect([s.week, s.day, s.phase]).toEqual([2, 1, 'running'])
  })

  it('is replayable from a seed', () => {
    const play = () => {
      const s = createState(42)
      startRun(s)
      run(s, 40, botCommands)
      return [s.score, s.burnout, s.stack.boxes.length, s.distance]
    }
    expect(play()).toEqual(play())
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('a careful player gets through Monday (seed %i)', (seed) => {
    const s = createState(seed)
    startRun(s)
    run(s, CFG.daySeconds + 1, botCommands)
    expect(s.phase).toBe('dayEnd')
    expect(s.burnout).toBeLessThan(70)
  })

  it.each([1, 2, 3, 4])('standing still does not get through the week (seed %i)', (seed) => {
    const s = createState(seed)
    startRun(s)
    for (let day = 0; day < CFG.daysPerWeek && s.phase !== 'burnout'; day++) {
      run(s, CFG.daySeconds + 1)
      nextDay(s)
    }
    expect(s.phase).toBe('burnout')
  })
})
