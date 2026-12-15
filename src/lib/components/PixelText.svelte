<script lang="ts">
  // A line of text in the dot-matrix font, as a picture with hard pixels.
  import { GLYPH_H, drawText, textWidth } from '../chip/font'

  export let text: string
  /** Screen pixels per font pixel. */
  export let scale = 2
  export let color = '#ffffff'

  let canvas: HTMLCanvasElement
  $: width = Math.max(1, textWidth(text))
  $: if (canvas) paint(text, color)

  function paint(t: string, c: string) {
    canvas.width = Math.max(1, textWidth(t))
    canvas.height = GLYPH_H
    const ctx = canvas.getContext('2d')
    if (ctx) drawText(ctx, t, 0, 0, 1, c)
  }
</script>

<!-- A picture of text: what it says is given by the control it sits in. -->
<canvas bind:this={canvas} aria-hidden="true" class="pixel"
  style="width: {width * scale}px; height: {GLYPH_H * scale}px"></canvas>

<style>
  .pixel { image-rendering: pixelated; image-rendering: crisp-edges; display: block; flex-shrink: 0; }
</style>
