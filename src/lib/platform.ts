// What the system the app runs on can do, and messages about what it cannot.

import { holdMusic } from './chip/music'
import { get, writable } from 'svelte/store'
import { api } from './tauri'
import type { Game, PlatformInfo } from './types'

/** Until the answer arrives, assume a desktop: that is what the app was built for first. */
export const platform = writable<PlatformInfo>({ os: '', mobile: false, can_launch: true, folder_dialog: true, installed_apps: false })

/** A short message for the user, shown for a few seconds. */
export const notice = writable<string | null>(null)

let timer: ReturnType<typeof setTimeout> | undefined

export function say(message: string, ms = 3500) {
  notice.set(message)
  clearTimeout(timer)
  timer = setTimeout(() => notice.set(null), ms)
}

export async function loadPlatform() {
  try { platform.set(await api.platformInfo()) } catch { /* keep the desktop defaults */ }
}

/** Whether this game can be started on this system. */
export function canPlay(game: Game, p: PlatformInfo): boolean {
  // On a phone only installed apps start so far; ROMs need emulator support.
  return game.kind === 'android' ? p.installed_apps : p.can_launch
}

/** The game started last, with its new play count; the library on screen follows it. */
export const started = writable<Game | null>(null)

/** Starts a game, or says why it cannot be started here. */
export async function launch(game: Game) {
  if (!canPlay(game, get(platform))) {
    say(game.kind === 'android' ? 'Android apps can only be started on an Android device.' : 'Starting this kind of game is not available on this system yet.')
    return false
  }
  const result = await api.launchGame(game.id)
  if (!result.started) say(result.message ?? `Could not start ${game.name}.`, 8000)
  else {
    holdMusic()
    started.set(result.game)
  }
  return result.started
}

// The on-screen keyboard: keep the app inside the part of the window that is
// still visible, so the top bar stays put and the field being typed in
// scrolls into view instead of the whole page sliding up.
if (typeof window !== 'undefined' && window.visualViewport) {
  const vv = window.visualViewport
  const fit = () => {
    document.documentElement.style.setProperty('--app-height', `${Math.round(vv.height)}px`)
    window.scrollTo(0, 0)
    const el = document.activeElement
    if (el instanceof HTMLElement && el.matches('input, textarea')) el.scrollIntoView({ block: 'nearest' })
  }
  vv.addEventListener('resize', fit)
  vv.addEventListener('scroll', () => window.scrollTo(0, 0))
}

/**
 * False on touch screens. There a tap also counts as "the pointer came in",
 * so controls that appear on hover would appear under the finger and take
 * the tap meant for what was there before.
 */
export const canHover = typeof window === 'undefined' || typeof window.matchMedia !== 'function'
  || window.matchMedia('(hover: hover)').matches

/** True while the window is at least as wide as a tablet in landscape. */
export const wide = writable(true)

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const query = window.matchMedia('(min-width: 768px)')
  wide.set(query.matches)
  query.addEventListener('change', e => wide.set(e.matches))
}
