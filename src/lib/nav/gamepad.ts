// Gamepad input, turned into a small set of commands. The mapping follows
// the "standard" layout browsers report for Xbox-style controllers.

import type { Direction } from './spatial'

export type PadCommand =
  | { type: 'move'; dir: Direction }
  | { type: 'activate' }      // A
  | { type: 'back' }          // B
  | { type: 'favorite' }      // X
  | { type: 'search' }        // Y
  | { type: 'play' }          // Start
  | { type: 'exit' }          // Select / View / Share
  | { type: 'section'; step: 1 | -1 }   // RB / LB
  | { type: 'scroll'; amount: number }  // right stick, pixels

/** The part of a Gamepad this module reads. */
export interface PadSnapshot { buttons: boolean[]; axes: number[] }

const BUTTONS: Record<number, PadCommand> = {
  0: { type: 'activate' },
  1: { type: 'back' },
  2: { type: 'favorite' },
  3: { type: 'search' },
  4: { type: 'section', step: -1 },
  5: { type: 'section', step: 1 },
  8: { type: 'exit' },   // Select / View / Share / −
  9: { type: 'play' },
}
const DPAD: Record<number, Direction> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' }

const STICK_THRESHOLD = 0.55
const SCROLL_DEADZONE = 0.2
const SCROLL_SPEED = 1400 // pixels per second at full tilt
const REPEAT_DELAY = 380  // ms a direction is held before it repeats
const REPEAT_EVERY = 110

function heldDirection(p: PadSnapshot): Direction | null {
  for (const [i, dir] of Object.entries(DPAD)) if (p.buttons[Number(i)]) return dir
  const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0
  if (Math.abs(x) < STICK_THRESHOLD && Math.abs(y) < STICK_THRESHOLD) return null
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up')
}

/**
 * Turns successive snapshots of a controller into commands: a button fires
 * once per press, a held direction repeats after a short delay.
 */
export class PadReader {
  private pressed = new Set<number>()
  private dir: Direction | null = null
  private nextRepeat = 0
  private last: number | null = null
  /** True until every button is released: set while input must be ignored. */
  private muted = false

  /**
   * Ignore whatever is held right now. Used when the window was in the
   * background: the buttons of a game being played must not act here when
   * the launcher comes back.
   */
  mute() { this.muted = true; this.dir = null }

  read(p: PadSnapshot, now: number): PadCommand[] {
    const dt = this.last === null ? 0 : Math.min(100, now - this.last)
    this.last = now
    const dir = heldDirection(p)

    if (this.muted) {
      if (dir || p.buttons.some(Boolean)) return []
      this.muted = false
      this.pressed.clear()
    }

    const out: PadCommand[] = []
    for (const [key, command] of Object.entries(BUTTONS)) {
      const i = Number(key)
      if (p.buttons[i] && !this.pressed.has(i)) out.push(command)
      if (p.buttons[i]) this.pressed.add(i); else this.pressed.delete(i)
    }

    if (dir !== this.dir) {
      this.dir = dir
      if (dir) { out.push({ type: 'move', dir }); this.nextRepeat = now + REPEAT_DELAY }
    } else if (dir && now >= this.nextRepeat) {
      out.push({ type: 'move', dir })
      this.nextRepeat = now + REPEAT_EVERY
    }

    const tilt = p.axes[3] ?? 0
    if (Math.abs(tilt) > SCROLL_DEADZONE && dt) out.push({ type: 'scroll', amount: tilt * SCROLL_SPEED * dt / 1000 })
    return out
  }
}

/**
 * Polls connected controllers while the window has focus and reports their
 * commands. Returns a function that stops it.
 */
export function watchGamepads(onCommand: (c: PadCommand) => void, onConnected: (connected: boolean) => void): () => void {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return () => {}
  const readers = new Map<number, PadReader>()
  let frame = 0, wasFocused = true, connected = false

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    let pads: (Gamepad | null)[] = []
    try { pads = [...navigator.getGamepads()] } catch { return }
    const live = pads.filter((p): p is Gamepad => !!p && p.connected)
    if (live.length > 0 !== connected) { connected = live.length > 0; onConnected(connected) }

    const focused = document.hasFocus()
    if (!focused) { wasFocused = false; return }
    for (const pad of live) {
      let reader = readers.get(pad.index)
      if (!reader) { reader = new PadReader(); reader.mute(); readers.set(pad.index, reader) }
      if (!wasFocused) reader.mute()
      const snapshot = { buttons: pad.buttons.map(b => b.pressed), axes: [...pad.axes] }
      for (const command of reader.read(snapshot, now)) onCommand(command)
    }
    wasFocused = true
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}
