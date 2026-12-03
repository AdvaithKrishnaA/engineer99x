import type { GameEvent, State } from '../sim/types'
import { recallFlag, rememberFlag } from '../storage'

/**
 * Every sound in the game is synthesised here with the Web Audio API: no audio
 * files, nothing to download. Effects are short tones and filtered noise; the
 * music is a four-bar loop of drums, bass and an arpeggio whose key and tempo
 * change with the day of the week.
 */

/** How far ahead of the clock the music is queued, in seconds. */
const LOOKAHEAD = 0.25
/** The order the arpeggio walks through a chord. */
const ARP = [0, 1, 2, 1, 0, 2, 1, 2]

type Wave = OscillatorType
type Mode = 'menu' | 'play' | 'low'

interface ToneOpts {
  type?: Wave
  vol?: number
  to?: number
  at?: number
  attack?: number
}

interface NoiseOpts {
  vol?: number
  at?: number
  filter?: BiquadFilterType
  from?: number
  to?: number
}

/** One day's music: tempo, and four chords as semitone offsets from A2 (root, third, fifth). */
interface Tune {
  bpm: number
  chords: number[][]
  arp: Wave
}

const TUNES: Tune[] = [
  // Monday, C major: bright and unhurried.
  { bpm: 112, arp: 'triangle', chords: [[3, 7, 10], [0, 3, 7], [8, 12, 15], [10, 14, 17]] },
  // Tuesday, F major: a little busier.
  { bpm: 118, arp: 'triangle', chords: [[8, 12, 15], [5, 8, 12], [1, 5, 8], [3, 7, 10]] },
  // Wednesday, A minor: heads down.
  { bpm: 124, arp: 'square', chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]] },
  // Thursday, D minor: crunch.
  { bpm: 132, arp: 'square', chords: [[5, 8, 12], [1, 5, 8], [10, 13, 17], [0, 4, 7]] },
  // Friday, E minor: urgent.
  { bpm: 142, arp: 'sawtooth', chords: [[7, 10, 14], [3, 7, 10], [5, 9, 12], [2, 6, 9]] },
]

const hz = (semitonesFromA2: number) => 110 * Math.pow(2, semitonesFromA2 / 12)

export class Sound {
  muted = false
  private ctx: AudioContext | null = null
  private master!: GainNode
  private music!: GainNode
  private sfx!: GainNode
  private hiss!: AudioBuffer
  private mode: Mode = 'menu'
  private tune = TUNES[0]
  private bpm = TUNES[0].bpm
  private step = 0
  private nextAt = 0
  private timer = 0

  constructor() {
    this.muted = recallFlag('muted')
  }

