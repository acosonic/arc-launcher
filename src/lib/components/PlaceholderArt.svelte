<script lang="ts">
  import { coverGradient, initials } from '../placeholder'
  export let name: string
  /** Larger glyph + initials for the full game page cover. */
  export let big = false
</script>

<div class="w-full h-full relative flex items-center justify-center overflow-hidden select-none"
  style="background:{coverGradient(name)}">
  <!-- faint gamepad watermark -->
  <svg class="absolute opacity-[0.12] text-white"
    style="{big ? 'width:150px;height:150px;right:-26px;bottom:-26px' : 'width:96px;height:96px;right:-16px;bottom:-16px'}"
    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
    stroke-linecap="round" stroke-linejoin="round">
    <line x1="6" y1="11" x2="10" y2="11" /><line x1="8" y1="9" x2="8" y2="13" />
    <line x1="15" y1="12" x2="15.01" y2="12" /><line x1="18" y1="10" x2="18.01" y2="10" />
    <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.544-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
  </svg>
  <span class="relative font-bold tracking-wide text-white/90 {big ? 'text-6xl' : 'text-4xl'}">
    {initials(name)}
  </span>
</div>
