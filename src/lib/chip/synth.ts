// Plays the song with Web Audio: no samples and no files, every sound is
// made as it is played. The voices imitate a three-voice sound chip: a
// pulse-wave lead, a fast chord arpeggio, a bass, and noise for drums.
//
// Works on any BaseAudioContext, so the same code plays live and renders
// to a buffer for tests.

import { SONG, STEPS, barSeconds, freq, stepSeconds, type Bar } from './song'

/** A pulse wave with the given duty cycle (0.5 is a square). */
function pulse(ctx: BaseAudioContext, duty: number): PeriodicWave {
  const n = 32
  const real = new Float32Array(n)
  const imag = new Float32Array(n)
  for (let k = 1; k < n; k++) {
    real[k] = (2 / (k * Math.PI)) * Math.sin(2 * Math.PI * k * duty)
    imag[k] = (2 / (k * Math.PI)) * (1 - Math.cos(2 * Math.PI * k * duty))
  }
  return ctx.createPeriodicWave(real, imag)
}

export class Synth {
  readonly out: GainNode
  private lead: PeriodicWave
  private thin: PeriodicWave
  private noise: AudioBuffer
  private echo: DelayNode

  constructor(private ctx: BaseAudioContext, destination: AudioNode) {
    this.out = ctx.createGain()
    this.out.gain.value = 0.5
    // A limiter, so that voices landing together do not clip.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 12
    this.out.connect(limiter).connect(destination)

    this.lead = pulse(ctx, 0.3)
    this.thin = pulse(ctx, 0.12)

    const length = Math.floor(ctx.sampleRate * 0.5)
    this.noise = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = this.noise.getChannelData(0)
    // A fixed sequence, so the drums sound the same on every run.
    let seed = 22222
    for (let i = 0; i < length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      data[i] = (seed / 0x3fffffff) - 1
    }

    // The lead has an echo three steps behind it.
    this.echo = ctx.createDelay(1)
    this.echo.delayTime.value = stepSeconds() * 3
    const feedback = ctx.createGain()
    feedback.gain.value = 0.3
    const wet = ctx.createGain()
    wet.gain.value = 0.35
    this.echo.connect(feedback).connect(this.echo)
    this.echo.connect(wet).connect(this.out)
  }

