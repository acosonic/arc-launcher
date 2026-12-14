<script lang="ts">
  // Per-game launch options, behind an "Advanced" toggle.
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { Game } from '../types'
  export let game: Game

  let showAdvanced = false
  let argsDraft = ''
  let argsStatus: 'idle' | 'saving' | 'saved' = 'idle'
  const emit = createEventDispatcher<{ update: Game }>()

  async function saveArgs() {
    argsStatus = 'saving'
    const result = await api.setLaunchArgs(game.id, argsDraft)
    if (result.success && result.game) emit('update', result.game)
    argsStatus = 'saved'
    setTimeout(() => { if (argsStatus === 'saved') argsStatus = 'idle' }, 2000)
  }

  // Reload the draft whenever a different game is shown.
  let shownId = ''
  $: if (game.id !== shownId) { shownId = game.id; argsDraft = game.launch_args ?? ''; argsStatus = 'idle' }
  $: isRom = game.kind === 'rom'
</script>

<!-- Advanced: per-game launch options -->
<div class="border-t border-border pt-6">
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
