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
  kind: 'native' | 'rom' | 'emulator'
  emu_platform: string | null
  launch_args: string | null
  favorite: boolean
  /** The user's folder for this game; at most one. */
  folder: string | null
  /** The user's own tags. */
  tags: string[]
  added_at: number
  last_played: number | null
}

export interface ApiKeys {
  openai: string
  rawg: string
  thegamesdb: string
  youtube: string
}

export interface Theme {
  id: string
  name: string
  description: string | null
  css: string
  /** Template source by file name; only folder themes have any. */
  templates: Record<string, string>
}

export interface ThemeState {
  themes: Theme[]
  /** Selected theme id; null is the built-in look. */
  active: string | null
  folder: string
}

export interface ScanCandidate {
  path: string
  name: string
  kind: 'native' | 'rom' | 'emulator'
  platform: string | null
  likely: boolean
  size: number
}

export interface ScanResult {
  candidates: ScanCandidate[]
  dirs_scanned: number
  truncated: boolean
  cancelled: boolean
}
