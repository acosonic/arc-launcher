<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { listen } from '@tauri-apps/api/event'
  import { api } from './lib/tauri'
  import { loadTheme, templateErrors } from './lib/theme'
  import { applyFilters, counted } from './lib/filter'
  import { initNavigation, onBack, focusDefault, focusElement, padConnected, inputMode } from './lib/nav'
  import { toggleFavorite } from './lib/tpl/view'
  import PadHints from './lib/components/PadHints.svelte'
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
  let favoritesOnly = false
  let folderFilter = ''
  let tagFilter: string[] = []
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

  // ── Keyboard and controller navigation ────────────────────────────────
  const SECTIONS = ['library', 'favorites', 'scan', 'settings'] as const
  /** The game whose page was opened last, to put focus back on its card. */
  let lastOpenedId = ''

  function openGame(game: Game) {
    lastOpenedId = game.id
    selectedGame = game
  }

  /** After the screen changed: move focus to something on the new screen. */
  async function refocus(preferred?: string) {
    if ($inputMode !== 'keys') return
    await tick()
    const el = preferred ? document.querySelector<HTMLElement>(preferred) : null
    if (!focusElement(el)) focusDefault()
  }

  function closeGame() {
    selectedGame = null
    refocus(lastOpenedId ? `[data-game-id="${lastOpenedId}"], [data-action="open"][data-id="${lastOpenedId}"]` : undefined)
  }

  function cycleSection(step: 1 | -1) {
    const at = view === 'library' ? (favoritesOnly ? 1 : 0) : SECTIONS.indexOf(view)
    const next = SECTIONS[(at + step + SECTIONS.length) % SECTIONS.length]
    selectedGame = null
    favoritesOnly = next === 'favorites'
    view = next === 'favorites' ? 'library' : next
    refocus()
  }

  const gameFor = (id: string | null) => (id ? games.find(g => g.id === id) : selectedGame) ?? null

  onMount(() => {
    const stopNav = initNavigation({
      favorite: async id => {
        const game = gameFor(id)
        const updated = game && await toggleFavorite(game)
        if (updated) handleGameUpdate(updated)
      },
      play: id => { const game = gameFor(id); if (game) api.launchGame(game.id) },
      section: cycleSection,
    })
    const stopBack = onBack(() => {
      if (selectedGame) { closeGame(); return true }
      if (view !== 'library' || favoritesOnly) { view = 'library'; favoritesOnly = false; refocus(); return true }
      return false
    })
    return () => { stopNav(); stopBack() }
  })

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
  $: allFolders = counted(games.map(g => g.folder))
  $: allTags = counted(games.flatMap(g => g.tags))
  $: favoriteCount = games.filter(g => g.favorite).length
  // Drop filters whose folder or tag no longer exists.
  $: if (folderFilter && !allFolders.some(f => f.name === folderFilter)) folderFilter = ''
  $: if (tagFilter.some(t => !allTags.some(a => a.name === t))) tagFilter = tagFilter.filter(t => allTags.some(a => a.name === t))
  $: filtered = applyFilters(games, {
    search, genre: genreFilter, platform: platformFilter, favoritesOnly, folder: folderFilter, tags: tagFilter,
  })
  // Tag suggestions: tags already in use, then genres, which are natural tags.
  $: tagSuggestions = [...new Set([...allTags.map(t => t.name), ...allGenres])]

  function handleGameUpdate(updated: Game) {
    games = games.map(g => g.id === updated.id ? updated : g)
    if (selectedGame?.id === updated.id) selectedGame = updated
  }

  // Ctrl+F, or "/" outside a text field, jumps to the search box.
  function onKey(e: KeyboardEvent) {
    const typing = (e.target as HTMLElement).matches?.('input, textarea, select')
    if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') && !(e.key === '/' && !typing)) return
    const box = document.querySelector<HTMLInputElement>('[data-search]')
    if (!box) return
    e.preventDefault()
    box.focus()
    box.select()
  }

  async function handleGameDelete(id: string) {
    await api.deleteGame(id)
    selectedGame = null
    await loadGames()
  }
</script>

<svelte:window on:keydown={onKey} />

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
    bind:favoritesOnly
    {favoriteCount}
    folders={allFolders}
    bind:folderFilter
    tags={allTags}
    bind:tagFilter
    hasBack={!!selectedGame}
    on:back={closeGame}
  />

  <main class="flex-1 overflow-hidden relative">
    {#if selectedGame}
      <GamePage
        game={selectedGame}
        folders={allFolders.map(f => f.name)}
        {tagSuggestions}
        on:back={closeGame}
        on:update={e => handleGameUpdate(e.detail)}
        on:delete={e => handleGameDelete(e.detail)}
      />
    {:else if view === 'scan'}
      <Scan busy={adding} on:add={e => queuePaths(e.detail)} />
    {:else if view === 'settings'}
      <Settings />
    {:else}
      <GameGrid games={filtered} total={games.length} on:select={e => { openGame(e.detail); refocus('[data-nav-default]') }} on:update={e => handleGameUpdate(e.detail)} />
    {/if}

    {#if $padConnected}
      <PadHints inGame={!!selectedGame} />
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
