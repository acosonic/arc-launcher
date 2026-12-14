<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  export let value = ''
  const emit = createEventDispatcher<{ input: string }>()
</script>

<input data-search bind:value on:input={() => emit('input', value)} placeholder="Search…"
  class="w-full bg-bg border border-border rounded-md px-3 py-1.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors" />
