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
  /** 'android' is an installed Android app; executable_path is android-app://<package>. */
  kind: 'native' | 'rom' | 'emulator' | 'android'
  /** The app's own icon as a data URL (Android apps). */
  icon?: string | null
  emu_platform: string | null
  launch_args: string | null
  favorite: boolean
  /** The user's folder for this game; at most one. */
  folder: string | null
  /** The user's own tags. */
  tags: string[]
  added_at: number
  last_played: number | null
  /** How many times Play started it. */
  play_count: number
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

export interface PlatformInfo {
  /** "linux", "windows", "macos", "android" or "ios". */
  os: string
  mobile: boolean
  /** False where starting a game is not built yet. */
  can_launch: boolean
  /** False where the app shows its own folder picker. */
  folder_dialog: boolean
  /** True where apps installed on the device can be added as games. */
  installed_apps: boolean
}

export interface InstalledApp {
  package: string
  label: string
  /** Marked as a game by its developer. */
  game: boolean
  /** Came with the device. */
  system: boolean
  in_library: boolean
}

export interface StorageAccess {
  /** True when games on shared storage can be read. */
  granted: boolean
  /** Storage volumes to browse and scan (Android); empty elsewhere. */
  roots: string[]
  error: string | null
}

export interface FolderListing {
  path: string
  parent: string | null
  folders: { name: string; path: string }[]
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
