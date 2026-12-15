<script lang="ts">
  // The About screen, in the manner of the intro screens that opened home
  // computer games in the 1980s and 90s. Everything is drawn on a small
  // canvas, about 200 lines tall as those screens were, and enlarged by a
  // whole number without smoothing, so every pixel is a visible square.
  import { onMount } from 'svelte'
  import { getVersion } from '@tauri-apps/api/app'
  import { openUrl } from '@tauri-apps/plugin-opener'
  import logo from '../../assets/arc-logo.svg'
  import { CELL, GLYPH_H, drawChar, drawText, textWidth } from '../chip/font'
  import { musicOn, musicVolume, setMusic, setVolume } from '../chip/music'
  import PixelText from './PixelText.svelte'

  let version = ''
  let canvas: HTMLCanvasElement
  let host: HTMLElement
  /** Screen pixels per picture pixel; the controls below use it too. */
  let zoom = 3

  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  $: scroll = [
    `ARC LAUNCHER ${version ? 'V' + version : ''}`,
    'ALL YOUR GAMES IN ONE SMALL LAUNCHER',
    'PC GAMES, ROMS, EMULATORS AND ANDROID GAMES',
    'ABOUT TEN MEGABYTES, NO ACCOUNT, NO SERVER',
    'CODE BY ACOSONIC WITH CLAUDE',
    'ROCKET LOGO BY CODEX ASTRA 6.3',
    'MUSIC: "LIFTOFF", THREE VOICES AND NOISE, MADE AS IT PLAYS, NO SAMPLES',
    'BUILT WITH TAURI, RUST AND SVELTE',
    'GREETINGS TO EVERYONE WHO EVER TYPED LOAD "*",8,1 AND WAITED',
    'PRESS PLAY ON TAPE',
  ].join('    ***    ') + '        '

  // The sixteen colours of an 8-bit home computer.
  const C = {
    black: '#000000', white: '#ffffff', red: '#9f4e44', cyan: '#6abfc6', purple: '#a057a3', green: '#5cab5e',
    blue: '#50459b', yellow: '#c9d487', orange: '#a1683c', brown: '#6d5412', pink: '#cb7e75', dark: '#626262',
    grey: '#898989', lime: '#9ae29b', sky: '#887ecb', light: '#adadad',
  }
  // A colour bar: dark at its edges, bright in the middle, in hard steps.
  const BARS = [
    [C.blue, C.sky, C.cyan, C.white, C.cyan, C.sky, C.blue],
    [C.brown, C.orange, C.yellow, C.white, C.yellow, C.orange, C.brown],
    [C.red, C.pink, C.light, C.white, C.light, C.pink, C.red],
    [C.dark, C.green, C.lime, C.white, C.lime, C.green, C.dark],
    [C.blue, C.purple, C.pink, C.white, C.pink, C.purple, C.blue],
  ]
  const CYCLE = [C.white, C.yellow, C.lime, C.cyan, C.sky, C.purple, C.pink, C.orange]
  // The title is lit from above: white at the top, orange at the bottom.
  const TITLE = [C.white, C.white, C.yellow, C.sky, C.sky, C.purple, C.orange]

  onMount(() => {
    getVersion().then(v => version = v).catch(() => {})
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const rocket = new Image()
    rocket.src = logo
    let w = 0, h = 0
    const stars = Array.from({ length: 70 }, (_, i) => ({ x: Math.random(), y: Math.random(), layer: i % 3 }))

    function size() {
      // As many whole screen pixels per picture pixel as keep it near 200 lines.
      // On a narrow screen fewer, so the title still fits at double size.
      zoom = Math.max(2, Math.min(Math.round(host.clientHeight / 210), Math.floor(host.clientWidth / 150)))
      w = Math.ceil(host.clientWidth / zoom)
      h = Math.ceil(host.clientHeight / zoom)
      canvas.width = w
      canvas.height = h
      canvas.style.width = w * zoom + 'px'
      canvas.style.height = h * zoom + 'px'
      ctx!.imageSmoothingEnabled = false
    }

    function draw(ms: number) {
      const t = ms / 1000
      ctx!.fillStyle = C.black
      ctx!.fillRect(0, 0, w, h)

      // Stars, one pixel each, in three layers of speed and brightness.
      for (const s of stars) {
        const x = Math.floor(((s.x - t * [0.01, 0.025, 0.05][s.layer]) % 1 + 1) % 1 * w)
        ctx!.fillStyle = [C.dark, C.grey, C.white][s.layer]
        ctx!.fillRect(x, Math.floor(s.y * h), 1, 1)
      }

      // Colour bars swinging behind the logo, each a little behind the last.
      const mid = Math.round(h * 0.2)
      const swing = Math.min(h * 0.14, 30)
      for (let i = 0; i < BARS.length; i++) {
        const top = Math.round(mid + Math.sin(t * 1.7 + i * 0.55) * swing)
        for (let row = 0; row < BARS[i].length; row++) {
          ctx!.fillStyle = BARS[i][row]
          ctx!.fillRect(0, top + row, w, 1)
        }
      }

      // The rocket, drawn small and enlarged with the rest: blocky.
      const size = Math.min(48, Math.round(h * 0.22))
      const bob = Math.round(Math.sin(t * 1.6) * 2)
      const ly = Math.round(h * 0.06) + bob
      if (rocket.complete && rocket.naturalWidth) ctx!.drawImage(rocket, Math.round((w - size) / 2), ly, size, size)

      // Title, as large as fits, with a shadow.
      const name = 'ARC LAUNCHER'
      const ts = textWidth(name, 3) <= w - 8 ? 3 : textWidth(name, 2) <= w - 6 ? 2 : 1
      const tx = Math.round((w - textWidth(name, ts)) / 2)
      const ty = Math.round(h * 0.06) + size + 6
      // A black band behind the words, so the colour bars pass behind them
      // and the letters stay readable.
      ctx!.fillStyle = C.black
      ctx!.fillRect(0, ty - 4, w, GLYPH_H * ts + GLYPH_H + 6 + 8)
      drawText(ctx!, name, tx + ts, ty + ts, ts, C.blue)
      drawText(ctx!, name, tx, ty, ts, row => TITLE[row])

      const line = version ? `VERSION ${version}` : ''
      drawText(ctx!, line, Math.round((w - textWidth(line)) / 2), ty + GLYPH_H * ts + 6, 1, C.light)

      // The scrolling text: each letter rides a sine wave, and the colours
      // run along the line.
      const ss = w >= 300 ? 2 : 1
      const cell = CELL * ss
      const base = h - GLYPH_H * ss - 10 - (ss === 2 ? 4 : 2)
      const offset = Math.floor(t * 34 * ss) % (scroll.length * cell)
      const first = Math.floor(offset / cell)
      for (let i = 0; i <= Math.ceil(w / cell) + 1; i++) {
        const at = first + i
        const ch = scroll[at % scroll.length]
        if (ch === ' ') continue
        const x = i * cell - (offset % cell)
        const y = base + Math.round(Math.sin(t * 3.2 + x * 0.05) * 5 * ss / 2)
        drawChar(ctx!, ch, x + 1, y + 1, ss, C.blue)
        drawChar(ctx!, ch, x, y, ss, CYCLE[(Math.floor(t * 6) + at) % CYCLE.length])
      }
    }

    size()
    const watch = new ResizeObserver(() => { size(); if (still) draw(0) })
    watch.observe(host)
    rocket.onload = () => { if (still) draw(0) }
    let frame = 0
    const loop = (ms: number) => { draw(ms); frame = requestAnimationFrame(loop) }
    if (still) draw(0); else frame = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  })

  const open = (url: string) => openUrl(url).catch(() => {})
  // The volume, in ten blocks.
  $: level = Math.round($musicVolume * 10)
  // Text in the controls: half the size of the picture's pixels, at least 2.
  $: ui = Math.max(2, Math.round(zoom * 0.67))
