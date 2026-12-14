<script lang="ts">
  // Embedded trailer, or a link to a YouTube search when no video is known.
  import type { Game } from '../types'
  export let game: Game
  $: ytSrc = game.youtube_video_id
    ? `https://www.youtube.com/embed/${game.youtube_video_id}?rel=0&modestbranding=1`
    : null
  $: ytSearch = `https://www.youtube.com/results?search_query=${encodeURIComponent((game.youtube_search_query ?? game.name) + ' trailer')}`
</script>

{#if ytSrc}
  <div class="rounded-xl overflow-hidden border border-border aspect-video max-w-2xl">
    <iframe src={ytSrc} class="w-full h-full" allow="autoplay; encrypted-media" allowfullscreen title="Trailer"></iframe>
  </div>
{:else}
  <a href={ytSearch} target="_blank" rel="noreferrer"
    class="inline-flex items-center gap-2 text-sm text-accent hover:text-accent-h transition-colors">
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.95C5.12 20 12 20 12 20s6.88 0 8.59-.47a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/>
      <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" style="fill: var(--bg)"/>
    </svg>
    Watch on YouTube
  </a>
{/if}
