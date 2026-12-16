<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import SearchBox from './SearchBox.svelte'
  import { platform } from '../platform'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import logo from '../../assets/arc-logo.svg'
  import { musicOn } from '../chip/music'
  import TemplateView from './TemplateView.svelte'
  import { component, type TemplateAction } from '../tpl/view'
  export let view: 'library' | 'plays' | 'scan' | 'settings' | 'about'
  export let search: string
  export let genres: string[]
  export let genreFilter: string
  export let platforms: string[] = []
  export let platformFilter = ''
  export let gameCount: number
  export let favoritesOnly = false
  export let favoriteCount = 0
  export let folders: { name: string; count: number }[] = []
  export let folderFilter = ''
  export let tags: { name: string; count: number }[] = []
  /** Selected tags; a game must have all of them. */
  export let tagFilter: string[] = []
  export let hasBack: boolean

  const emit = createEventDispatcher()

  // Theme template (sidebar.tpl). The search text is left out of its data on
  // purpose: typing must not re-render the template around the search box.
  $: data = {
    view, genres, platforms, genre: genreFilter, platform: platformFilter, game_count: gameCount, has_back: hasBack,
    favorites_only: favoritesOnly, favorite_count: favoriteCount,
    folders: folders.map(f => f.name), folder: folderFilter,
    tags: tags.map(t => t.name), active_tags: tagFilter,
  }

  function toggleTag(tag: string) {
    tagFilter = tagFilter.includes(tag) ? tagFilter.filter(t => t !== tag) : [...tagFilter, tag]
  }
  function showFavorites() {
    // From another view the button always opens the favourites; in the library it toggles.
    favoritesOnly = view === 'library' ? !favoritesOnly : true
    emit('view', 'library')
  }
  const slots = {
    search: component(SearchBox, () => ({ value: search }), { input: (v: string) => (search = v) }),
  }
  function onAction(a: TemplateAction) {
    if (a.action === 'back') emit('back')
    else if (a.action === 'view' && a.view) { if (a.view === 'library') favoritesOnly = false; emit('view', a.view) }
    else if (a.action === 'genre') genreFilter = !a.value || a.value === genreFilter ? '' : a.value
    else if (a.action === 'platform') platformFilter = !a.value || a.value === platformFilter ? '' : a.value
    else if (a.action === 'favorites') showFavorites()
    else if (a.action === 'folder') folderFilter = !a.value || a.value === folderFilter ? '' : a.value
    else if (a.action === 'tag') { if (a.value) toggleTag(a.value); else tagFilter = [] }
  }
</script>

