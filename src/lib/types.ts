export interface Game {
  id: string
  name: string
  executable_path: string
  cover_url: string | null
  background_url: string | null
  screenshots: string[]
  description: string | null
  genres: string[]
  release_year: number | null
  metacritic: number | null
  youtube_video_id: string | null
  youtube_search_query: string | null
  platform: string | null
  added_at: number
  last_played: number | null
}

export interface ApiKeys {
  openai: string
  rawg: string
  youtube: string
}
