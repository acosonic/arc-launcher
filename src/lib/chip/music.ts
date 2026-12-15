// The launcher's music: on or off, how loud, and when it keeps quiet.
// Off until the user turns it on; the choice is remembered.

import { get, writable } from 'svelte/store'
import { Player } from './synth'

const KEY_ON = 'arc.music'
const KEY_VOLUME = 'arc.music.volume'

function stored(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
function store(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* private mode: not remembered */ }
}

export const musicOn = writable(stored(KEY_ON) === '1')
/** 0 to 1. */
export const musicVolume = writable(Math.min(1, Math.max(0, Number(stored(KEY_VOLUME) ?? '0.6') || 0)))

let ctx: AudioContext | null = null
let master: GainNode | null = null
let player: Player | null = null
/** Quiet because a game was started, until the user is back. */
let held = false

const loudness = (v: number) => v * v * 0.9

function play() {
  if (held) return
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = loudness(get(musicVolume))
    master.connect(ctx.destination)
    player = new Player(ctx, master)
  }
  // A context made before the user touched anything starts suspended.
  ctx.resume().catch(() => {})
  player!.start()
}

function silence() {
  player?.stop()
  ctx?.suspend().catch(() => {})
}

export function setMusic(on: boolean) {
  musicOn.set(on)
  store(KEY_ON, on ? '1' : '0')
  held = false
  if (on) play(); else silence()
}

export function setVolume(v: number) {
  musicVolume.set(v)
  store(KEY_VOLUME, String(v))
  if (master && ctx) master.gain.setTargetAtTime(loudness(v), ctx.currentTime, 0.03)
}

/** A game was started: its sound should not fight with ours. */
export function holdMusic() {
  if (!get(musicOn)) return
  held = true
  silence()
}

/** Sets up the moments at which music starts and stops by itself. */
export function initMusic(): () => void {
  const back = () => {
    if (!get(musicOn)) return
    held = false
    if (!document.hidden) play()
  }
  // Browsers only let sound start after the user has done something, so
  // remembered music starts with the first click or key. The same events
  // bring it back after a game, when the user is in the launcher again.
  const hidden = () => { if (document.hidden) silence(); else if (get(musicOn) && !held) play() }
  window.addEventListener('pointerdown', back)
  window.addEventListener('keydown', back)
  window.addEventListener('focus', back)
  document.addEventListener('visibilitychange', hidden)
  return () => {
    window.removeEventListener('pointerdown', back)
    window.removeEventListener('keydown', back)
    window.removeEventListener('focus', back)
    document.removeEventListener('visibilitychange', hidden)
    silence()
  }
}
