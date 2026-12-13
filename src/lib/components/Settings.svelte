<script lang="ts">
  import { onMount } from 'svelte'
  import { api } from '../tauri'
  import type { ApiKeys } from '../types'

  let keys: ApiKeys = { openai: '', rawg: '', youtube: '' }
  let saved = false

  onMount(async () => { keys = await api.getApiKeys() })

  async function save() {
    await api.saveApiKeys(keys)
    saved = true
    setTimeout(() => { saved = false }, 2000)
  }
</script>

<div class="h-full overflow-y-auto p-8">
  <div class="max-w-lg">
    <h1 class="text-xl font-bold mb-1">Settings</h1>
    <p class="text-sm text-dim mb-8">Keys are stored locally and only sent to their respective services.</p>

    <div class="flex flex-col gap-6">
      <div class="flex flex-col gap-1.5">
        <label for="key-openai" class="text-sm font-medium">OpenAI API Key</label>
        <input id="key-openai" type="password" bind:value={keys.openai} placeholder="sk-…"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">GPT-4o — identifies game name from exe filename</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="key-rawg" class="text-sm font-medium">RAWG API Key</label>
        <input id="key-rawg" type="password" bind:value={keys.rawg} placeholder="Your RAWG key"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">Free at rawg.io — cover art, screenshots, description, metacritic</p>
      </div>

      <div class="flex flex-col gap-1.5">
        <label for="key-youtube" class="text-sm font-medium">YouTube Data API Key <span class="text-muted font-normal">(optional)</span></label>
        <input id="key-youtube" type="password" bind:value={keys.youtube} placeholder="AIza…"
          class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors font-mono" />
        <p class="text-xs text-muted">Free at console.cloud.google.com — enables embedded trailers</p>
      </div>

      <button on:click={save}
        class="flex items-center gap-2 bg-accent hover:bg-accent-h text-white px-5 py-2.5 rounded-lg text-sm font-medium transition-colors w-fit">
        {#if saved}
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Saved
        {:else}
          Save Keys
        {/if}
      </button>
    </div>

    <div class="mt-10 p-4 rounded-xl bg-surface border border-border">
      <p class="text-xs font-semibold text-dim uppercase tracking-widest mb-3">Quick Setup</p>
      <ol class="flex flex-col gap-2 text-sm text-dim list-decimal list-inside">
        <li>Get a free RAWG key at rawg.io/apidocs</li>
        <li>Get an OpenAI key at platform.openai.com</li>
        <li>Optionally get YouTube Data API v3 key (Google Cloud)</li>
        <li>Paste keys above and click Save</li>
        <li>Drag any .exe or .lnk onto the launcher window</li>
      </ol>
    </div>
  </div>
</div>
