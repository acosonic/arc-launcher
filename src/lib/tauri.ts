import { invoke } from '@tauri-apps/api/core'
import type { Game, ApiKeys, ScanResult, ThemeState, PlatformInfo, StorageAccess, FolderListing, InstalledApp } from './types'

export const api = {
  getGames: () => invoke<Game[]>('get_games'),
  addGame: (path: string) => invoke<{ success: boolean; game?: Game; error?: string }>('add_game', { path }),
  launchGame: (id: string) => invoke<{ started: boolean; message: string | null; game: Game | null }>('launch_game', { id }),
  deleteGame: (id: string) => invoke<boolean>('delete_game', { id }),
  refetchMetadata: (id: string) => invoke<{ success: boolean; game?: Game; error?: string }>('refetch_metadata', { id }),
  setLaunchArgs: (id: string, args: string) => invoke<{ success: boolean; game?: Game; error?: string }>('set_launch_args', { id, args }),
  setFavorite: (id: string, favorite: boolean) => invoke<{ success: boolean; game?: Game; error?: string }>('set_favorite', { id, favorite }),
  setOrganization: (id: string, folder: string | null, tags: string[]) => invoke<{ success: boolean; game?: Game; error?: string }>('set_organization', { id, folder, tags }),
  getApiKeys: () => invoke<ApiKeys>('get_api_keys'),
  saveApiKeys: (keys: ApiKeys) => invoke<boolean>('save_api_keys', { keys }),
  scanForGames: (path: string | null) => invoke<ScanResult>('scan_for_games', { path }),
  cancelScan: () => invoke<void>('cancel_scan'),
  pickFolder: () => invoke<string | null>('pick_folder'),
  platformInfo: () => invoke<PlatformInfo>('platform_info'),
  storageAccess: () => invoke<StorageAccess>('storage_access'),
  requestStorageAccess: () => invoke<StorageAccess>('request_storage_access'),
  listInstalledApps: () => invoke<InstalledApp[]>('list_installed_apps'),
  addInstalledApps: (apps: { package: string; label: string }[]) => invoke<Game[]>('add_installed_apps', { apps }),
  refreshInstalledApps: () => invoke<number>('refresh_installed_apps'),
  listFolders: (path: string) => invoke<FolderListing>('list_folders', { path }),
  getThemes: () => invoke<ThemeState>('get_themes'),
  setTheme: (id: string | null) => invoke<boolean>('set_theme', { id }),
  openThemesFolder: () => invoke<boolean>('open_themes_folder'),
}
