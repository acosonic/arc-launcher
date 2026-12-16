<script lang="ts">
  import { createEventDispatcher, onMount } from 'svelte'
  import { onBack } from '../nav'
  import { canPlay, launch, platform } from '../platform'
  import { api } from '../tauri'
  import type { Game } from '../types'
  import PlaceholderArt from './PlaceholderArt.svelte'
  import Trailer from './Trailer.svelte'
  import Advanced from './Advanced.svelte'
  import Cover from './Cover.svelte'
  import TemplateView from './TemplateView.svelte'
  import Organize from './Organize.svelte'
  import { playedText } from '../plays'
  import { component, gameData, toggleFavorite, type TemplateAction } from '../tpl/view'
  export let game: Game
  /** Folders and tags in use across the library, for suggestions. */
  export let folders: string[] = []
  export let tagSuggestions: string[] = []

  let lightbox: string | null = null
  let coverError = false
  let refetching = false
  const emit = createEventDispatcher()

  async function handleRefetch() {
    refetching = true
    const result = await api.refetchMetadata(game.id)
    if (result.success && result.game) emit('update', result.game)
    refetching = false
  }

  // Reload per-game UI state whenever a different game is shown.
  $: game, (coverError = false)
  $: game, (confirmRemove = false)

  // Theme template (game-page.tpl): its data, widgets and actions.
  $: data = { game: gameData(game), refetching }
  $: slots = {
    cover: component(Cover, () => ({ game, big: true })),
    trailer: component(Trailer, () => ({ game })),
    advanced: component(Advanced, () => ({ game }), { update: (g: Game) => emit('update', g) }),
    organize: component(Organize, () => ({ game, folders, suggestions: tagSuggestions }), { update: (g: Game) => emit('update', g) }),
  }
  let confirmRemove = false

  // Escape / B: close whatever is open on top of the page first.
  onMount(() => onBack(() => {
    if (lightbox) { lightbox = null; return true }
    if (confirmRemove) { confirmRemove = false; return true }
    return false
  }))

  async function star() {
    const updated = await toggleFavorite(game)
    if (updated) emit('update', updated)
  }

  function onAction(a: TemplateAction) {
    if (a.action === 'play') launch(game)
    else if (a.action === 'favorite') star()
    else if (a.action === 'refresh') { if (!refetching) handleRefetch() }
    else if (a.action === 'remove') confirmRemove = true
    else if (a.action === 'zoom' && a.src) lightbox = a.src
    else if (a.action === 'back') emit('back')
  }
</script>

