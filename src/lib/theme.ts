import { api } from './tauri'
import type { ThemeState } from './types'

const STYLE_ID = 'user-theme'

/** Puts a theme's CSS after the app's own styles; null restores the built-in look. */
export function applyThemeCss(css: string | null) {
  let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null
  if (!css) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('style')
    el.id = STYLE_ID
  }
  if (el.textContent !== css) el.textContent = css
  // Always last in <head>, so it also wins over styles injected later.
  if (document.head.lastElementChild !== el) document.head.appendChild(el)
}

/**
 * Reads the themes from disk and applies the selected one. A selected theme
 * whose file is gone falls back to the built-in look.
 */
export async function loadTheme(): Promise<ThemeState> {
  const state = await api.getThemes()
  const theme = state.themes.find(t => t.id === state.active)
  applyThemeCss(theme?.css ?? null)
  return state
}
