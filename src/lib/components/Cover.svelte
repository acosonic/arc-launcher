<script lang="ts">
  // A game's cover that fills its container; placeholder art when there is
  // no image or it fails to load.
  import type { Game } from '../types'
  import PlaceholderArt from './PlaceholderArt.svelte'
  export let game: Game
  export let big = false
  let failed = false
  $: game, (failed = false)
</script>

{#if game.cover_url && !failed}
  <img src={game.cover_url} alt={game.name} class="w-full h-full object-cover block" on:error={() => failed = true} />
{:else}
  <PlaceholderArt name={game.name} {big} />
{/if}
