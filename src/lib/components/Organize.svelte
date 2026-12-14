<script lang="ts">
  // Folder and tags of one game. Changes are saved as they are made.
  import { createEventDispatcher } from 'svelte'
  import { api } from '../tauri'
  import type { Game } from '../types'
  export let game: Game
  /** Folders already in use, offered as suggestions. */
  export let folders: string[] = []
  /** Tags (and genres) already in use, offered as suggestions. */
  export let suggestions: string[] = []

  const emit = createEventDispatcher<{ update: Game }>()
  let folderDraft = ''
  let tagDraft = ''
  let shownId = ''
  $: if (game.id !== shownId) { shownId = game.id; folderDraft = game.folder ?? ''; tagDraft = '' }
  $: unused = suggestions.filter(s => !game.tags.some(t => t.toLowerCase() === s.toLowerCase()))

  async function save(folder: string, tags: string[]) {
    const result = await api.setOrganization(game.id, folder.trim() || null, tags)
    if (result.success && result.game) {
      folderDraft = result.game.folder ?? ''
      emit('update', result.game)
    }
  }

  function saveFolder() {
    if (folderDraft.trim() !== (game.folder ?? '')) save(folderDraft, game.tags)
  }

  function addTags() {
    const added = tagDraft.split(',').map(t => t.trim()).filter(Boolean)
    tagDraft = ''
    if (added.length) save(folderDraft, [...game.tags, ...added])
  }

  function removeTag(tag: string) {
    save(folderDraft, game.tags.filter(t => t !== tag))
  }

  function onTagKey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTags() }
    else if (e.key === 'Backspace' && !tagDraft && game.tags.length) removeTag(game.tags[game.tags.length - 1])
  }
</script>

<div data-ui="organize" class="flex flex-col gap-4 max-w-2xl">
  <div class="flex flex-col gap-1.5">
    <label for="game-folder" class="text-sm font-medium">Folder</label>
    <input id="game-folder" list="known-folders" bind:value={folderDraft}
      on:change={saveFolder} on:blur={saveFolder} on:keydown={e => e.key === 'Enter' && saveFolder()}
      placeholder="None — type a name to create one"
      class="bg-bg border border-border rounded-lg px-4 py-2.5 text-sm placeholder-muted outline-none focus:border-accent transition-colors" />
    <datalist id="known-folders">
      {#each folders as f}<option value={f}></option>{/each}
    </datalist>
  </div>

  <div class="flex flex-col gap-1.5">
    <label for="game-tags" class="text-sm font-medium">Tags</label>
    <div class="flex flex-wrap items-center gap-1.5 bg-bg border border-border rounded-lg px-2.5 py-2 focus-within:border-accent transition-colors">
      {#each game.tags as tag (tag)}
        <span data-ui="tag" class="flex items-center gap-1 text-xs pl-2.5 pr-1 py-1 rounded-full bg-accent/20 text-accent">
          {tag}
          <button on:click={() => removeTag(tag)} title="Remove tag" aria-label="Remove tag {tag}"
            class="w-4 h-4 rounded-full hover:bg-accent/20 flex items-center justify-center leading-none">×</button>
        </span>
      {/each}
      <input id="game-tags" list="known-tags" bind:value={tagDraft} on:keydown={onTagKey} on:change={addTags} on:blur={addTags}
        placeholder={game.tags.length ? 'Add a tag…' : 'e.g. co-op, finished, kids — Enter to add'}
        class="flex-1 min-w-[10rem] bg-transparent px-1.5 py-1 text-sm placeholder-muted outline-none" />
    </div>
    <datalist id="known-tags">
      {#each unused as s}<option value={s}></option>{/each}
    </datalist>
    <p class="text-xs text-muted">Your own labels, kept when metadata is refreshed. Filter by them in the sidebar; the search box finds them too.</p>
  </div>
</div>
