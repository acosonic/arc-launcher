<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { Game } from '../types'
  export let game: Game
  let hovered = false
  let imgError = false
  const emit = createEventDispatcher()

  async function play(e: MouseEvent) {
    e.stopPropagation()
    await api.launchGame(game.id)
  }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
  class="cursor-pointer relative rounded-xl overflow-hidden border border-border hover:border-accent/40 transition-all duration-200 hover:scale-[1.02] hover:shadow-xl"
  on:click={() => emit('select', game)}
  on:mouseenter={() => hovered = true}
  on:mouseleave={() => hovered = false}
  on:keydown={e => e.key === 'Enter' && emit('select', game)}
  role="button" tabindex="0"
>
  <div class="aspect-[2/3] bg-surface relative overflow-hidden">
    {#if game.cover_url && !imgError}
      <img src={game.cover_url} alt={game.name} class="w-full h-full object-cover"
        on:error={() => imgError = true} />
    {:else}
      <div class="w-full h-full flex items-center justify-center bg-gradient-to-br from-surface to-bg">
        <span class="text-4xl font-bold text-border select-none">{game.name[0]?.toUpperCase()}</span>
      </div>
    {/if}

    {#if hovered}
      <div class="absolute inset-0 bg-bg/70 flex items-center justify-center">
        <button on:click={play}
          class="w-11 h-11 rounded-full bg-accent hover:bg-accent-h flex items-center justify-center transition-colors shadow-lg">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        </button>
      </div>
    {/if}

    {#if game.metacritic}
      <div class="absolute top-2 right-2 text-xs font-bold px-1.5 py-0.5 rounded text-white
        {game.metacritic >= 75 ? 'bg-green-600' : game.metacritic >= 50 ? 'bg-yellow-600' : 'bg-red-700'}">
        {game.metacritic}
      </div>
    {/if}
  </div>

  <div class="p-2.5 bg-surface">
    <p class="text-xs font-medium truncate">{game.name}</p>
    {#if game.release_year}
      <p class="text-xs text-muted mt-0.5">{game.release_year}</p>
    {/if}
  </div>
</div>
