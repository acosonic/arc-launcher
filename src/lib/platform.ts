// What the system the app runs on can do, and messages about what it cannot.

import { get, writable } from 'svelte/store'
import { api } from './tauri'
import type { PlatformInfo } from './types'

/** Until the answer arrives, assume a desktop: that is what the app was built for first. */
export const platform = writable<PlatformInfo>({ os: '', mobile: false, can_launch: true, folder_dialog: true })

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

/** Starts a game, or says why it cannot be started here. */
export async function launch(id: string) {
  if (!get(platform).can_launch) {
    say('Starting games is not available on this system yet.')
    return false
  }
  return api.launchGame(id)
}

/** True while the window is at least as wide as a tablet in landscape. */
export const wide = writable(true)

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const query = window.matchMedia('(min-width: 768px)')
  wide.set(query.matches)
  query.addEventListener('change', e => wide.set(e.matches))
}
