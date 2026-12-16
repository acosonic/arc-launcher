<script lang="ts">
  // How many times each game was started, most played first.
  import { createEventDispatcher } from 'svelte'
  import type { Game } from '../types'
  import { mostPlayed, times, when } from '../plays'
  import { coverGradient, initials } from '../placeholder'
  import Cover from './Cover.svelte'

  export let games: Game[]
  const emit = createEventDispatcher<{ select: Game }>()

  $: ranked = mostPlayed(games)
  $: total = ranked.reduce((sum, g) => sum + g.play_count, 0)
  $: top = ranked[0]?.play_count ?? 1
</script>

<div data-ui="plays" class="h-full overflow-y-auto p-4 md:p-8">
  <div class="max-w-3xl mx-auto">
    <h1 class="text-xl font-bold">Most played</h1>
    {#if ranked.length}
      <p class="text-sm text-dim mt-1 mb-6">Play was used {times(total)}, on {ranked.length} of {games.length} {games.length === 1 ? 'game' : 'games'}.</p>
      <ol class="flex flex-col gap-2">
        {#each ranked as game, i (game.id)}
          <li>
            <button data-ui="plays-row" data-game-id={game.id} on:click={() => emit('select', game)}
              class="w-full flex items-center gap-3 p-2 pr-4 rounded-lg bg-surface border border-border hover:border-accent/40 text-left transition-colors">
              <span class="w-6 shrink-0 text-right text-sm text-muted tabular-nums">{i + 1}</span>
              <span class="w-9 h-12 shrink-0 rounded overflow-hidden">
                {#if game.icon}<img src={game.icon} alt="" class="w-full h-full object-contain" />{:else if game.cover_url}<Cover {game} />
                {:else}<span class="w-full h-full flex items-center justify-center text-xs font-bold text-white/90" style="background: {coverGradient(game.name)}">{initials(game.name)}</span>{/if}
              </span>
              <span class="flex-1 min-w-0">
                <span class="block truncate text-sm font-medium">{game.name}</span>
                <span class="block h-1 my-1.5 rounded-full bg-border overflow-hidden">
                  <span class="block h-full rounded-full bg-accent" style="width: {(game.play_count / top) * 100}%"></span>
                </span>
                <span class="block truncate text-xs text-muted">{game.last_played ? `Last ${when(game.last_played)}` : ''}</span>
              </span>
              <span class="shrink-0 text-lg font-bold tabular-nums">{game.play_count}</span>
            </button>
          </li>
        {/each}
      </ol>
    {:else}
      <p class="text-sm text-dim mt-2">Nothing counted yet. Every time you start a game with Play, it is added here.</p>
    {/if}
  </div>
</div>
