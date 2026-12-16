import { describe, expect, it } from 'vitest'
import { applyFilters, counted, matchesSearch, type Filters } from './filter'
import type { Game } from './types'

const game = (over: Partial<Game>): Game => ({
  id: over.name ?? 'x', name: 'x', executable_path: '', cover_url: null, background_url: null, screenshots: [],
  description: null, genres: [], release_year: null, metacritic: null, youtube_video_id: null,
  youtube_search_query: null, platform: null, kind: 'native', emu_platform: null, launch_args: null,
  favorite: false, folder: null, tags: [], added_at: 0, last_played: null, play_count: 0, ...over,
})

const games = [
  game({ name: 'Super Mario World', emu_platform: 'SNES', genres: ['Platformer'], release_year: 1990, favorite: true, folder: 'Retro', tags: ['couch', 'kids'] }),
  game({ name: 'Chrono Trigger', emu_platform: 'SNES', genres: ['RPG'], release_year: 1995, folder: 'Retro', tags: ['long'] }),
  game({ name: 'SuperTuxKart', genres: ['Racing'], favorite: true, tags: ['couch'] }),
]
const none: Filters = { search: '', genre: '', platform: '', favoritesOnly: false, folder: '', tags: [] }
const names = (f: Partial<Filters>) => applyFilters(games, { ...none, ...f }).map(g => g.name)

describe('search', () => {
  it('looks at name, genre, tag, folder, system and year; every word must match', () => {
    expect(names({ search: 'super' })).toEqual(['Super Mario World', 'SuperTuxKart'])
    expect(names({ search: 'rpg' })).toEqual(['Chrono Trigger'])
    expect(names({ search: 'COUCH' })).toEqual(['Super Mario World', 'SuperTuxKart'])
    expect(names({ search: 'retro 1995' })).toEqual(['Chrono Trigger'])
    expect(names({ search: 'mario snes' })).toEqual(['Super Mario World'])
    expect(names({ search: 'mario racing' })).toEqual([])
    expect(matchesSearch(games[0], '   ')).toBe(true)
  })
})

describe('filters', () => {
  it('combine', () => {
    expect(names({ favoritesOnly: true })).toEqual(['Super Mario World', 'SuperTuxKart'])
    expect(names({ folder: 'Retro' })).toEqual(['Super Mario World', 'Chrono Trigger'])
    expect(names({ folder: 'Retro', favoritesOnly: true })).toEqual(['Super Mario World'])
    expect(names({ tags: ['couch'] })).toEqual(['Super Mario World', 'SuperTuxKart'])
    expect(names({ tags: ['couch', 'kids'] })).toEqual(['Super Mario World'])
    expect(names({ tags: ['couch'], platform: 'SNES', search: 'world' })).toEqual(['Super Mario World'])
  })

  it('counts distinct values', () => {
    expect(counted(games.map(g => g.folder))).toEqual([{ name: 'Retro', count: 2 }])
    expect(counted(games.flatMap(g => g.tags))).toEqual([
      { name: 'couch', count: 2 }, { name: 'kids', count: 1 }, { name: 'long', count: 1 },
    ])
  })
})
