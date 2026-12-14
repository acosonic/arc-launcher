<script lang="ts">
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { ScanCandidate, ScanResult } from '../types'

  /** True while the library is still adding games from an earlier pick. */
  export let busy = false

  const SHOWN = 400
  const emit = createEventDispatcher<{ add: string[] }>()

  let folder = ''
  let scanning = false
  let scannedWhat = ''
  let result: ScanResult | null = null
  let error: string | null = null
  let selected = new Set<string>()
  let filter = ''

  async function browse() {
    const picked = await api.pickFolder()
    if (picked) {
      folder = picked
      await scan(picked)
    }
  }

  async function scan(path: string | null) {
    scanning = true
    error = null
    result = null
    filter = ''
    scannedWhat = path ?? 'the whole system'
    try {
      const res = await api.scanForGames(path)
      result = res
      // A chosen folder is trusted; on a system-wide scan only ROMs,
      // emulators and programs from game-library folders are pre-selected.
      selected = new Set(res.candidates.filter(c => path !== null || c.likely).map(c => c.path))
    } catch (e) {
      error = String(e)
    }
    scanning = false
  }

  function toggle(path: string) {
    if (selected.has(path)) selected.delete(path)
    else selected.add(path)
    selected = selected
  }

  function setAll(on: boolean) {
    for (const c of visible) {
      if (on) selected.add(c.path)
      else selected.delete(c.path)
    }
    selected = selected
  }

  function addSelected() {
    if (!result) return
    const paths = result.candidates.filter(c => selected.has(c.path)).map(c => c.path)
    if (!paths.length) return
    emit('add', paths)
    result = { ...result, candidates: result.candidates.filter(c => !selected.has(c.path)) }
    selected = new Set()
  }

  function label(c: ScanCandidate) {
    if (c.kind === 'rom') return c.platform ?? 'ROM'
    if (c.kind === 'emulator') return `Emulator · ${c.platform}`
    return 'PC'
  }

  function size(bytes: number) {
    if (!bytes) return ''
    if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(1) + ' GB'
    if (bytes >= 1024 ** 2) return Math.round(bytes / 1024 ** 2) + ' MB'
    return Math.max(1, Math.round(bytes / 1024)) + ' KB'
  }

  $: needle = filter.trim().toLowerCase()
  $: visible = (result?.candidates ?? []).filter(c =>
    !needle || c.path.toLowerCase().includes(needle) || (c.platform ?? '').toLowerCase().includes(needle))
  $: selectedCount = selected.size
</script>

<div data-ui="scan" class="h-full flex flex-col p-8 gap-5">
  <div>
    <h1 class="text-xl font-bold mb-1">Scan for games</h1>
    <p class="text-sm text-dim">Finds executables, ROMs / disc images and emulators. Nothing is added until you confirm.</p>
  </div>

  <div class="flex gap-2 max-w-3xl">
    <input bind:value={folder} placeholder="Folder to scan, e.g. /home/me/Games or D:\Games"
      on:keydown={e => e.key === 'Enter' && folder.trim() && !scanning && scan(folder.trim())}
      class="flex-1 bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
    <button on:click={browse} disabled={scanning}
      class="bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors disabled:opacity-50">
      Browse…
    </button>
    <button on:click={() => scan(folder.trim())} disabled={scanning || !folder.trim()}
      class="bg-accent hover:bg-accent-h text-on-accent px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
      Scan folder
    </button>
  </div>

  <div class="flex items-center gap-3">
    <button on:click={() => scan(null)} disabled={scanning}
      class="bg-surface hover:bg-border border border-border px-4 py-2 rounded-lg text-sm text-dim hover:text-bright transition-colors disabled:opacity-50">
      Scan whole system
    </button>
    <p class="text-xs text-muted">Home folder, mounted drives and known game libraries. Can take a few minutes.</p>
  </div>

  {#if scanning}
    <div class="flex items-center gap-3 text-sm text-dim">
      <span class="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block"></span>
      Scanning {scannedWhat}…
      <button on:click={() => api.cancelScan()} class="text-accent hover:text-accent-h transition-colors">Stop</button>
    </div>
  {/if}

  {#if error}
    <p class="text-sm text-red-400">{error}</p>
  {/if}

  {#if result}
    <div class="flex items-center gap-3 flex-wrap">
      <p class="text-sm">
        <span class="font-medium">{result.candidates.length}</span>
        <span class="text-dim">found in {result.dirs_scanned.toLocaleString()} folders</span>
        {#if result.cancelled}<span class="text-yellow-400"> · stopped early</span>{/if}
        {#if result.truncated}<span class="text-yellow-400"> · list cut at {result.candidates.length}, scan a narrower folder</span>{/if}
      </p>
      {#if result.candidates.length}
        <input bind:value={filter} placeholder="Filter by name, path or platform…"
          class="ml-auto w-64 bg-bg border border-border rounded-md px-3 py-1.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors" />
        <button on:click={() => setAll(true)} class="text-xs text-dim hover:text-bright transition-colors">Select all</button>
        <button on:click={() => setAll(false)} class="text-xs text-dim hover:text-bright transition-colors">None</button>
      {/if}
    </div>

    {#if result.candidates.length}
      <div class="flex-1 min-h-0 overflow-y-auto rounded-xl border border-border bg-surface divide-y divide-border">
        {#each visible.slice(0, SHOWN) as c (c.path)}
          <label class="flex items-center gap-3 px-4 py-2 cursor-pointer hover:bg-border/40 transition-colors">
            <input type="checkbox" checked={selected.has(c.path)} on:change={() => toggle(c.path)} class="accent-accent" />
            <div class="min-w-0 flex-1">
              <p class="text-sm truncate">{c.name}</p>
              <p class="text-xs text-muted truncate font-mono">{c.path}</p>
            </div>
            <span class="text-xs text-muted shrink-0">{size(c.size)}</span>
            <span class="text-xs px-2 py-0.5 rounded-full shrink-0
              {c.kind === 'native' ? 'bg-border text-dim' : 'bg-accent/20 text-accent'}">{label(c)}</span>
          </label>
        {/each}
        {#if visible.length > SHOWN}
          <p class="px-4 py-3 text-xs text-muted">
            Showing the first {SHOWN} of {visible.length}. Use the filter to narrow the list — selection still covers everything.
          </p>
        {/if}
        {#if !visible.length}
          <p class="px-4 py-3 text-sm text-dim">Nothing matches the filter.</p>
        {/if}
      </div>

      <div class="flex items-center gap-3">
        <button on:click={addSelected} disabled={!selectedCount || busy}
          class="bg-accent hover:bg-accent-h text-on-accent px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
          Add {selectedCount} selected
        </button>
        {#if busy}
          <p class="text-xs text-muted">Still adding the previous batch…</p>
        {:else}
          <p class="text-xs text-muted">Each game is looked up online, so large batches take a while.</p>
        {/if}
      </div>
    {:else}
      <p class="text-sm text-dim">No new games found here. Files already in the library are not listed.</p>
    {/if}
  {/if}
</div>
