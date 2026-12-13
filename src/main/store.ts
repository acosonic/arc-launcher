import Store from 'electron-store'
import type { Game, ApiKeys } from '../shared/types'

interface StoreSchema {
  games: Game[]
  apiKeys: ApiKeys
}

export const store = new Store<StoreSchema>({
  defaults: {
    games: [],
    apiKeys: { openai: '', rawg: '', youtube: '' },
  },
})

export function getGames(): Game[] {
  return store.get('games')
}

export function saveGame(game: Game): void {
  const games = getGames()
  const idx = games.findIndex((g) => g.id === game.id)
  if (idx >= 0) games[idx] = game
  else games.push(game)
  store.set('games', games)
}

export function deleteGame(id: string): void {
  store.set(
    'games',
    getGames().filter((g) => g.id !== id)
  )
}

export function getApiKeys(): ApiKeys {
  return store.get('apiKeys')
}

export function saveApiKeys(keys: ApiKeys): void {
  store.set('apiKeys', keys)
}
