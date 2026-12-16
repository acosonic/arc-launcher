// What the rest of the app may know of the game, and what is remembered.

import { get, writable } from 'svelte/store'

const KEY_BEST = 'arc.flight.best'
const KEY_SOUNDS = 'arc.flight.sounds'

function stored(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
function store(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* private mode: not remembered */ }
}

/** True while the rocket is in the air. */
export const flying = writable(false)
/** The best score on this device. */
export const best = writable(Math.max(0, Math.floor(Number(stored(KEY_BEST)) || 0)))
export const soundsOn = writable(stored(KEY_SOUNDS) !== '0')

/** Notes a score; true when it is a new best. */
export function record(points: number): boolean {
  if (points <= get(best)) return false
  best.set(points)
  store(KEY_BEST, String(points))
  return true
}

export function setSounds(on: boolean) {
  soundsOn.set(on)
  store(KEY_SOUNDS, on ? '1' : '0')
}
