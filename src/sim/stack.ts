import { CFG } from './config'
import { roster } from './team'
import type { BoxType, State } from './types'

const S = CFG.stack

/** Shove the stack sideways. Taller stacks take the same shove harder. */
export function kick(s: State, amount: number): void {
  const steady = roster(s).designer ? CFG.team.designer.kick : 1
  s.stack.omega += amount * steady * (1 + S.kickPerBox * s.stack.boxes.length)
}

function removeTop(s: State): BoxType | undefined {
  if (s.stack.boxes.length <= 1) return undefined
  return s.stack.boxes.pop()
}

/** The PM lifts the top box off. Returns false if there is nothing to take. */
export function cutTop(s: State): boolean {
  const box = removeTop(s)
  if (!box) return false
  s.stack.theta *= 0.6
  s.stack.omega *= 0.4
  s.stats.boxesCut++
  s.events.push({ type: 'cut', box })
  return true
}

/**
 * The stack is one inverted pendulum: a spring pulls it upright, every box
 * added weakens that spring, and past the tipping angle the top box goes.
 */
export function stepStack(s: State, dt: number): void {
  const st = s.stack
  const n = st.boxes.length
  const stiffness = (S.stiffness * (roster(s).designer ? CFG.team.designer.stiffness : 1)) / (1 + S.softenPerBox * n)
  const accel = -stiffness * st.theta - S.damping * st.omega
  st.omega += accel * dt
  st.theta += st.omega * dt
  st.toppleCooldown = Math.max(0, st.toppleCooldown - dt)

  if (Math.abs(st.theta) > S.toppleAngle) {
    const dir = st.theta > 0 ? 1 : -1
    if (st.toppleCooldown <= 0) {
      const box = removeTop(s)
      if (box) {
        s.stats.boxesDropped++
        s.burnout += CFG.burnout.topple
        s.streak = 0
        s.events.push({ type: 'topple', dir, box })
        st.toppleCooldown = S.toppleCooldown
        st.theta *= 0.55
        st.omega *= 0.3
        return
      }
    }
    // Nothing left to drop (or just dropped one): hold at the limit.
    st.theta = dir * S.toppleAngle
    if (st.omega * dir > 0) st.omega = 0
  }
}