  /** One note: attack, hold, release. Returns the gain it plays through. */
  note(wave: PeriodicWave | OscillatorType, hz: number, at: number, length: number, level: number, to: AudioNode = this.out): OscillatorNode {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    if (typeof wave === 'string') osc.type = wave as OscillatorType
    else osc.setPeriodicWave(wave)
    osc.frequency.setValueAtTime(hz, at)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + 0.006)
    gain.gain.setValueAtTime(level, at + Math.max(0.006, length - 0.03))
    gain.gain.linearRampToValueAtTime(0, at + length)
    osc.connect(gain).connect(to)
    osc.start(at)
    osc.stop(at + length + 0.02)
    return osc
  }

  /** A burst of filtered noise. */
  hit(at: number, length: number, level: number, cutoff: number, type: BiquadFilterType) {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = cutoff
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + length)
    src.connect(filter).connect(gain).connect(this.out)
    src.start(at)
    src.stop(at + length + 0.02)
  }

  kick(at: number) {
    const ctx = this.ctx
    const osc = ctx.createOscillator()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(170, at)
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.09)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.55, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16)
    osc.connect(gain).connect(this.out)
    osc.start(at)
    osc.stop(at + 0.2)
  }

  /** Schedules one bar of the song to start at `at` (context time). */
  bar(bar: Bar, at: number) {
    const ctx = this.ctx
    const step = stepSeconds()

    // Bass: root and its octave in alternating eighth notes.
    const root = freq(bar.bass)
    for (let s = 0; s < STEPS; s += 2) {
      this.note('sawtooth', s % 4 === 0 ? root : root * 2, at + s * step, step * 1.7, 0.2, this.bassFilter())
    }

    // Arpeggio: one voice running through the chord three times a step,
    // which the ear hears as a chord.
    const arp = ctx.createOscillator()
    arp.setPeriodicWave(this.thin)
    const arpGain = ctx.createGain()
    arpGain.gain.value = 0
    const third = step / 3
    for (let s = 0; s < STEPS; s++) {
      for (let i = 0; i < 3; i++) {
        arp.frequency.setValueAtTime(freq(bar.chord[(s + i) % 3]) * 2, at + s * step + i * third)
      }
      // Each step is plucked: loud at its start, fading over the step.
      arpGain.gain.setValueAtTime(0.085, at + s * step)
      arpGain.gain.linearRampToValueAtTime(0.03, at + (s + 1) * step - 0.002)
    }
    arpGain.gain.setValueAtTime(0, at + STEPS * step)
    arp.connect(arpGain).connect(this.out)
    arp.start(at)
    arp.stop(at + STEPS * step + 0.02)

    // Lead, with a little vibrato on notes long enough to carry it.
    for (const [s, name, length] of bar.lead ?? []) {
      const start = at + s * step
      const osc = this.note(this.lead, freq(name), start, length * step * 0.95, 0.17)
      // The same note again into the echo.
      this.note(this.lead, freq(name), start, length * step * 0.6, 0.1, this.echo)
      if (length >= 4) {
        const lfo = ctx.createOscillator()
        lfo.frequency.value = 6
        const depth = ctx.createGain()
        depth.gain.setValueAtTime(0, start)
        depth.gain.linearRampToValueAtTime(freq(name) * 0.012, start + step * 2)
        lfo.connect(depth).connect(osc.frequency)
        lfo.start(start)
        lfo.stop(start + length * step)
      }
    }

    // Drums: kick on one and three, snare on two and four, hats between.
    for (let s = 0; s < STEPS; s++) {
      const t = at + s * step
      if (s % 8 === 0 || s === 10) this.kick(t)
      if (s % 8 === 4) this.hit(t, 0.13, 0.3, 1800, 'bandpass')
      if (s % 2 === 1) this.hit(t, 0.03, 0.09, 7000, 'highpass')
      if (bar.fill && s >= 12) this.hit(t, 0.07, 0.22, 1200 + (s - 12) * 500, 'bandpass')
    }
  }

  private filter: BiquadFilterNode | null = null
  /** The bass goes through one low-pass filter, which takes its edge off. */
  private bassFilter(): AudioNode {
    if (!this.filter) {
      this.filter = this.ctx.createBiquadFilter()
      this.filter.type = 'lowpass'
      this.filter.frequency.value = 900
      this.filter.Q.value = 4
      this.filter.connect(this.out)
    }
    return this.filter
  }
}

/** Plays the song in a loop on a live context, a little ahead of time. */
export class Player {
  private synth: Synth
  private timer: ReturnType<typeof setInterval> | undefined
  private next = 0
  private index = 0

  constructor(private ctx: AudioContext, destination: AudioNode) {
    this.synth = new Synth(ctx, destination)
  }

  start() {
    if (this.timer !== undefined) return
    this.next = this.ctx.currentTime + 0.08
    const ahead = () => {
      // Bars are scheduled half a second ahead, so a busy interface
      // does not make the music stutter.
      while (this.next < this.ctx.currentTime + 0.5) {
        this.synth.bar(SONG[this.index], this.next)
        this.index = (this.index + 1) % SONG.length
        this.next += barSeconds()
      }
    }
    ahead()
    this.timer = setInterval(ahead, 120)
  }

  stop() {
    clearInterval(this.timer)
    this.timer = undefined
  }
}

/** Schedules `bars` bars of the song from time zero; for rendering to a buffer. */
export function renderInto(ctx: BaseAudioContext, bars: number) {
  const synth = new Synth(ctx, ctx.destination)
  for (let i = 0; i < bars; i++) synth.bar(SONG[i % SONG.length], i * barSeconds())
}
