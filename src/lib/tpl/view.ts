// Glue between theme templates and the app: the data a template sees and
// the built-in widgets it can place with data-slot.

import type { ComponentType, SvelteComponent } from 'svelte'
import type { Game } from '../types'
import { api } from '../tauri'
import { coverGradient, initials } from '../placeholder'

/** Mounts something into a `data-slot` element; may return a clean-up function. */
export type SlotMount = (el: HTMLElement) => (() => void) | void

/** What a template's `data-action` click carries: the action and the element's data-* values. */
export interface TemplateAction {
  action: string
  id?: string
  value?: string
  view?: string
  src?: string
}

/** Flips a game's favourite mark; resolves to the updated game. */
export async function toggleFavorite(game: Game): Promise<Game | null> {
  const result = await api.setFavorite(game.id, !game.favorite)
  return result.success && result.game ? result.game : null
}

/** A game as templates see it: the stored fields plus a few derived ones. */
export function gameData(game: Game) {
  const query = encodeURIComponent((game.youtube_search_query ?? game.name) + ' trailer')
  return {
    ...game,
    is_rom: game.kind === 'rom',
    is_emulator: game.kind === 'emulator',
    is_android: game.kind === 'android',
    initials: initials(game.name),
    gradient: coverGradient(game.name),
    youtube_url: game.youtube_video_id
      ? `https://www.youtube.com/watch?v=${game.youtube_video_id}`
      : `https://www.youtube.com/results?search_query=${query}`,
  }
}

/** A slot that shows a Svelte component. */
export function component<P extends Record<string, unknown>>(
  Component: ComponentType<SvelteComponent<P>>,
  props: (el: HTMLElement) => P | null,
  events: Record<string, (detail: any) => void> = {},
): SlotMount {
  return el => {
    const p = props(el)
    if (!p) return
    const c = new Component({ target: el, props: p })
    for (const [name, fn] of Object.entries(events)) c.$on(name, e => fn(e.detail))
    return () => c.$destroy()
  }
}
