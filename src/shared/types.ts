export interface GameRom {
  name: string
  path: string
}

export interface Game {
  id: string
  name: string
  executablePath: string
  coverUrl: string | null
  backgroundUrl: string | null
  screenshots: string[]
  description: string | null
  genres: string[]
  releaseYear: number | null
  metacritic: number | null
  youtubeVideoId: string | null
  youtubeSearchQuery: string | null
  platform: string | null
  roms: GameRom[]
  addedAt: number
  lastPlayed: number | null
}

export interface ApiKeys {
  openai: string
  rawg: string
  youtube: string
}

export interface AddGameResult {
  success: boolean
  game?: Game
  error?: string
}

export interface IpcChannels {
  'add-game': { path: string }
  'launch-game': { gameId: string }
  'get-games': void
  'get-api-keys': void
  'save-api-keys': ApiKeys
  'delete-game': { gameId: string }
  'refetch-metadata': { gameId: string }
}
