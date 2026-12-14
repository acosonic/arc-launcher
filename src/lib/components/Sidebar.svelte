<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import SearchBox from './SearchBox.svelte'
  import TemplateView from './TemplateView.svelte'
  import { component, type TemplateAction } from '../tpl/view'
  export let view: 'library' | 'scan' | 'settings'
  export let search: string
  export let genres: string[]
  export let genreFilter: string
  export let platforms: string[] = []
  export let platformFilter = ''
  export let gameCount: number
  export let hasBack: boolean

  const emit = createEventDispatcher()

  // Theme template (sidebar.tpl). The search text is left out of its data on
  // purpose: typing must not re-render the template around the search box.
  $: data = { view, genres, platforms, genre: genreFilter, platform: platformFilter, game_count: gameCount, has_back: hasBack }
  const slots = {
    search: component(SearchBox, () => ({ value: search }), { input: (v: string) => (search = v) }),
  }
  function onAction(a: TemplateAction) {
    if (a.action === 'back') emit('back')
    else if (a.action === 'view' && a.view) emit('view', a.view)
    else if (a.action === 'genre') genreFilter = !a.value || a.value === genreFilter ? '' : a.value
    else if (a.action === 'platform') platformFilter = !a.value || a.value === platformFilter ? '' : a.value
  }
</script>

<TemplateView name="sidebar.tpl" {data} {slots} on:action={e => onAction(e.detail)}>
<aside data-ui="sidebar" class="w-52 flex flex-col bg-surface border-r border-border h-screen py-4 gap-1 shrink-0">
  <div class="px-4 pb-3 flex items-center gap-2 select-none" data-tauri-drag-region>
    <div data-ui="logo" class="w-7 h-7 rounded-lg bg-accent text-on-accent flex items-center justify-center">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
    </div>
    <span class="font-semibold text-sm tracking-wide">Arc</span>
  </div>

  {#if hasBack}
    <button on:click={() => emit('back')}
      class="mx-3 mb-1 flex items-center gap-2 text-dim hover:text-bright text-sm px-2 py-1.5 rounded-md hover:bg-border transition-colors">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
      Back
    </button>
  {/if}

  <div class="px-3">
    <input bind:value={search} placeholder="Search…"
      class="w-full bg-bg border border-border rounded-md px-3 py-1.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors" />
  </div>

  <nav class="mt-2 px-2 flex flex-col gap-0.5">
    <button data-ui="nav-item" data-active={view === 'library'} on:click={() => emit('view', 'library')}
      class="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors w-full text-left {view === 'library' ? 'bg-accent/20 text-accent' : 'text-dim hover:text-bright hover:bg-border'}">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
        <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>
      </svg>
      Library
      <span class="ml-auto text-xs text-muted">{gameCount}</span>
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
  </nav>

  {#if genres.length || platforms.length}
    <div class="mt-4 px-3 flex-1 overflow-y-auto">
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

  <div class="px-4 mt-auto pt-3 border-t border-border">
    <p class="text-xs text-muted">Drop a game or ROM to add</p>
  </div>
</aside>
</TemplateView>
