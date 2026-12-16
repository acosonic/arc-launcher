<script lang="ts">
  // Pictures of a game, one at a time over the whole window: step through
  // them with the arrows on screen, the arrow keys, a swipe or a controller.
  import { createEventDispatcher, onMount } from 'svelte'

  export let images: string[]
  export let index = 0

  const emit = createEventDispatcher<{ close: void }>()
  $: many = images.length > 1
  $: index = Math.min(Math.max(0, index), images.length - 1)

  function step(by: number) {
    if (many) index = (index + by + images.length) % images.length
  }

  // The arrow keys belong to the pictures while they are open. Caught
  // before the app's own navigation, which would move the focus instead.
  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'Home') index = 0
      else if (e.key === 'End') index = images.length - 1
      else return
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  // A swipe: a mostly sideways drag of a finger, at least 40 px long.
  let startX = 0, startY = 0, tracking = false
  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse') return
    startX = e.clientX; startY = e.clientY; tracking = true
  }
  function up(e: PointerEvent) {
    if (!tracking) return
    tracking = false
    const dx = e.clientX - startX, dy = e.clientY - startY
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; step(dx < 0 ? 1 : -1) }
  }
  /** A swipe ends in a click on whatever is under the finger; that click is not a request to close. */
  let swiped = false
  function backdrop() {
    if (swiped) { swiped = false; return }
    emit('close')
  }

  // The strip of small pictures keeps the current one in view.
  let thumbs: HTMLElement
  $: if (thumbs) thumbs.children[index]?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
</script>

<!-- svelte-ignore a11y-no-static-element-interactions a11y-click-events-have-key-events -->
<div data-ui="lightbox" data-nav-scope class="fixed inset-0 z-50 bg-bg/95 flex flex-col select-none"
  on:click={backdrop} on:pointerdown={down} on:pointerup={up} on:pointercancel={() => tracking = false}>

  <div class="flex items-center justify-between px-4 pt-3 text-sm text-dim">
    <span data-ui="gallery-count">{many ? `${index + 1} / ${images.length}` : ''}</span>
    <button data-ui="gallery-close" aria-label="Close" on:click|stopPropagation={() => emit('close')}
      class="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-border hover:text-bright transition-colors">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
    </button>
  </div>

  <div class="flex-1 min-h-0 flex items-center justify-center gap-2 px-2 sm:px-4">
    {#if many}
      <button data-ui="gallery-prev" aria-label="Previous picture" on:click|stopPropagation={() => step(-1)}
        class="shrink-0 w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-full bg-surface border border-border text-dim hover:text-bright hover:border-accent/60 transition-colors">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
    {/if}
    {#key images[index]}
      <!-- svelte-ignore a11y-no-noninteractive-element-interactions -->
      <img data-ui="gallery-image" src={images[index]} alt="Picture {index + 1} of {images.length}" draggable="false"
        on:click|stopPropagation={() => many && step(1)}
        class="min-w-0 max-w-full max-h-full object-contain rounded-xl border border-border {many ? 'cursor-pointer' : ''}" />
    {/key}
    {#if many}
      <button data-ui="gallery-next" data-nav-default aria-label="Next picture" on:click|stopPropagation={() => step(1)}
        class="shrink-0 w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-full bg-surface border border-border text-dim hover:text-bright hover:border-accent/60 transition-colors">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>
      </button>
    {/if}
  </div>

  {#if many}
    <div bind:this={thumbs} data-ui="gallery-thumbs" class="flex gap-2 overflow-x-auto px-4 py-3 justify-start sm:justify-center">
      {#each images as url, i}
        <button aria-label="Picture {i + 1}" tabindex="-1" on:click|stopPropagation={() => index = i}
          class="shrink-0 rounded-md overflow-hidden border-2 transition-colors {i === index ? 'border-accent' : 'border-transparent opacity-60 hover:opacity-100'}">
          <img src={url} alt="" class="h-12 w-20 object-cover block" draggable="false" loading="lazy" />
        </button>
      {/each}
    </div>
  {:else}
    <div class="h-4"></div>
  {/if}
</div>