</script>

<div data-ui="about" bind:this={host} class="h-full relative overflow-hidden bg-black select-none">
  <canvas bind:this={canvas} data-ui="about-screen" class="absolute left-0 top-0" aria-hidden="true"></canvas>

  <!-- The controls sit in the gap between the title and the scrolling text. -->
  <div class="absolute inset-x-0 z-10 flex flex-col items-center gap-3 px-3" style="top: 56%">
    <div data-ui="about-panel" class="flex flex-wrap items-center justify-center gap-x-4 gap-y-3 px-4 py-3">
      <button data-ui="music-toggle" data-nav-default data-active={$musicOn} on:click={() => setMusic(!$musicOn)}
        aria-label={$musicOn ? 'Stop the music' : 'Play the music'} class="pixel-button" class:on={$musicOn}>
        <PixelText text={$musicOn ? '■ STOP MUSIC' : '▶ PLAY MUSIC'} scale={ui} color={$musicOn ? C.lime : C.white} />
      </button>
      <div class="flex items-center gap-2" role="group" aria-label="Volume">
        <PixelText text="VOL" scale={ui} color={C.light} />
        <div class="flex">
          {#each Array(10) as _, i}
            <button aria-label="Volume {i + 1} of 10" tabindex="-1" on:click={() => setVolume((i + 1) / 10)} class="pixel-step">
              <PixelText text={i < level ? '■' : '□'} scale={ui} color={i < level ? C.lime : C.dark} />
            </button>
          {/each}
        </div>
      </div>
    </div>
    <div class="flex flex-wrap justify-center gap-3">
      <button on:click={() => open('https://acosonic.github.io/arc-launcher/')} class="pixel-button" aria-label="Website"><PixelText text="WEBSITE" scale={ui} color={C.cyan} /></button>
      <button on:click={() => open('https://github.com/acosonic/arc-launcher')} class="pixel-button" aria-label="Source"><PixelText text="SOURCE" scale={ui} color={C.cyan} /></button>
      <button on:click={() => open('https://github.com/acosonic/arc-launcher/releases')} class="pixel-button" aria-label="Releases"><PixelText text="RELEASES" scale={ui} color={C.cyan} /></button>
    </div>
  </div>
</div>

<style>
  [data-ui="about-screen"] { image-rendering: pixelated; image-rendering: crisp-edges; }
  [data-ui="about-panel"] { background: #000; border: 3px solid #50459b; }
  /* Square corners and a hard shadow: nothing here is rounded or blurred. */
  .pixel-button {
    padding: 8px 10px;
    background: #000;
    border: 3px solid #887ecb;
    box-shadow: 4px 4px 0 #50459b;
  }
  .pixel-button:hover, .pixel-button:focus-visible { border-color: #ffffff; }
  .pixel-button:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 #50459b; }
  .pixel-button.on { border-color: #9ae29b; }
  .pixel-step { padding: 4px 1px; background: none; border: 0; }
</style>
