<script lang="ts">
  import { onMount } from 'svelte'
  import { platform } from '../platform'
  import { api } from '../tauri'
  import type { ApiKeys, Theme } from '../types'
  import { loadTheme } from '../theme'
  import { reportBug, suggestIdea } from '../report'
  import { openUrl } from '@tauri-apps/plugin-opener'

  const openLink = (url: string) => openUrl(url).catch(() => {})

  let keys: ApiKeys = { openai: '', rawg: '', thegamesdb: '', youtube: '' }
  let status: 'idle' | 'saving' | 'saved' = 'idle'
  let loaded = false
  let debounce: ReturnType<typeof setTimeout>
  let idleTimer: ReturnType<typeof setTimeout>

  let themes: Theme[] = []
  let activeTheme = ''
  let themesFolder = ''
  $: themeInfo = themes.find(t => t.id === activeTheme)

  async function refreshThemes() {
    const state = await loadTheme()
    themes = state.themes
    themesFolder = state.folder
    // A selected theme whose file was deleted shows as the built-in look.
    activeTheme = state.themes.some(t => t.id === state.active) ? state.active ?? '' : ''
  }

  async function chooseTheme() {
    await api.setTheme(activeTheme || null)
    await refreshThemes()
  }

  onMount(() => {
    api.getApiKeys().then(k => { keys = k; loaded = true })
    refreshThemes()
    // Pick up themes added or edited while the app was in the background.
    window.addEventListener('focus', refreshThemes)
    return () => window.removeEventListener('focus', refreshThemes)
  })

  async function persist() {
    status = 'saving'
    await api.saveApiKeys(keys)
    status = 'saved'
    clearTimeout(idleTimer)
    idleTimer = setTimeout(() => { if (status === 'saved') status = 'idle' }, 2500)
  }

  // Auto-save shortly after the last keystroke, so a key is never lost to a
  // restart because "Save" wasn't clicked. Skips the initial load.
  function onInput() {
    if (!loaded) return
    clearTimeout(debounce)
    debounce = setTimeout(persist, 700)
  }

  // Save immediately when a field loses focus (e.g. switching away from Settings).
  function flush() {
    if (!loaded) return
    clearTimeout(debounce)
    persist()
  }
</script>