  /**
   * Browsers only allow sound after the player has clicked or pressed a key,
   * so this is called from the first one.
   */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      const ctx = (this.ctx = new Ctx())
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : 1
      // A gentle limiter, so a pile-up of effects never clips.
      const squash = ctx.createDynamicsCompressor()
      squash.threshold.value = -14
      squash.ratio.value = 6
      this.master.connect(squash).connect(ctx.destination)
      this.music = ctx.createGain()
      this.music.gain.value = 0
      this.music.connect(this.master)
      this.sfx = ctx.createGain()
      this.sfx.gain.value = 0.9
      this.sfx.connect(this.master)
      this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = this.hiss.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.nextAt = ctx.currentTime + 0.1
      this.timer = window.setInterval(() => this.schedule(), 50)
      this.applyMode()
    }
    // Safari also parks the context as 'interrupted' (a call, another tab's audio).
    if (this.ctx.state !== 'running') void this.ctx.resume()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    rememberFlag('muted', muted)
    if (this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.03)
  }

  /** Hold everything while the tab is in the background. */
  suspend(hidden: boolean): void {
    if (!this.ctx) return
    if (hidden) void this.ctx.suspend()
    else void this.ctx.resume()
  }

  /** Menu music is soft and drumless; a paused or finished game ducks right down. */
  setMode(mode: Mode): void {
    if (mode === this.mode) return
    this.mode = mode
    this.applyMode()
  }

  private applyMode(): void {
    if (!this.ctx) return
    const level = this.mode === 'play' ? 0.2 : this.mode === 'menu' ? 0.12 : 0.05
    this.music.gain.setTargetAtTime(level, this.ctx.currentTime, 0.25)
  }

  /** Follow the game: each day has its own key, and every week is a little faster. */
  follow(s: State): void {
    this.tune = TUNES[(s.day - 1) % TUNES.length]
    this.bpm = Math.min(170, this.tune.bpm + (s.week - 1) * 6)
  }

  // ------------------------------------------------------------------ building blocks

  private tone(freq: number, dur: number, o: ToneOpts = {}, out: AudioNode = this.sfx): void {
    const ctx = this.ctx!
    const t = ctx.currentTime + (o.at ?? 0)
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = o.type ?? 'triangle'
    osc.frequency.setValueAtTime(freq, t)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur)
    const vol = o.vol ?? 0.15
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(vol, t + (o.attack ?? 0.008))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(gain).connect(out)
    osc.start(t)
    osc.stop(t + dur + 0.03)
  }

  private noise(dur: number, o: NoiseOpts = {}, out: AudioNode = this.sfx): void {
    const ctx = this.ctx!
    const t = ctx.currentTime + (o.at ?? 0)
    const src = ctx.createBufferSource()
    src.buffer = this.hiss
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = o.filter ?? 'lowpass'
    filter.frequency.setValueAtTime(o.from ?? 1000, t)
    if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, t + dur)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(o.vol ?? 0.2, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(filter).connect(gain).connect(out)
    src.start(t, Math.random() * 0.5)
    src.stop(t + dur + 0.03)
  }

  private notes(freqs: number[], each: number, o: ToneOpts = {}): void {
    freqs.forEach((f, i) => this.tone(f, each * 1.6, { ...o, at: (o.at ?? 0) + i * each }))
  }

  // ------------------------------------------------------------------ effects

  /** A soft tick for buttons. */
  ui(): void {
    if (!this.ctx) return
    this.tone(660, 0.04, { vol: 0.07 })
  }

  handle(events: GameEvent[]): void {
    if (!this.ctx || this.muted) return
    for (const e of events) {
      switch (e.type) {
        case 'jump':
          this.tone(300, 0.17, { to: 640, vol: 0.14, type: 'sine' })
          break
        case 'land':
          this.noise(0.09, { from: 320, vol: 0.22 })
          this.tone(110, 0.09, { to: 60, vol: 0.18, type: 'sine' })
          break
        case 'slide':
          this.noise(0.4, { filter: 'bandpass', from: 1100, to: 280, vol: 0.14 })
          break
        case 'swap':
          this.notes([440, 660], 0.06, { type: 'square', vol: 0.07 })
          break
        case 'squash':
          this.noise(0.13, { from: 1400, to: 180, vol: 0.22 })
          this.tone(190, 0.15, { to: 55, type: 'sawtooth', vol: 0.14 })
          this.tone(880, 0.08, { at: 0.05, vol: 0.08 })
          break
        case 'pop':
          this.tone(700, 0.07, { to: 1300, type: 'sine', vol: 0.14 })
          this.tone(1568, 0.14, { at: 0.06, vol: 0.1 })
          break
        case 'clear':
          this.tone(880, 0.06, { vol: 0.07 })
          break
        case 'hit':
          this.tone(150, 0.28, { to: 45, type: 'square', vol: 0.2 })
          this.noise(0.2, { from: 900, to: 150, vol: 0.3 })
          break
        case 'pickup':
          if (e.kind === 'chai') this.notes([659, 880, 1175], 0.07, { vol: 0.13 })
          else this.notes([988, 1319], 0.08, { type: 'square', vol: 0.07 })
          break
        case 'askStart':
          // The CEO gets a lower, longer alarm.
          if (e.from === 'ceo') this.notes([392, 311, 392, 311, 392], 0.1, { type: 'square', vol: 0.1 })
          else this.notes([740, 587, 740], 0.09, { type: 'square', vol: 0.09 })
          break
        case 'askThrown':
          this.noise(0.32, { filter: 'bandpass', from: 380, to: 1700, vol: 0.1 })
          break
        case 'askBlocked':
          this.tone(196, 0.12, { type: 'square', vol: 0.18 })
          this.tone(147, 0.22, { type: 'square', vol: 0.18, at: 0.1 })
          this.noise(0.08, { from: 2000, vol: 0.14 })
          break
        case 'askLanded':
          this.tone(135, 0.16, { to: 85, vol: 0.24 })
          this.noise(0.07, { from: 500, vol: 0.2 })
          break
        case 'topple':
          this.tone(620, 0.36, { to: 140, type: 'sine', vol: 0.14 })
          this.noise(0.1, { from: 400, vol: 0.2, at: 0.34 })
          break
        case 'cut':
          this.noise(0.05, { filter: 'highpass', from: 3200, vol: 0.16 })
          this.noise(0.05, { filter: 'highpass', from: 3200, vol: 0.16, at: 0.09 })
          break
        case 'combo':
          this.notes([523, 659, 784].map((f) => f * Math.pow(2, (e.mult - 2) / 12)), 0.06, { vol: 0.12 })
          break
        case 'heavy':
          this.notes([220, 208, 220, 208], 0.12, { type: 'sawtooth', vol: 0.09 })
          break
        case 'regen':
          this.notes([784, 1046], 0.08, { type: 'sine', vol: 0.09 })
          break
        case 'scuttle':
          for (let i = 0; i < 3; i++) this.noise(0.025, { filter: 'highpass', from: 4000, vol: 0.06, at: i * 0.05 })
          break
        case 'dayEnd':
          this.notes([523, 659, 784, 1046], 0.11, { vol: 0.15 })
          break
        case 'finish':
          this.notes([392, 523, 659, 784, 1046, 1319], 0.12, { vol: 0.16 })
          this.tone(1046, 0.7, { at: 0.72, vol: 0.12 })
          break
        case 'burnout':
          this.notes([392, 330, 262, 196], 0.2, { vol: 0.16 })
          break
      }
    }
  }

  // ------------------------------------------------------------------ music

  /** Queue up the next few sixteenth-notes. Runs every 50ms, a little ahead of the clock. */
  private schedule(): void {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running') return
    const sixteenth = 60 / this.bpm / 4
    // Coming back from a long pause: do not try to catch up.
    if (this.nextAt < ctx.currentTime - 0.2) this.nextAt = ctx.currentTime + 0.05
    // A quarter of a second ahead, so a busy moment on the main thread does not
    // leave the music waiting for it.
    while (this.nextAt < ctx.currentTime + LOOKAHEAD) {
      // A note whose moment has already gone is dropped, not played late in a
      // burst with the ones after it. Muted, the beat is counted but nothing is made.
      if (this.nextAt >= ctx.currentTime && !this.muted) this.playStep(this.step, this.nextAt - ctx.currentTime, sixteenth)
      this.step = (this.step + 1) % 64
      this.nextAt += sixteenth
    }
  }

  private playStep(step: number, at: number, len: number): void {
    const chord = this.tune.chords[Math.floor(step / 16)]
    const beat = step % 16
    const drums = this.mode === 'play'

    // Bass: the root on the beat, an octave up on the off-beat.
    if (beat % 4 === 0) this.tone(hz(chord[0] - 12), len * 3, { at, vol: 0.5, type: 'triangle' }, this.music)
    else if (beat % 4 === 2 && drums) this.tone(hz(chord[0]), len * 1.5, { at, vol: 0.28, type: 'triangle' }, this.music)

    // Arpeggio: eighth-notes climbing through the chord.
    if (beat % 2 === 0) {
      const note = chord[ARP[(beat / 2) % 8]] + 12 + (beat >= 8 ? 12 : 0)
      this.tone(hz(note), len * 1.8, { at, vol: this.tune.arp === 'triangle' ? 0.3 : 0.13, type: this.tune.arp }, this.music)
    }

    if (!drums) return
    if (beat % 8 === 0) this.tone(150, 0.14, { at, to: 45, vol: 0.9, type: 'sine' }, this.music) // kick
    if (beat % 8 === 4) this.noise(0.1, { at, filter: 'highpass', from: 1800, vol: 0.35 }, this.music) // snare
    if (beat % 2 === 0) this.noise(0.03, { at, filter: 'highpass', from: 7000, vol: beat % 4 === 2 ? 0.16 : 0.09 }, this.music) // hat
  }

  dispose(): void {
    window.clearInterval(this.timer)
  }
}
