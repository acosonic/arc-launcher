<script lang="ts">
  import { onMount } from 'svelte'
  import { listen } from '@tauri-apps/api/event'
  import { api } from './lib/tauri'
  import type { Game } from './lib/types'
  import Sidebar from './lib/components/Sidebar.svelte'
  import GameGrid from './lib/components/GameGrid.svelte'
  import GamePage from './lib/components/GamePage.svelte'
  import Settings from './lib/components/Settings.svelte'
  import DropOverlay from './lib/components/DropOverlay.svelte'

  type View = 'library' | 'settings'

  let games: Game[] = []
  let view: View = 'library'
  let selectedGame: Game | null = null
  let search = ''
  let genreFilter = ''
  let isDragging = false
  let adding = false
  let addStatus: string | null = null

  async function loadGames() {
    games = await api.getGames()
  }

  onMount(async () => {
    await loadGames()
    // Listen for files dropped via Tauri native drag-drop
    await listen<{ paths: string[] }>('tauri://drag-drop', async (event) => {
      isDragging = false
      const paths = event.payload.paths ?? (event.payload as unknown as string[])
      for (const path of paths) {
        adding = true
        const name = path.split(/[\\/]/).pop() ?? path
        addStatus = `Identifying "${name}"…`
        const result = await api.addGame(path)
        if (result.success) {
          addStatus = `Added: ${result.game?.name}`
          await loadGames()
        } else {
          addStatus = `Error: ${result.error}`
        }
      }
      adding = false
      setTimeout(() => { addStatus = null }, 3000)
    })
    await listen('tauri://drag-enter', () => { isDragging = true })
    await listen('tauri://drag-leave', () => { isDragging = false })
  })

  $: allGenres = [...new Set(games.flatMap(g => g.genres))].sort()
  $: filtered = games.filter(g => {
    const ms = !search || g.name.toLowerCase().includes(search.toLowerCase())
    const mg = !genreFilter || g.genres.includes(genreFilter)
    return ms && mg
  })

  function handleGameUpdate(updated: Game) {
    games = games.map(g => g.id === updated.id ? updated : g)
    selectedGame = updated
  }

  async function handleGameDelete(id: string) {
    await api.deleteGame(id)
    selectedGame = null
    await loadGames()
  }
</script>

<div class="flex h-screen w-screen overflow-hidden bg-bg">
  <Sidebar
    {view}
    on:view={e => { view = e.detail; selectedGame = null }}
    bind:search
    genres={allGenres}
    bind:genreFilter
    gameCount={games.length}
    hasBack={!!selectedGame}
    on:back={() => selectedGame = null}
  />

  <main class="flex-1 overflow-hidden relative">
    {#if selectedGame}
      <GamePage
        game={selectedGame}
        on:back={() => selectedGame = null}
        on:update={e => handleGameUpdate(e.detail)}
        on:delete={e => handleGameDelete(e.detail)}
      />
    {:else if view === 'settings'}
      <Settings />
    {:else}
      <GameGrid games={filtered} on:select={e => selectedGame = e.detail} />
    {/if}

    {#if isDragging}
      <DropOverlay />
    {/if}

    {#if addStatus}
      <div class="absolute bottom-6 left-1/2 -translate-x-1/2 bg-surface border border-border rounded-lg px-5 py-3 text-sm shadow-xl flex items-center gap-3">
        {#if adding}
          <span class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block"></span>
        {/if}
        {addStatus}
      </div>
    {/if}
  </main>
</div>
