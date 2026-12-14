<script lang="ts">
  import { onMount } from 'svelte'
  import { listen } from '@tauri-apps/api/event'
  import { api } from './lib/tauri'
  import { loadTheme, templateErrors } from './lib/theme'
  import type { Game } from './lib/types'
  import Sidebar from './lib/components/Sidebar.svelte'
  import GameGrid from './lib/components/GameGrid.svelte'
  import GamePage from './lib/components/GamePage.svelte'
  import Settings from './lib/components/Settings.svelte'
  import Scan from './lib/components/Scan.svelte'
  import DropOverlay from './lib/components/DropOverlay.svelte'

  type View = 'library' | 'scan' | 'settings'

  let games: Game[] = []
  let view: View = 'library'
  let selectedGame: Game | null = null
  let search = ''
  let genreFilter = ''
  let platformFilter = ''
  let isDragging = false
  let adding = false
  let addStatus: string | null = null

  async function loadGames() {
    games = await api.getGames()
  }

  // Paths waiting to be added; dropped files and scan picks share one queue.
  let queue: string[] = []
  let queued = 0
  let done = 0

  function queuePaths(paths: string[]) {
    queue = [...queue, ...paths]
    queued += paths.length
    if (!adding) drainQueue()
  }

  async function drainQueue() {
    adding = true
    let failed = 0
    while (queue.length) {
      const path = queue[0]
      queue = queue.slice(1)
      const name = path.split(/[\\/]/).pop() ?? path
      const count = queued > 1 ? `${done + 1}/${queued} · ` : ''
      addStatus = `${count}Identifying "${name}"…`
      try {
        const result = await api.addGame(path)
        if (result.success) {
          addStatus = `${count}Added: ${result.game?.name}`
          await loadGames()
        } else {
          failed++
          addStatus = `Error: ${result.error}`
        }
      } catch (e) {
        failed++
        addStatus = `Error: ${e}`
      }
      done++
    }
    if (queued > 1) {
      addStatus = failed ? `Added ${done - failed} of ${queued} games, ${failed} failed` : `Added ${done} games`
    }
    adding = false
    queued = 0
    done = 0
    setTimeout(() => { if (!adding) addStatus = null }, 3000)
  }

  onMount(async () => {
    loadTheme()
    // A theme file edited in another program shows up on return to the app.
    window.addEventListener('focus', loadTheme)
    await loadGames()
    // Listen for files dropped via Tauri native drag-drop
    await listen<{ paths: string[] }>('tauri://drag-drop', async (event) => {
      isDragging = false
      const paths = event.payload.paths ?? (event.payload as unknown as string[])
      queuePaths(paths)
    })
    await listen('tauri://drag-enter', () => { isDragging = true })
    await listen('tauri://drag-leave', () => { isDragging = false })
  })

  $: allPlatforms = [...new Set(games.map(g => g.emu_platform).filter((p): p is string => !!p))].sort()
  $: if (platformFilter && !allPlatforms.includes(platformFilter)) platformFilter = ''
  $: allGenres = [...new Set(games.flatMap(g => g.genres))].sort()
  $: filtered = games.filter(g => {
    const ms = !search || g.name.toLowerCase().includes(search.toLowerCase())
    const mg = !genreFilter || g.genres.includes(genreFilter)
    const mp = !platformFilter || g.emu_platform === platformFilter
    return ms && mg && mp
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

<div data-ui="app" class="flex h-screen w-screen overflow-hidden bg-bg">
  <Sidebar
    {view}
    on:view={e => { view = e.detail; selectedGame = null }}
    bind:search
    genres={allGenres}
    bind:genreFilter
    platforms={allPlatforms}
    bind:platformFilter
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
    {:else if view === 'scan'}
      <Scan busy={adding} on:add={e => queuePaths(e.detail)} />
    {:else if view === 'settings'}
      <Settings />
    {:else}
      <GameGrid games={filtered} total={games.length} on:select={e => selectedGame = e.detail} />
    {/if}

    {#if isDragging}
      <DropOverlay />
    {/if}

    {#if Object.keys($templateErrors).length}
      <div data-ui="template-errors" class="absolute z-30 top-4 right-4 max-w-md bg-red-900/90 border border-red-700 text-white rounded-lg px-4 py-3 text-xs shadow-xl select-text">
        <p class="font-semibold mb-1">Theme template problem — showing the built-in view instead</p>
        {#each Object.values($templateErrors) as message}
          <p class="font-mono break-words">{message}</p>
        {/each}
      </div>
    {/if}

    {#if addStatus}
      <div data-ui="toast" class="absolute z-30 bottom-6 left-1/2 -translate-x-1/2 bg-surface border border-border rounded-lg px-5 py-3 text-sm shadow-xl flex items-center gap-3">
        {#if adding}
          <span class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block"></span>
        {/if}
        {addStatus}
      </div>
    {/if}
  </main>
</div>