<div data-ui="settings" class="h-full overflow-y-auto p-4 md:p-8">
  <div class="max-w-lg">
    <h1 class="text-xl font-bold mb-1">Settings</h1>
    <p class="text-sm text-dim mb-8">Keys are stored locally and only sent to their respective services. Changes save automatically.</p>

    <div class="flex flex-col gap-6">
      <div class="flex flex-col gap-1.5">
        <label for="key-openai" class="text-sm font-medium flex items-center gap-2">
          OpenAI API Key
          <button type="button" on:click={() => openLink('https://platform.openai.com/api-keys')}
            class="text-xs text-accent hover:text-bright font-normal transition-colors">Get key →</button>
        </label>
        <input id="key-openai" on:input={onInput} on:blur={flush} type="password" bind:value={keys.openai} placeholder="sk-…"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">GPT-4o — identifies game name from exe filename</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="key-rawg" class="text-sm font-medium flex items-center gap-2">
          RAWG API Key
          <button type="button" on:click={() => openLink('https://rawg.io/apidocs')}
            class="text-xs text-accent hover:text-bright font-normal transition-colors">Get key →</button>
        </label>
        <input id="key-rawg" on:input={onInput} on:blur={flush} type="password" bind:value={keys.rawg} placeholder="Your RAWG key"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">Free at rawg.io — cover art, screenshots, description, metacritic</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="key-tgdb" class="text-sm font-medium flex items-center gap-2">
          TheGamesDB API Key <span class="text-muted font-normal">(fallback)</span>
          <button type="button" on:click={() => openLink('https://forums.thegamesdb.net/viewforum.php?f=10')}
            class="text-xs text-accent hover:text-bright font-normal transition-colors">Get key →</button>
        </label>
        <input id="key-tgdb" on:input={onInput} on:blur={flush} type="password" bind:value={keys.thegamesdb} placeholder="Your TheGamesDB key"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">Free at thegamesdb.net — used when RAWG has no key or no match; strong for retro / emulated platforms</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="key-youtube" class="text-sm font-medium flex items-center gap-2">
          YouTube Data API Key <span class="text-muted font-normal">(optional)</span>
          <button type="button" on:click={() => openLink('https://console.cloud.google.com/apis/library/youtube.googleapis.com')}
            class="text-xs text-accent hover:text-bright font-normal transition-colors">Get key →</button>
        </label>
        <input id="key-youtube" on:input={onInput} on:blur={flush} type="password" bind:value={keys.youtube} placeholder="AIza…"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">Free at console.cloud.google.com — enables embedded trailers</p>
      </div>

      <div class="flex items-center gap-2 h-6 text-sm">
        {#if status === 'saving'}
          <span class="w-3.5 h-3.5 border-2 border-accent border-t-transparent rounded-full animate-spin inline-block"></span>
          <span class="text-dim">Saving…</span>
        {:else if status === 'saved'}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          <span class="text-green-400">Saved</span>
        {:else}
          <span class="text-muted">Changes are saved automatically.</span>
        {/if}
      </div>
    </div>

    <h2 class="text-base font-semibold mt-10 mb-1">Theme</h2>
    <p class="text-sm text-dim mb-4">{#if $platform.mobile}Pick one of the built-in themes. Adding your own is possible on a computer only for now.{:else}Themes are CSS files, or folders with CSS and templates, in the themes folder. Add your own or edit the examples; changes apply when you come back to this window.{/if}</p>
    <div class="flex flex-col gap-1.5">
      <div class="flex gap-2">
        <select id="theme" bind:value={activeTheme} on:change={chooseTheme}
          class="flex-1 min-w-0 appearance-none bg-bg text-fg border border-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-accent transition-colors cursor-pointer">
          <option value="">Default</option>
          {#each themes as t (t.id)}
            <option value={t.id}>{t.name}</option>
          {/each}
        </select>
        {#if !$platform.mobile}
        <button on:click={() => api.openThemesFolder()}
          class="bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors whitespace-nowrap">
          Open folder
        </button>
        {/if}
        <button on:click={refreshThemes}
          class="bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors">
          Reload
        </button>
      </div>
      {#if themeInfo?.description}
        <p class="text-xs text-muted">{themeInfo.description}</p>
      {/if}
      <p class="text-xs text-muted font-mono break-all select-text">{themesFolder}</p>
    </div>

    <div class="mt-10 p-4 rounded-xl bg-surface border border-border">
      <p class="text-xs font-semibold text-dim uppercase tracking-widest mb-3">Quick Setup</p>
      <ol class="flex flex-col gap-2 text-sm text-dim list-decimal list-inside">
        <li>Get a free metadata key: RAWG (rawg.io/apidocs) and/or TheGamesDB (thegamesdb.net)</li>
        <li>Get an OpenAI key at platform.openai.com</li>
        <li>Optionally get YouTube Data API v3 key (Google Cloud)</li>
        <li>Paste keys above — they save automatically</li>
        <li>Drag any .exe or .lnk onto the launcher window</li>
      </ol>
    </div>

    <h2 class="text-base font-semibold mt-10 mb-1">Help</h2>
    <p class="text-sm text-dim mb-4">Something does not work, or is missing? Tell us on GitHub. The form opens in your browser with the version and system filled in; nothing is sent before you send it. A free GitHub account is needed, and reports are public.</p>
    <div class="flex flex-wrap gap-2">
      <button data-ui="report-bug" on:click={reportBug} class="bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors">Report a bug</button>
      <button data-ui="suggest-idea" on:click={suggestIdea} class="bg-surface hover:bg-border border border-border px-4 py-2.5 rounded-lg text-sm text-dim hover:text-bright transition-colors">Suggest an idea</button>
    </div>

    <p class="mt-6 text-xs text-muted">App icon designed by Codex Astra 6.3.</p>
  </div>
</div>
