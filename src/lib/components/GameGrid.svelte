<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import type { Game } from '../types'
  import GameCard from './GameCard.svelte'
  export let games: Game[]
  const emit = createEventDispatcher()
</script>

<div data-ui="game-grid" class="h-full overflow-y-auto p-6">
  {#if !games.length}
    <div class="h-full flex flex-col items-center justify-center text-center gap-4">
      <div class="w-16 h-16 rounded-2xl border-2 border-dashed border-border flex items-center justify-center">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" style="stroke: var(--muted)" stroke-width="1.5"><path d="M12 5v14M5 12h14"/></svg>
      </div>
      <div>
        <p class="font-medium mb-1">No games yet</p>
        <p class="text-dim text-sm">Drop a game or ROM anywhere, or use Scan to search a folder</p>
      </div>
    </div>
  {:else}
    <div class="grid gap-4" style="grid-template-columns: repeat(auto-fill, minmax(155px, 1fr))">
      {#each games as game (game.id)}
        <GameCard {game} on:select={e => emit('select', e.detail)} />
      {/each}
    </div>
  {/if}
</div>
