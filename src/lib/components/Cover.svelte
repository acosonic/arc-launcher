<script lang="ts">
  // A game's cover that fills its container; placeholder art when there is
  // no image or it fails to load.
  import type { Game } from '../types'
  import PlaceholderArt from './PlaceholderArt.svelte'
  import { coverGradient } from '../placeholder'
  export let game: Game
  export let big = false
  let failed = false
  $: game, (failed = false)
</script>

{#if game.cover_url && !failed}
  <div class="w-full h-full relative">
    <img src={game.cover_url} alt={game.name} class="w-full h-full object-cover block" on:error={() => failed = true} />
    {#if game.icon}
      <!-- An installed app: its icon stays on the picture, so it is recognised. -->
      <img data-ui="cover-badge" src={game.icon} alt="" draggable="false"
        class="absolute left-2 bottom-2 {big ? 'w-12 h-12' : 'w-10 h-10'} rounded-xl shadow-lg ring-1 ring-black/30" />
    {/if}
  </div>
{:else if game.icon}
  <!-- An installed app: its own icon on the placeholder's colours. -->
  <div data-ui="cover-icon" class="w-full h-full flex items-center justify-center select-none" style="background:{coverGradient(game.name)}">
    <img src={game.icon} alt={game.name} class="{big ? 'w-28 h-28' : 'w-20 h-20'} rounded-2xl shadow-xl" draggable="false" />
  </div>
{:else}
  <PlaceholderArt name={game.name} {big} />
{/if}