<TemplateView name="game-page.tpl" {data} {slots} key={game.id} on:action={e => onAction(e.detail)}>
<div data-ui="game-page" class="h-full overflow-y-auto relative">
  {#if game.background_url}
    <div class="absolute inset-0 bg-cover bg-center opacity-10 pointer-events-none"
      style="background-image: url({game.background_url})"></div>
  {/if}

  <div class="relative z-10 p-4 md:p-8 max-w-5xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row gap-4 sm:gap-8 mb-8">
      <div class="shrink-0">
        {#if game.cover_url && !coverError}
          <img src={game.cover_url} alt={game.name} class="w-44 rounded-xl shadow-2xl border border-border"
            on:error={() => coverError = true} />
        {:else}
          <div class="w-44 h-64 rounded-xl overflow-hidden border border-border">
            {#if game.icon}<Cover game={{ ...game, cover_url: null }} big />{:else}<PlaceholderArt name={game.name} big />{/if}
          </div>
        {/if}
      </div>

      <div class="flex-1 flex flex-col justify-end gap-3">
        <h1 class="text-2xl sm:text-3xl font-bold">{game.name}</h1>
        <div class="flex flex-wrap gap-2">
          {#if game.emu_platform}
            <span class="text-xs px-2.5 py-1 rounded-full bg-accent/20 text-accent font-medium">
              {game.kind === 'emulator' ? 'Emulator for' : 'Emulated'} · {game.emu_platform}
            </span>
          {/if}
          {#each game.genres as g}
            <span class="text-xs px-2.5 py-1 rounded-full bg-border text-dim">{g}</span>
          {/each}
          {#if game.release_year}
            <span class="text-xs px-2.5 py-1 rounded-full bg-border text-dim">{game.release_year}</span>
          {/if}
          {#if game.metacritic}
            <span class="text-xs px-2.5 py-1 rounded-full font-bold
              {game.metacritic >= 75 ? 'bg-green-900/50 text-green-400' : game.metacritic >= 50 ? 'bg-yellow-900/50 text-yellow-400' : 'bg-red-900/50 text-red-400'}">
              Metacritic {game.metacritic}
            </span>
          {/if}
        </div>
        {#if playedText(game)}<p data-ui="play-count" class="text-xs text-dim">{playedText(game)}</p>{/if}

        <div class="flex flex-wrap gap-2 mt-1">
          {#if canPlay(game, $platform)}
          <button data-ui="play" data-nav-default on:click={() => launch(game)}
            class="flex items-center gap-2 bg-accent hover:bg-accent-h px-5 py-2.5 rounded-lg text-sm font-medium text-on-accent transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            Play
          </button>
          {/if}
          <button on:click={handleRefetch} disabled={refetching}
            class="flex items-center gap-2 bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors disabled:opacity-50">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              class="{refetching ? 'animate-spin' : ''}">
              <path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
            </svg>
            {refetching ? 'Fetching…' : 'Refresh'}
          </button>
          <button data-ui="favorite" data-active={game.favorite} on:click={star}
            class="flex items-center gap-2 bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm transition-colors {game.favorite ? 'text-yellow-400' : 'text-dim hover:text-bright'}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill={game.favorite ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            {game.favorite ? 'Favorite' : 'Add to favorites'}
          </button>
          <button on:click={() => emit('delete', game.id)}
            class="flex items-center gap-2 bg-surface hover:bg-red-900/30 border border-border hover:border-red-800 px-4 py-2.5 rounded-lg text-sm text-dim hover:text-red-400 transition-colors ml-auto">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/>
            </svg>
            Remove
          </button>
        </div>
      </div>
    </div>

    {#if game.description}
      <div class="mb-8">
        <h2 class="text-xs font-semibold text-dim uppercase tracking-widest mb-3">About</h2>
        <p class="text-sm text-dim leading-relaxed line-clamp-4">{game.description}</p>
      </div>
    {/if}

    {#if game.screenshots.length}
      <div class="mb-8">
        <h2 class="text-xs font-semibold text-dim uppercase tracking-widest mb-3">Screenshots</h2>
        <div class="flex gap-3 overflow-x-auto pb-2">
          {#each game.screenshots as url, i}
            <!-- svelte-ignore a11y-no-noninteractive-element-interactions a11y-no-noninteractive-tabindex -->
            <img src={url} alt="Screenshot {i+1}" tabindex="0"
              class="h-36 rounded-lg object-cover cursor-zoom-in shrink-0 border border-border hover:border-accent/40 transition-colors"
              on:click={() => lightbox = url}
              on:keydown={e => e.key === 'Enter' && (lightbox = url)} />
          {/each}
        </div>
      </div>
    {/if}

    {#if game.kind !== 'emulator'}
    <div>
      <h2 class="text-xs font-semibold text-dim uppercase tracking-widest mb-3">Video</h2>
      <Trailer {game} />
    </div>
    {/if}

    <div class="mt-10 border-t border-border pt-6">
      <h2 class="text-xs font-semibold text-dim uppercase tracking-widest mb-4">Organize</h2>
      <Organize {game} {folders} suggestions={tagSuggestions} on:update={e => emit('update', e.detail)} />
    </div>

    <div class="mt-10">
      <Advanced {game} on:update={e => emit('update', e.detail)} />
    </div>
  </div>
</div>
</TemplateView>

{#if confirmRemove}
  <div data-ui="confirm" data-nav-scope class="fixed z-40 bottom-6 left-1/2 -translate-x-1/2 bg-surface border border-border rounded-lg px-5 py-3 text-sm shadow-xl flex items-center gap-3">
    <span>Remove “{game.name}” from the library?</span>
    <button on:click={() => { confirmRemove = false; emit('delete', game.id) }}
      class="bg-red-700 hover:bg-red-800 text-white px-3 py-1.5 rounded-md text-sm transition-colors">Remove</button>
    <button data-nav-default on:click={() => confirmRemove = false}
      class="bg-bg hover:bg-border border border-border px-3 py-1.5 rounded-md text-sm text-dim hover:text-bright transition-colors">Cancel</button>
  </div>
{/if}

{#if lightbox}
  <!-- svelte-ignore a11y-no-static-element-interactions a11y-click-events-have-key-events -->
  <div data-ui="lightbox" data-nav-scope class="fixed inset-0 z-50 bg-bg/90 flex items-center justify-center cursor-zoom-out"
    on:click={() => lightbox = null}>
    <img src={lightbox} alt="Screenshot" class="max-w-[90vw] max-h-[90vh] rounded-xl border border-border" />
  </div>
{/if}
