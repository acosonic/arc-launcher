<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { Game } from '../types'
  import PlaceholderArt from './PlaceholderArt.svelte'
  export let game: Game

  let lightbox: string | null = null
  let coverError = false
  let refetching = false
  let showAdvanced = false
  let argsDraft = ''
  let argsStatus: 'idle' | 'saving' | 'saved' = 'idle'
  const emit = createEventDispatcher()

  async function handleRefetch() {
    refetching = true
    const result = await api.refetchMetadata(game.id)
    if (result.success && result.game) emit('update', result.game)
    refetching = false
  }

  async function saveArgs() {
    argsStatus = 'saving'
    const result = await api.setLaunchArgs(game.id, argsDraft)
    if (result.success && result.game) emit('update', result.game)
    argsStatus = 'saved'
    setTimeout(() => { if (argsStatus === 'saved') argsStatus = 'idle' }, 2000)
  }

  // Reload per-game UI state whenever a different game is shown.
  $: game, (coverError = false)
  $: game, (argsDraft = game.launch_args ?? '', argsStatus = 'idle')
  $: isRom = game.kind === 'rom'
  $: ytSrc = game.youtube_video_id
    ? `https://www.youtube.com/embed/${game.youtube_video_id}?rel=0&modestbranding=1`
    : null
  $: ytSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent((game.youtube_search_query ?? game.name) + ' trailer')}`
</script>

<div data-ui="game-page" class="h-full overflow-y-auto relative">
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
          <button data-ui="play" on:click={() => api.launchGame(game.id)}
            class="flex items-center gap-2 bg-accent hover:bg-accent-h px-5 py-2.5 rounded-lg text-sm font-medium text-on-accent transition-colors">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            Play
          </button>
          <button on:click={handleRefetch} disabled={refetching}
            class="flex items-center gap-2 bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors disabled:opacity-50">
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
            <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" style="fill: var(--bg)"/>
          </svg>
          Watch on YouTube
        </a>
      {/if}
    </div>
    {/if}

    <!-- Advanced: per-game launch options -->
    <div class="mt-10 border-t border-border pt-6">
      <button on:click={() => showAdvanced = !showAdvanced}
        class="flex items-center gap-2 text-xs font-semibold text-dim uppercase tracking-widest hover:text-bright transition-colors">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          class="transition-transform {showAdvanced ? 'rotate-90' : ''}"><polyline points="9 18 15 12 9 6"/></svg>
        Advanced
      </button>

      {#if showAdvanced}
        <div class="mt-4 flex flex-col gap-4 max-w-2xl">
          <div class="flex flex-col gap-1.5">
            <span class="text-xs text-muted">{isRom ? 'ROM / file' : 'Executable / command'}</span>
            <code class="text-xs text-dim bg-surface border border-border rounded-lg px-3 py-2 break-all">{game.executable_path}</code>
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="launch-args" class="text-sm font-medium">Launch arguments</label>
            <div class="flex gap-2">
              <input id="launch-args" bind:value={argsDraft}
                placeholder={isRom ? 'e.g. --fullscreen' : 'e.g. --fullscreen --no-vsync'}
                on:keydown={e => e.key === 'Enter' && saveArgs()}
                class="flex-1 bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
              <button on:click={saveArgs} disabled={argsStatus === 'saving'}
                class="flex items-center gap-2 bg-accent hover:bg-accent-h text-on-accent px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                {#if argsStatus === 'saved'}
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                  Saved
                {:else}
                  {argsStatus === 'saving' ? 'Saving…' : 'Save'}
                {/if}
              </button>
            </div>
            <p class="text-xs text-muted">
              Added to the launch command.
              {isRom
                ? 'For a ROM this runs the file with these arguments; leave empty to open it in the default program.'
                : 'Separate flags with spaces.'}
            </p>
          </div>

          {#if argsDraft.trim()}
            <div class="flex flex-col gap-1.5">
              <span class="text-xs text-muted">Resulting command</span>
              <code class="text-xs text-accent bg-surface border border-border rounded-lg px-3 py-2 break-all">{game.executable_path} {argsDraft.trim()}</code>
            </div>
          {/if}
        </div>
      {/if}
    </div>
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
