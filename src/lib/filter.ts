// Library search and filters.

import type { Game } from './types'

export interface Filters {
  search: string
  genre: string
  platform: string
  favoritesOnly: boolean
  folder: string
  /** A game must carry every one of these tags. */
  tags: string[]
}

/** Everything the search box looks at, lower-cased. */
function haystack(g: Game): string {
  return [g.name, g.emu_platform, g.platform, g.folder, g.release_year, ...g.genres, ...g.tags]
    .filter(Boolean)
    .join('\n')
    .toLowerCase()
}

/**
 * Every word typed must appear somewhere in the game's name, genres, tags,
 * folder, system or year, so "mario snes" and "rpg 1998" both work.
 */
export function matchesSearch(g: Game, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const text = haystack(g)
  return words.every(w => text.includes(w))
}

export function applyFilters(games: Game[], f: Filters): Game[] {
  return games.filter(g =>
    matchesSearch(g, f.search) &&
    (!f.genre || g.genres.includes(f.genre)) &&
    (!f.platform || g.emu_platform === f.platform) &&
    (!f.favoritesOnly || g.favorite) &&
    (!f.folder || g.folder === f.folder) &&
    f.tags.every(t => g.tags.includes(t)))
}

/** Distinct values with how many games have each, sorted by name. */
export function counted(values: (string | null | undefined)[]): { name: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name))
}
