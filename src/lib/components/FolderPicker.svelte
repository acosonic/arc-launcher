<script lang="ts">
  // A folder picker inside the app, for systems whose own folder dialog
  // does not give a path the scanner can read (Android).
  import { createEventDispatcher, onMount } from 'svelte'
  import { api } from '../tauri'
  import { onBack } from '../nav'
  import type { FolderListing } from '../types'

  /** Where browsing starts and may not go above: the storage volumes. */
  export let roots: string[] = []

  const emit = createEventDispatcher<{ pick: string; cancel: void }>()

  let listing: FolderListing | null = null
  let error: string | null = null
  let loading = false

  const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p)
  $: tops = roots.map(clean)
  $: atTop = !listing || tops.includes(clean(listing.path))
  /** With one volume there is nothing to choose: start inside it. */
  $: single = tops.length === 1

  async function open(path: string) {
    loading = true
    error = null
    try { listing = await api.listFolders(path) } catch (e) { error = String(e) }
    loading = false
  }

  function up() {
    if (!listing) return false
    if (atTop) {
      if (single) return false
      listing = null
      error = null
      return true
    }
    if (listing.parent) open(listing.parent)
    return true
  }

  const label = (path: string, i: number) => (i === 0 ? 'Internal storage' : `Card or drive ${i}`) + ` · ${path}`

  onMount(() => {
    if (tops.length === 1) open(tops[0])
    // Back: up one folder, then out of the picker.
    return onBack(() => { if (!up()) emit('cancel'); return true })
  })
</script>

<div data-ui="folder-picker" data-nav-scope class="fixed inset-0 z-50 bg-bg/80 flex items-end sm:items-center justify-center">
  <div class="w-full sm:max-w-lg max-h-[85vh] flex flex-col bg-surface border border-border rounded-t-2xl sm:rounded-2xl shadow-2xl">
    <div class="px-4 pt-4 pb-3 border-b border-border">
      <p class="font-semibold text-sm">Choose a folder to scan</p>
      <p class="text-xs text-muted font-mono truncate mt-1">{listing ? listing.path : 'Storage'}</p>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto py-1">
      {#if !listing}
        {#each tops as root, i}
          <button on:click={() => open(root)} data-nav-default={i === 0 ? '' : undefined}
            class="w-full text-left px-4 py-3 text-sm hover:bg-border/40 transition-colors truncate">{label(root, i)}</button>
        {/each}
        {#if !tops.length}
          <p class="px-4 py-3 text-sm text-dim">No storage was found.</p>
        {/if}
      {:else}
        {#if !(atTop && single)}
          <button on:click={up} class="w-full text-left px-4 py-3 text-sm text-dim hover:bg-border/40 transition-colors">‹ Up</button>
        {/if}
        {#each listing.folders as f (f.path)}
          <button on:click={() => open(f.path)}
            class="w-full flex items-center gap-2.5 text-left px-4 py-3 text-sm hover:bg-border/40 transition-colors">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="shrink-0 text-dim"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
            <span class="truncate">{f.name}</span>
          </button>
        {/each}
        {#if !listing.folders.length && !loading}
          <p class="px-4 py-3 text-sm text-dim">No folders inside this one.</p>
        {/if}
      {/if}
      {#if error}
        <p class="px-4 py-3 text-sm text-red-400 break-words">{error}</p>
      {/if}
    </div>

    <div class="flex gap-2 p-3 border-t border-border">
      <button on:click={() => emit('cancel')}
        class="flex-1 bg-bg hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors">Cancel</button>
      <button on:click={() => listing && emit('pick', listing.path)} disabled={!listing} data-nav-default={listing ? '' : undefined}
        class="flex-1 bg-accent hover:bg-accent-h text-on-accent px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">Scan this folder</button>
    </div>
  </div>
</div>
