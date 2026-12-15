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
  <img src={game.cover_url} alt={game.name} class="w-full h-full object-cover block" on:error={() => failed = true} />
{:else if game.icon}
  <!-- An installed app: its own icon on the placeholder's colours. -->
  <div data-ui="cover-icon" class="w-full h-full flex items-center justify-center select-none" style="background:{coverGradient(game.name)}">
    <img src={game.icon} alt={game.name} class="{big ? 'w-28 h-28' : 'w-20 h-20'} rounded-2xl shadow-xl" draggable="false" />
  </div>
{:else}
  <PlaceholderArt name={game.name} {big} />
{/if}
