import { contextBridge, ipcRenderer } from 'electron'
import type { Game, ApiKeys } from '../shared/types'

const api = {
  getGames: (): Promise<Game[]> => ipcRenderer.invoke('get-games'),
  addGame: (filePath: string): Promise<{ success: boolean; game?: Game; error?: string }> =>
    ipcRenderer.invoke('add-game', filePath),
  launchGame: (game: Game): Promise<boolean> => ipcRenderer.invoke('launch-game', game),
  deleteGame: (id: string): Promise<boolean> => ipcRenderer.invoke('delete-game', id),
  refetchMetadata: (game: Game): Promise<{ success: boolean; game?: Game }> =>
    ipcRenderer.invoke('refetch-metadata', game),
  getApiKeys: (): Promise<ApiKeys> => ipcRenderer.invoke('get-api-keys'),
  saveApiKeys: (keys: ApiKeys): Promise<boolean> => ipcRenderer.invoke('save-api-keys', keys),
}

contextBridge.exposeInMainWorld('api', api)

declare global {
  interface Window {
    api: typeof api
  }
}
