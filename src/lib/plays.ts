// How often games were started.

import type { Game } from './types'

/** Games that were started at least once: most often first, then most recently. */
export function mostPlayed(games: Game[]): Game[] {
  return games
    .filter(g => g.play_count > 0)
    .sort((a, b) => b.play_count - a.play_count || (b.last_played ?? 0) - (a.last_played ?? 0) || a.name.localeCompare(b.name))
}

export const times = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`

export const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

/** "Played 3 times · last on …", or what is known of it. A game last played before counting began has only a date. */
export function playedText(game: Game): string {
  const last = game.last_played ? when(game.last_played) : ''
  if (game.play_count > 0) return `Played ${times(game.play_count)}${last ? ` · last ${last}` : ''}`
  return last ? `Last played ${last}` : ''
}
