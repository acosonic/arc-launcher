// The sounds of the game, made by the same synthesizer as the music but on
// a context of their own, so that stopping the music does not silence them.

import { Synth } from '../chip/synth'
import type { Sound } from './game'

export interface Effects { resume(): void; play(name: Sound): void; close(): void }

export function createEffects(volume: number): Effects | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  let ctx: AudioContext
  try { ctx = new Ctor() } catch { return null }
  const synth = new Synth(ctx, ctx.destination)
  // At the usual volume (0.6) as loud as on the website.
  synth.out.gain.value = 0.24 * (volume / 0.6) ** 2

  return {
    resume() { if (ctx.state === 'suspended') ctx.resume().catch(() => {}) },
    close() { ctx.close().catch(() => {}) },
    play(name) {
      const t = ctx.currentTime
      const sweep = (from: number, to: number, length: number, level: number, wave: OscillatorType = 'triangle') =>
        synth.note(wave, from, t, length, level).frequency.exponentialRampToValueAtTime(to, t + length)
      switch (name) {
        case 'launch': synth.hit(t, 0.36, 0.34, 950, 'lowpass'); sweep(130, 660, 0.32, 0.19); break
        case 'shot': sweep(1350, 270, 0.095, 0.13, 'sine'); break
        case 'hit': synth.hit(t, 0.09, 0.24, 2400, 'bandpass'); sweep(495, 990, 0.075, 0.13); break
        case 'rock': synth.hit(t, 0.26, 0.48, 1800, 'lowpass'); sweep(290, 68, 0.18, 0.26); break
        case 'charge': sweep(180, 1050, 0.28, 0.14); break
        case 'boom': synth.kick(t); synth.hit(t, 0.48, 0.85, 1350, 'lowpass'); sweep(120, 36, 0.46, 0.25, 'sine'); break
        case 'damage': sweep(250, 78, 0.22, 0.14, 'sawtooth'); break
        case 'lost':
          synth.hit(t, 0.4, 0.5, 1200, 'lowpass')
          ;[440, 330, 262, 110].forEach((hz, i) => synth.note('triangle', hz, t + i * 0.14, i === 3 ? 0.36 : 0.13, 0.34))
          break
      }
    },
  }
}
