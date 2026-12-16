import { describe, expect, it } from 'vitest'
import { mostPlayed, playedText, times } from './plays'
import type { Game } from './types'

const game = (name: string, play_count: number, last_played: number | null): Game => ({
  id: name, name, executable_path: '', cover_url: null, background_url: null, screenshots: [],
  description: null, genres: [], release_year: null, metacritic: null, youtube_video_id: null,
  youtube_search_query: null, platform: null, kind: 'native', emu_platform: null, launch_args: null,
  favorite: false, folder: null, tags: [], added_at: 0, last_played, play_count,
})

describe('plays', () => {
  it('ranks by count, then by the latest play, and leaves out games never started', () => {
    const library = [game('never', 0, null), game('older', 2, 100), game('top', 5, 50), game('newer', 2, 200)]
    expect(mostPlayed(library).map(g => g.name)).toEqual(['top', 'newer', 'older'])
    expect(library[0].name).toBe('never')
  })

  it('says what is known', () => {
    expect(times(1)).toBe('1 time')
    expect(playedText(game('a', 3, 1_700_000_000_000))).toMatch(/^Played 3 times · last /)
    expect(playedText(game('b', 0, 1_700_000_000_000))).toMatch(/^Last played /)
    expect(playedText(game('c', 0, null))).toBe('')
  })
})
