import { describe, expect, it } from 'vitest'
import { CFG } from '../src/sim/config'
import { command } from '../src/sim/sim'
import { roster } from '../src/sim/team'
import { lab, put, run } from './helpers'

describe('how the PM helps', () => {
  it('earns No charges back over time, faster when leading', () => {
    const a = lab()
    a.noCharges = 0
    run(a, CFG.no.regenSeconds + 0.5)
    expect(a.noCharges).toBe(1)

    const b = lab()
    b.noCharges = 0
    command(b, 'swap')
    run(b, CFG.no.regenSeconds / CFG.no.regenBoostPmLeads + 0.5)
    expect(b.noCharges).toBe(1)
  })

  it('sees an ask coming sooner when leading', () => {
    const warn = (lead: 'eng' | 'pm') => {
      const s = lab()
      if (lead === 'pm') command(s, 'swap')
      s.askTimer = 0.05
      run(s, 0.2)
      return s.ask!.warn
    }
    expect(warn('pm')).toBeGreaterThan(warn('eng'))
  })

  it('wins a little burnout back by cancelling a meeting', () => {
    const s = lab()
    command(s, 'swap')
    s.burnout = 40
    put(s, 'meeting', 0, 1)
    run(s, 0.3)
    expect(s.burnout).toBeLessThan(40 + CFG.burnout.pop + 0.5)
  })
})

describe('the rest of the team', () => {
  const onDay = (day: number) => {
    const s = lab()
    s.day = day
    return s
  }

  it('joins one a day: the Designer on Tuesday, QA on Wednesday', () => {
    expect(roster(onDay(1))).toEqual({ pm: true, designer: false, qa: false })
    expect(roster(onDay(2))).toEqual({ pm: true, designer: true, qa: false })
    expect(roster(onDay(3))).toEqual({ pm: true, designer: true, qa: true })
  })

  it('stays for every week after the first', () => {
    const s = onDay(1)
    s.week = 2
    expect(roster(s)).toEqual({ pm: true, designer: true, qa: true })
  })

  it('the Designer steadies the stack', () => {
    const lean = (day: number) => {
      const s = onDay(day)
      for (let i = 0; i < 4; i++) s.stack.boxes.push('ask')
      command(s, 'left')
      let peak = 0
      run(s, 1, (st) => {
        peak = Math.max(peak, Math.abs(st.stack.theta))
      })
      return peak
    }
    expect(lean(2)).toBeLessThan(lean(1) * 0.9)
  })

  it('QA takes the sting out of bugs', () => {
    const bite = (day: number) => {
      const s = onDay(day)
      command(s, 'swap')
      put(s, 'bug', 0, 1)
      run(s, 0.2)
      return s.burnout
    }
    expect(bite(3)).toBeLessThan(bite(2) - 5)
  })

  it('the CEO only turns up on Friday, and his ask is worth two tasks', () => {
    const asksOn = (day: number) => {
      const s = onDay(day)
      const seen = new Set<string>()
      for (let i = 0; i < 40; i++) {
        s.ask = null
        s.askTimer = 0.01
        run(s, 0.05)
        seen.add(`${s.ask!.from}:${s.ask!.tasks}`)
      }
      return [...seen].sort()
    }
    expect(asksOn(4)).toEqual(['vp:1'])
    expect(asksOn(5)).toEqual(['ceo:2', 'vp:1'])
  })

  it('an unrefused CEO ask puts two tasks on the stack', () => {
    const s = onDay(5)
    s.askTimer = 0.01
    run(s, 0.05)
    s.ask!.from = 'ceo'
    s.ask!.tasks = 2
    s.askTimer = 1e9
    run(s, 3.5)
    expect(s.stack.boxes.length).toBe(5)
  })
})
