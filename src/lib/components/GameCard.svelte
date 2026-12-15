<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import { canPlay, launch, platform } from '../platform'
  import { api } from '../tauri'
  import type { Game } from '../types'
  import PlaceholderArt from './PlaceholderArt.svelte'
  import Cover from './Cover.svelte'
  import TemplateView from './TemplateView.svelte'
  import { component, gameData, toggleFavorite, type TemplateAction } from '../tpl/view'
  export let game: Game
  let hovered = false
  let focused = false
  let imgError = false
  const emit = createEventDispatcher()

  async function play(e: MouseEvent) {
    e.stopPropagation()
    await launch(game)
  }

  async function star(e?: MouseEvent) {
    e?.stopPropagation()
    const updated = await toggleFavorite(game)
    if (updated) emit('update', updated)
  }

  // Theme template (game-card.tpl).
  $: data = { game: gameData(game) }
  $: slots = { cover: component(Cover, () => ({ game })) }
  function onAction(a: TemplateAction) {
    if (a.action === 'play') launch(game)
    else if (a.action === 'open') emit('select', game)
    else if (a.action === 'favorite') star()
  }
</script>

<TemplateView name="game-card.tpl" {data} {slots} key={game.id} on:action={e => onAction(e.detail)}>
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
  data-ui="game-card"
  data-game-id={game.id}
  on:focus={() => focused = true}
  on:blur={() => focused = false}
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
      <PlaceholderArt name={game.name} />
    {/if}

    {#if (hovered || focused) && canPlay(game, $platform)}
      <div class="absolute inset-0 bg-bg/70 flex items-center justify-center">
        <button data-ui="card-play" tabindex="-1" on:click={play}
          class="w-11 h-11 rounded-full bg-accent hover:bg-accent-h text-on-accent flex items-center justify-center transition-colors shadow-lg">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        </button>
      </div>
    {/if}

    {#if hovered || focused || game.favorite}
      <button data-ui="card-favorite" tabindex="-1" data-active={game.favorite} on:click={star}
        title={game.favorite ? 'Remove from favorites' : 'Add to favorites'}
        class="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-bg/85 flex items-center justify-center transition-colors {game.favorite ? 'text-yellow-400' : 'text-dim hover:text-yellow-400'}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill={game.favorite ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="2" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
      </button>
    {/if}

    {#if game.emu_platform}
      <div class="absolute top-2 left-2 max-w-[75%] truncate text-[10px] font-semibold px-1.5 py-0.5 rounded bg-bg/85 text-accent border border-accent/40"
        title={game.kind === 'emulator' ? `Emulator for ${game.emu_platform}` : `Runs in an emulator: ${game.emu_platform}`}>
        {game.kind === 'emulator' ? 'Emulator · ' : ''}{game.emu_platform}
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
</TemplateView>
