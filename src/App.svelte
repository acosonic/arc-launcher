<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { listen } from '@tauri-apps/api/event'
  import { api } from './lib/tauri'
  import { loadTheme, templateErrors } from './lib/theme'
  import { applyFilters, counted } from './lib/filter'
  import { initNavigation, onBack, focusDefault, focusElement, padConnected, inputMode } from './lib/nav'
  import { toggleFavorite } from './lib/tpl/view'
  import PadHints from './lib/components/PadHints.svelte'
  import { onBackButtonPress, exit } from '@tauri-apps/api/app'
  import { loadPlatform, launch, notice, platform, say, started, wide } from './lib/platform'
  import { goBack } from './lib/nav/back'
  import type { Game } from './lib/types'
  import Sidebar from './lib/components/Sidebar.svelte'
  import GameGrid from './lib/components/GameGrid.svelte'
  import GamePage from './lib/components/GamePage.svelte'
  import Plays from './lib/components/Plays.svelte'
  import About from './lib/components/About.svelte'
  import { flying } from './lib/flight/state'
  import { initMusic } from './lib/chip/music'
  import Settings from './lib/components/Settings.svelte'
  import Scan from './lib/components/Scan.svelte'
  import DropOverlay from './lib/components/DropOverlay.svelte'

  type View = 'library' | 'plays' | 'scan' | 'settings' | 'about'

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
        } else if (result.error === 'already in library') {
          queued--  // don't count skipped files in the total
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
  const SECTIONS = ['library', 'favorites', 'plays', 'scan', 'settings', 'about'] as const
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
      play: id => { const game = gameFor(id); if (game) launch(game) },
      section: cycleSection,
      exit: () => exit(0),
    })
    const stopBack = onBack(() => {
      if (drawer) { drawer = false; return true }
      if (selectedGame) { closeGame(); return true }
      if (view !== 'library' || favoritesOnly) { view = 'library'; favoritesOnly = false; refocus(); return true }
      return false
    })
    // Android's back button or gesture: the same as Escape, and at the top
    // level it leaves the app, as it does everywhere on Android.
    let backButton: { unregister: () => Promise<void> } | undefined
    loadPlatform().then(async () => {
      if ($platform.os !== 'android') return
      try { backButton = await onBackButtonPress(() => { if (!goBack()) exit(0) }) } catch { /* the default stays */ }
    })
    const stopMusic = initMusic()
    return () => { stopNav(); stopBack(); stopMusic(); backButton?.unregister() }
  })

  // ── Narrow screens: the sidebar is a drawer behind a menu button ───────
  let drawer = false
  $: if ($wide) drawer = false
  $: title = selectedGame ? selectedGame.name
    : view === 'plays' ? 'Most played' : view === 'scan' ? 'Scan' : view === 'settings' ? 'Settings' : view === 'about' ? 'About' : favoritesOnly ? 'Favorites' : 'Library'

  /** Choosing something in the drawer closes it; typing in its search box does not. */
  function drawerClick(e: MouseEvent) {
    const el = e.target as HTMLElement
    if (el.closest('input, textarea, select')) return
    if (el.closest('button, a, [data-action]')) drawer = false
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

  // A game was started from anywhere: show its new play count. Not as a
  // reactive statement: what depends on `games` would not be worked out again.
  onMount(() => started.subscribe(game => { if (game) handleGameUpdate(game) }))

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

<div data-ui="app" class="flex flex-col md:flex-row h-screen w-screen overflow-hidden bg-bg">
  <header data-ui="topbar" class="md:hidden shrink-0 h-12 flex items-center gap-1 px-2 bg-surface border-b border-border">
    {#if selectedGame}
      <button aria-label="Back" on:click={closeGame} class="w-10 h-10 flex items-center justify-center rounded-lg text-dim hover:text-bright">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
    {:else}
      <button aria-label="Menu" on:click={() => drawer = true} class="w-10 h-10 flex items-center justify-center rounded-lg text-dim hover:text-bright">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
      </button>
    {/if}
    <p class="flex-1 min-w-0 truncate text-sm font-semibold">{title}</p>
    {#if !selectedGame && view === 'library'}
      <span class="text-xs text-muted px-2">{filtered.length}</span>
    {/if}
  </header>

  {#if drawer}
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
    <div data-ui="drawer-shade" class="md:hidden fixed inset-0 z-30 bg-bg/70" on:click={() => drawer = false}></div>
  {/if}

  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
  <div data-ui="drawer" inert={!$wide && !drawer} on:click={drawerClick}
    class="fixed inset-y-0 left-0 z-40 flex shrink-0 transition-transform duration-200 md:static md:translate-x-0 {drawer ? 'translate-x-0' : '-translate-x-full'}">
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
  </div>

  <main class="flex-1 min-h-0 min-w-0 overflow-hidden relative">
    {#if selectedGame}
      <GamePage
        game={selectedGame}
        folders={allFolders.map(f => f.name)}
        {tagSuggestions}
        on:back={closeGame}
        on:update={e => handleGameUpdate(e.detail)}
        on:delete={e => handleGameDelete(e.detail)}
      />
    {:else if view === 'plays'}
      <Plays {games} on:select={e => { openGame(e.detail); refocus('[data-nav-default]') }} />
    {:else if view === 'scan'}
      <Scan busy={adding} on:add={e => queuePaths(e.detail)} on:added={e => { loadGames(); say(`Added ${e.detail.length} ${e.detail.length === 1 ? 'game' : 'games'}`) }}
        on:updated={e => { loadGames(); say(`Updated ${e.detail} ${e.detail === 1 ? 'game' : 'games'}`) }} />
    {:else if view === 'settings'}
      <Settings />
    {:else if view === 'about'}
      <About />
    {:else}
      <GameGrid games={filtered} total={games.length} on:select={e => { openGame(e.detail); refocus('[data-nav-default]') }} on:update={e => handleGameUpdate(e.detail)} />
    {/if}

    {#if $padConnected && !$flying}
      <PadHints inGame={!!selectedGame} canPlay={$platform.can_launch || $platform.installed_apps} />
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

    {#if addStatus || $notice}
      <div data-ui="toast" class="absolute z-30 bottom-6 left-1/2 -translate-x-1/2 max-w-[calc(100%-2rem)] bg-surface border border-border rounded-lg px-5 py-3 text-sm shadow-xl flex items-center gap-3">
        {#if adding && !$notice}
          <span class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block shrink-0"></span>
        {/if}
        <span class="min-w-0 break-words">{$notice ?? addStatus}</span>
      </div>
    {/if}
  </main>
</div>