<TemplateView name="sidebar.tpl" {data} {slots} on:action={e => onAction(e.detail)}>
<aside data-ui="sidebar" class="w-52 flex flex-col bg-surface border-r border-border h-screen py-4 gap-1 shrink-0">
  <div class="px-4 pb-3 flex items-center gap-2.5 select-none" data-tauri-drag-region>
    <!-- Large enough for the flame of the logo to be seen burning. -->
    <img data-ui="logo" src={logo} alt="" class="w-11 h-11 shrink-0" draggable="false" />
    <span class="font-semibold text-base tracking-wide">Arc</span>
  </div>

  {#if hasBack}
    <button on:click={() => emit('back')}
      class="mx-3 mb-1 flex items-center gap-2 text-dim hover:text-bright text-sm px-2 py-1.5 rounded-md hover:bg-border transition-colors">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
      Back
    </button>
  {/if}

  <div class="px-3">
    <input data-search bind:value={search} placeholder="Search…" title="Search name, genre, tag, folder, system or year (Ctrl+F)"
      class="w-full bg-bg border border-border rounded-md px-3 py-1.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors" />
  </div>

  <nav class="mt-2 px-2 flex flex-col gap-0.5">
    <button data-ui="nav-item" data-active={view === 'library' && !favoritesOnly} on:click={() => { favoritesOnly = false; emit('view', 'library') }}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'library' && !favoritesOnly ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
        <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
      </svg>
      Library
      <span class="ml-auto text-xs text-muted">{gameCount}</span>
    </button>
    <button data-ui="nav-item" data-active={view === 'library' && favoritesOnly} on:click={showFavorites}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'library' && favoritesOnly ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill={favoritesOnly ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>
      Favorites
      <span class="ml-auto text-xs text-muted">{favoriteCount}</span>
    </button>
    <button data-ui="nav-item" data-active={view === 'plays'} on:click={() => emit('view', 'plays')}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'plays' ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 20v-7M12 20V4M19 20v-11"/></svg>
      Most played
    </button>
    <button data-ui="nav-item" data-active={view === 'scan'} on:click={() => emit('view', 'scan')}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'scan' ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>
      </svg>
      Scan
    </button>
    <button data-ui="nav-item" data-active={view === 'settings'} on:click={() => emit('view', 'settings')}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'settings' ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="3"/>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.65 1.65 0 0 0 15 19.4a1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
      </svg>
      Settings
    </button>
    <button data-ui="nav-item" data-active={view === 'about'} on:click={() => emit('view', 'about')}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'about' ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
      </svg>
      About
      {#if $musicOn}<span data-ui="music-on" class="ml-auto text-xs text-accent" title="Music is on">♪</span>{/if}
    </button>
    {#if !$platform.mobile}
    <button on:click={() => getCurrentWindow().close()}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left text-dim hover:text-red-400 hover:bg-border mt-1">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
      </svg>
      Exit
    </button>
    {/if}
  </nav>

  {#if genres.length || platforms.length || folders.length || tags.length}
    <div class="mt-4 px-3 flex-1 overflow-y-auto">
      {#if folders.length}
        <p class="text-xs text-muted uppercase tracking-widest mb-2 px-1">Folders</p>
        <button on:click={() => folderFilter = ''}
          class="w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors {!folderFilter ? 'text-accent' : 'text-dim hover:text-bright'}">
          All
        </button>
        {#each folders as f (f.name)}
          <button on:click={() => folderFilter = folderFilter === f.name ? '' : f.name}
            class="w-full flex items-center gap-1.5 text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors {folderFilter === f.name ? 'text-accent' : 'text-dim hover:text-bright'}">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="shrink-0"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            <span class="truncate">{f.name}</span>
            <span class="ml-auto text-muted">{f.count}</span>
          </button>
        {/each}
        <div class="mb-4"></div>
      {/if}
      {#if tags.length}
        <p class="text-xs text-muted uppercase tracking-widest mb-2 px-1 flex items-center">
          Tags
          {#if tagFilter.length}
            <button on:click={() => tagFilter = []} class="ml-auto normal-case tracking-normal text-accent hover:text-accent-h">clear</button>
          {/if}
        </p>
        <div class="flex flex-wrap gap-1 px-1 mb-4">
          {#each tags as t (t.name)}
            <button data-ui="tag" data-active={tagFilter.includes(t.name)} on:click={() => toggleTag(t.name)} title="{t.count} {t.count === 1 ? 'game' : 'games'}"
              class="text-[11px] px-2 py-0.5 rounded-full border transition-colors {tagFilter.includes(t.name) ? 'bg-accent text-on-accent border-accent' : 'border-border text-dim hover:text-bright hover:border-accent/40'}">
              {t.name}
            </button>
          {/each}
        </div>
      {/if}
      {#if platforms.length}
        <p class="text-xs text-muted uppercase tracking-widest mb-2 px-1">Emulated</p>
        <button on:click={() => platformFilter = ''}
          class="w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors {!platformFilter ? 'text-accent' : 'text-dim hover:text-bright'}">
          All
        </button>
        {#each platforms as p}
          <button on:click={() => platformFilter = platformFilter === p ? '' : p}
            class="w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors {platformFilter === p ? 'text-accent' : 'text-dim hover:text-bright'}">
            {p}
          </button>
        {/each}
      {/if}
      {#if genres.length}
      <p class="text-xs text-muted uppercase tracking-widest mb-2 px-1 {platforms.length ? 'mt-4' : ''}">Genres</p>
      <button on:click={() => genreFilter = ''}
        class="w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors {!genreFilter ? 'text-accent' : 'text-dim hover:text-bright'}">
        All
      </button>
      {#each genres as g}
        <button on:click={() => genreFilter = genreFilter === g ? '' : g}
          class="w-full text-left px-2 py-1 rounded text-xs mb-0.5 transition-colors {genreFilter === g ? 'text-accent' : 'text-dim hover:text-bright'}">
          {g}
        </button>
      {/each}
      {/if}
    </div>
  {/if}

  {#if !$platform.mobile}
  <div class="px-4 mt-auto pt-3 border-t border-border">
    <p class="text-xs text-muted">Drop a game or ROM to add</p>
  </div>
  {/if}
</aside>
</TemplateView>
