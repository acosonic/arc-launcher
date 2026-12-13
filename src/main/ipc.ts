import { ipcMain, shell } from 'electron'
import { randomUUID } from 'crypto'
import type { Game, ApiKeys } from '../shared/types'
import { getGames, saveGame, deleteGame, getApiKeys, saveApiKeys } from './store'
import { identifyGame, fetchRawgData, findYoutubeTrailer } from './metadata'

export function registerIpcHandlers(): void {
  ipcMain.handle('get-games', () => getGames())

  ipcMain.handle('get-api-keys', () => getApiKeys())

  ipcMain.handle('save-api-keys', (_e, keys: ApiKeys) => {
    saveApiKeys(keys)
    return true
  })

  ipcMain.handle('delete-game', (_e, id: string) => {
    deleteGame(id)
    return true
  })

  ipcMain.handle('launch-game', (_e, game: Game) => {
    const target = game.roms?.[0]?.path || game.executablePath
    if (target) shell.openPath(target)
    const updated = { ...game, lastPlayed: Date.now() }
    saveGame(updated)
    return true
  })

  ipcMain.handle('add-game', async (_e, filePath: string) => {
    try {
      const keys = getApiKeys()
      const name = await identifyGame(filePath, keys.openai)
      const rawg = await fetchRawgData(name, keys.rawg)
      const yt = await findYoutubeTrailer(name, keys.youtube)

      const game: Game = {
        id: randomUUID(),
        name,
        executablePath: filePath,
        coverUrl: null,
        backgroundUrl: null,
        screenshots: [],
        description: null,
        genres: [],
        releaseYear: null,
        metacritic: null,
        youtubeVideoId: yt.videoId,
        youtubeSearchQuery: yt.searchQuery,
        platform: null,
        roms: [],
        addedAt: Date.now(),
        lastPlayed: null,
        ...rawg,
      }
      saveGame(game)
      return { success: true, game }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })

  ipcMain.handle('refetch-metadata', async (_e, game: Game) => {
    try {
      const keys = getApiKeys()
      const rawg = await fetchRawgData(game.name, keys.rawg)
      const yt = await findYoutubeTrailer(game.name, keys.youtube)
      const updated: Game = {
        ...game,
        ...rawg,
        youtubeVideoId: yt.videoId || game.youtubeVideoId,
        youtubeSearchQuery: yt.searchQuery,
      }
      saveGame(updated)
      return { success: true, game: updated }
    } catch (err) {
      return { success: false, error: String(err) }
    }
  })
}
