<script lang="ts">
  // Games installed on the device (Android): pick which to add to the library.
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { Game, InstalledApp } from '../types'

  const emit = createEventDispatcher<{ added: Game[]; updated: number }>()

  let syncing = false
  async function sync() {
    syncing = true
    error = null
    try { emit('updated', await api.refreshInstalledApps()) } catch (e) { error = String(e) }
    syncing = false
  }

  let apps: InstalledApp[] | null = null
  let error: string | null = null
  let loading = false
  let adding = false
  /** Developers do not always mark a game as one: the full list finds the rest. */
  let showAll = false
  let filter = ''
  let selected = new Set<string>()

  async function load() {
    loading = true
    error = null
    try {
      apps = await api.listInstalledApps()
      selected = new Set(apps.filter(a => a.game && !a.in_library).map(a => a.package))
    } catch (e) {
      error = String(e)
    }
    loading = false
  }

  function toggle(pkg: string) {
    if (selected.has(pkg)) selected.delete(pkg)
    else selected.add(pkg)
    selected = selected
  }

  async function add() {
    if (!apps) return
    const chosen = apps.filter(a => selected.has(a.package) && !a.in_library)
    if (!chosen.length) return
    adding = true
    try {
      const games = await api.addInstalledApps(chosen.map(a => ({ package: a.package, label: a.label })))
      emit('added', games)
      const done = new Set(chosen.map(a => a.package))
      apps = apps.map(a => (done.has(a.package) ? { ...a, in_library: true } : a))
      selected = new Set()
    } catch (e) {
      error = String(e)
    }
    adding = false
  }

  $: needle = filter.trim().toLowerCase()
  $: gameCount = (apps ?? []).filter(a => a.game).length
  $: visible = (apps ?? []).filter(a =>
    (showAll || a.game) && (!needle || a.label.toLowerCase().includes(needle) || a.package.toLowerCase().includes(needle)))
  $: selectedCount = (apps ?? []).filter(a => selected.has(a.package) && !a.in_library).length
</script>

<div data-ui="installed-apps" class="rounded-xl border border-border bg-surface p-4 flex flex-col gap-3">
  <div>
    <p class="text-sm font-medium">Installed games</p>
    <p class="text-xs text-muted mt-0.5">Games installed on this device can be added and started from here.</p>
  </div>

  {#if apps === null}
    <div>
      <button on:click={load} disabled={loading} data-nav-default
        class="bg-accent hover:bg-accent-h text-on-accent px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
        {loading ? 'Looking…' : 'Find installed games'}
      </button>
    </div>
  {:else}
    <p class="text-sm">
      <span class="font-medium">{gameCount}</span>
      <span class="text-dim">{gameCount === 1 ? 'app is' : 'apps are'} marked as a game, of {apps.length} installed</span>
    </p>
    <div class="flex flex-wrap items-center gap-3">
      <label class="flex items-center gap-2 text-xs text-dim cursor-pointer">
        <input type="checkbox" bind:checked={showAll} class="accent-accent" />
        Show all apps
      </label>
      {#if showAll || gameCount > 8}
        <input bind:value={filter} placeholder="Filter by name…"
          class="flex-1 min-w-[8rem] bg-bg border border-border rounded-md px-3 py-1.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors" />
      {/if}
    </div>

    {#if visible.length}
      <div class="max-h-[22rem] overflow-y-auto rounded-lg border border-border bg-bg divide-y divide-border">
        {#each visible as a (a.package)}
          <label class="flex items-center gap-3 px-3 py-2.5 transition-colors {a.in_library ? 'opacity-50' : 'cursor-pointer hover:bg-border/40'}">
            <input type="checkbox" checked={a.in_library || selected.has(a.package)} disabled={a.in_library}
              on:change={() => toggle(a.package)} class="accent-accent" />
            <div class="min-w-0 flex-1">
              <p class="text-sm truncate">{a.label}</p>
              <p class="text-xs text-muted truncate font-mono">{a.package}</p>
            </div>
            {#if a.in_library}
              <span class="text-xs text-muted shrink-0">In library</span>
            {:else if a.game}
              <span class="text-xs px-2 py-0.5 rounded-full shrink-0 bg-accent/20 text-accent">Game</span>
            {/if}
          </label>
        {/each}
      </div>
    {:else}
      <p class="text-sm text-dim">
        {#if needle}Nothing matches the filter.
        {:else}No installed app is marked as a game. Tick “Show all apps” to pick them yourself.{/if}
      </p>
    {/if}

    <div class="flex flex-wrap items-center gap-3">
      <button on:click={add} disabled={!selectedCount || adding}
        class="bg-accent hover:bg-accent-h text-on-accent px-5 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap">
        {adding ? 'Adding…' : `Add ${selectedCount} selected`}
      </button>
      <button on:click={load} disabled={loading} class="text-xs text-dim hover:text-bright transition-colors">Look again</button>
    </div>
    {#if apps.some(a => a.in_library)}
      <div class="flex flex-wrap items-center gap-3 pt-3 border-t border-border">
        <button data-ui="sync-apps" on:click={sync} disabled={syncing}
          class="bg-bg hover:bg-border border border-border px-4 py-2 rounded-lg text-sm text-dim hover:text-bright transition-colors disabled:opacity-50 whitespace-nowrap">
          {syncing ? 'Updating…' : 'Update pictures and details'}
        </button>
        <p class="text-xs text-muted flex-1 min-w-[10rem]">Fetches pictures, description and genre from Google Play again for the games already in the library.</p>
      </div>
    {/if}
  {/if}

  {#if error}
    <p class="text-xs text-red-400 break-words">{error}</p>
  {/if}
</div>
