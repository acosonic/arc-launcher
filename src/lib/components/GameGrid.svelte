<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import type { Game } from '../types'
  import GameCard from './GameCard.svelte'
  import Cover from './Cover.svelte'
  import TemplateView from './TemplateView.svelte'
  import { launch, platform } from '../platform'
  import { api } from '../tauri'
  import { component, gameData, toggleFavorite, type TemplateAction } from '../tpl/view'
  export let games: Game[]
  /** Number of games in the whole library, before search and filters. */
  export let total = games.length
  const emit = createEventDispatcher()

  // Theme template (library.tpl).
  const find = (id?: string) => games.find(g => g.id === id)
  $: data = { games: games.map(gameData), count: games.length, total }
  $: slots = {
    cover: component(Cover, el => { const game = find(el.dataset.id); return game ? { game } : null }),
  }
  function onAction(a: TemplateAction) {
    const game = find(a.id)
    if (!game) return
    if (a.action === 'play') launch(game.id)
    else if (a.action === 'open') emit('select', game)
    else if (a.action === 'favorite') toggleFavorite(game).then(g => g && emit('update', g))
  }
</script>

<TemplateView name="library.tpl" {data} {slots} on:action={e => onAction(e.detail)}>
<div data-ui="game-grid" class="h-full overflow-y-auto p-3 md:p-6">
  {#if !games.length}
    <div class="h-full flex flex-col items-center justify-center text-center gap-4">
      <div class="w-16 h-16 rounded-2xl border-2 border-dashed border-border flex items-center justify-center">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" style="stroke: var(--muted)" stroke-width="1.5"><path d="M12 5v14M5 12h14"/></svg>
      </div>
      <div>
        {#if total}
          <p class="font-medium mb-1">No games match</p>
          <p class="text-dim text-sm">Nothing fits the search and filters ({total} {total === 1 ? 'game' : 'games'} in the library)</p>
        {:else}
          <p class="font-medium mb-1">No games yet</p>
          <p class="text-dim text-sm">{$platform.mobile ? 'Use Scan in the menu to search a folder for games and ROMs' : 'Drop a game or ROM anywhere, or use Scan to search a folder'}</p>
        {/if}
      </div>
    </div>
  {:else}
    <div class="grid gap-3 md:gap-4" style="grid-template-columns: repeat(auto-fill, minmax(155px, 1fr))">
      {#each games as game (game.id)}
        <GameCard {game} on:select={e => emit('select', e.detail)} on:update={e => emit('update', e.detail)} />
      {/each}
    </div>
  {/if}
</div>
</TemplateView>
