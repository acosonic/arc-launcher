<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { Game } from '../types'
  import PlaceholderArt from './PlaceholderArt.svelte'
  export let game: Game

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

  $: game, (coverError = false)
  $: ytSrc = game.youtube_video_id
    ? `https://www.youtube.com/embed/${game.youtube_video_id}?rel=0&modestbranding=1`
    : null
  $: ytSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent((game.youtube_search_query ?? game.name) + ' trailer')}`
</script>

<div class="h-full overflow-y-auto relative">
  {#if game.background_url}
    <div class="absolute inset-0 bg-cover bg-center opacity-10 pointer-events-none"
      style="background-image: url({game.background_url})"></div>
  {/if}

  <div class="relative z-10 p-8 max-w-5xl mx-auto">
    <!-- Header -->
    <div class="flex gap-8 mb-8">
      <div class="shrink-0">
        {#if game.cover_url && !coverError}
          <img src={game.cover_url} alt={game.name} class="w-44 rounded-xl shadow-2xl border border-border"
            on:error={() => coverError = true} />
        {:else}
          <div class="w-44 h-64 rounded-xl overflow-hidden border border-border">
            <PlaceholderArt name={game.name} big />
          </div>
        {/if}
      </div>

      <div class="flex-1 flex flex-col justify-end gap-3">
        <h1 class="text-3xl font-bold">{game.name}</h1>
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

        <div class="flex gap-2 mt-1">
          <button on:click={() => api.launchGame(game.id)}
            class="flex items-center gap-2 bg-accent hover:bg-accent-h px-5 py-2.5 rounded-lg text-sm font-medium text-white transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            Play
          </button>
          <button on:click={handleRefetch} disabled={refetching}
            class="flex items-center gap-2 bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-white transition-colors disabled:opacity-50">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              class="{refetching ? 'animate-spin' : ''}">
              <path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
            </svg>
            {refetching ? 'Fetching…' : 'Refresh'}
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
            <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
            <img src={url} alt="Screenshot {i+1}"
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
      {#if ytSrc}
        <div class="rounded-xl overflow-hidden border border-border aspect-video max-w-2xl">
          <iframe src={ytSrc} class="w-full h-full" allow="autoplay; encrypted-media" allowfullscreen title="Trailer"></iframe>
        </div>
      {:else}
        <a href={ytSearch} target="_blank" rel="noreferrer"
          class="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-h transition-colors">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.95C5.12 20 12 20 12 20s6.88 0 8.59-.47a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/>
            <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="#0d0d0f"/>
          </svg>
          Watch on YouTube
        </a>
      {/if}
    </div>
    {/if}
  </div>
</div>

{#if lightbox}
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div class="fixed inset-0 z-50 bg-bg/90 flex items-center justify-center cursor-zoom-out"
    on:click={() => lightbox = null}
    on:keydown={e => e.key === 'Escape' && (lightbox = null)}>
    <img src={lightbox} alt="Screenshot" class="max-w-[90vw] max-h-[90vh] rounded-xl border border-border" />
  </div>
{/if}
