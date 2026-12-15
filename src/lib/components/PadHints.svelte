<script lang="ts">
  // Shown while a controller is connected: what its buttons do here.
  export let inGame = false
  export let canPlay = true
  const hint = (key: string, label: string) => ({ key, label })
  $: hints = [
    hint('A', 'Select'),
    hint('B', 'Back'),
    hint('X', 'Favorite'),
    hint('Y', 'Search'),
    ...(canPlay ? [hint('Start', 'Play')] : []),
    ...(inGame ? [] : [hint('LB / RB', 'Section')]),
    hint('Select', 'Quit'),
  ]
</script>

<div data-ui="pad-hints" class="absolute z-20 bottom-3 right-4 flex items-center gap-3 bg-surface/90 border border-border rounded-lg px-3 py-1.5 text-[11px] text-dim pointer-events-none select-none">
  {#each hints as h}
    <span class="flex items-center gap-1.5">
      <kbd class="min-w-[1.25rem] text-center px-1 py-px rounded bg-border text-fg font-semibold font-sans">{h.key}</kbd>
      {h.label}
    </span>
  {/each}
</div>
