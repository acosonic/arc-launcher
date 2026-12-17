<script lang="ts">
  // The About screen, in the manner of the intro screens that opened home
  // computer games in the 1980s and 90s: stars, colour bars, a text that
  // rides a wave along the bottom, and the tune.
  import { onMount, tick } from 'svelte'
  import { getVersion } from '@tauri-apps/api/app'
  import { openUrl } from '@tauri-apps/plugin-opener'
  import logo from '../../assets/arc-logo.svg'
  import { musicOn, musicVolume, setMusic, setVolume } from '../chip/music'
  import { KONAMI, Sequence, Taps, WORD } from '../flight/codes'
  import { letter } from '../flight/art'
  import type { PadCommand } from '../nav/gamepad'
  import { focusDefault, inputMode, interceptPad } from '../nav'
  import { platform } from '../platform'
  import { reportBug } from '../report'
  import Flight from './Flight.svelte'

  let version = ''
  let canvas: HTMLCanvasElement
  let host: HTMLElement
  let scroller: HTMLElement
  let pad: HTMLElement

  // There is a game in here. The word "launch", five quick taps on the
  // rocket, or the old code on the arrows or a controller let it take off.
  let flight = false
  const word = new Sequence(WORD), keyCode = new Sequence(KONAMI), padCode = new Sequence(KONAMI), taps = new Taps()

  function takeOff() { flight = true }
  async function landed() {
    flight = false
    await tick()
    if ($inputMode === 'keys') focusDefault()
  }

  function typed(e: KeyboardEvent) {
    if (flight || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return
    if ((e.target as HTMLElement).matches?.('input:not([type="range"]), textarea, select')) return
    const key = e.key.toLowerCase().replace('arrow', '')
    const spelled = word.next(key), entered = keyCode.next(key)
    if (spelled || entered) takeOff()
  }

  /** Follows the code on a controller. Its last two buttons must not also go back or press something. */
  function followPad(c: PadCommand): boolean {
    if (flight) return false
    const input = c.type === 'move' ? c.dir : c.type === 'back' ? 'b' : c.type === 'activate' ? 'a' : c.type === 'scroll' ? null : 'other'
    if (!input) return false
    const ours = (input === 'b' && padCode.begun(8)) || (input === 'a' && padCode.begun(9))
    if (padCode.next(input)) takeOff()
    return ours
  }
  onMount(() => interceptPad(followPad))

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
    $platform.mobile ? 'TAP THE ROCKET FIVE TIMES IF YOU DARE' : 'TYPE LAUNCH IF YOU DARE',
  ].join('      ***      ') + '            '

  // The sixteen colours of an 8-bit home computer, the bright half.
  const BARS = ['#6c5eb5', '#a1683c', '#9ae29b', '#6d9df1', '#c9d487', '#cb7e75', '#70a4b2', '#b8c76f']

  onMount(() => {
    getVersion().then(v => version = v).catch(() => {})
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let w = 0, h = 0
    const stars = Array.from({ length: 140 }, (_, i) => ({
      x: Math.random(), y: Math.random(), layer: i % 3,
    }))

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = host.clientWidth
      h = host.clientHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function draw(ms: number) {
      const t = ms / 1000
      ctx!.clearRect(0, 0, w, h)

      // Stars in three layers, the near ones faster and brighter.
      for (const s of stars) {
        const speed = [0.012, 0.03, 0.06][s.layer]
        const x = ((s.x - t * speed) % 1 + 1) % 1 * w
        const size = s.layer + 1
        ctx!.fillStyle = ['#5a5a7a', '#9a9ac0', '#ffffff'][s.layer]
        ctx!.fillRect(Math.round(x), Math.round(s.y * h), size, size)
      }

      // Colour bars swinging behind the logo, each a little behind the last.
      const mid = h * 0.3
      const swing = Math.min(h * 0.2, 120)
      const bar = Math.max(8, Math.min(18, h / 40))
      for (let i = 0; i < BARS.length; i++) {
        const y = mid + Math.sin(t * 1.7 + i * 0.42) * swing
        const g = ctx!.createLinearGradient(0, y - bar, 0, y + bar)
        g.addColorStop(0, 'rgba(0,0,0,0)')
        g.addColorStop(0.5, BARS[i])
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx!.globalAlpha = 0.55
        ctx!.fillStyle = g
        ctx!.fillRect(0, y - bar, w, bar * 2)
      }
      ctx!.globalAlpha = 1

      // The scrolling text: every letter rides a sine wave and changes colour.
      const px = Math.max(18, Math.min(34, w / 26))
      const step = px * 0.72
      ctx!.font = `bold ${px}px ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace`
      ctx!.textBaseline = 'middle'
      const base = h - px * 2.2
      const total = scroll.length * step
      const offset = (t * px * 4.2) % total
      const first = Math.floor(offset / step)
      for (let i = 0; i <= Math.ceil(w / step) + 1; i++) {
        const ch = scroll[(first + i) % scroll.length]
        if (ch === ' ') continue
        const x = i * step - (offset % step)
        const y = base + Math.sin(t * 3.2 + x * 0.018) * px * 0.55
        ctx!.fillStyle = '#000'
        ctx!.fillText(ch, x + 2, y + 2)
        ctx!.fillStyle = `hsl(${(t * 60 + x * 0.35) % 360} 90% 68%)`
        ctx!.fillText(ch, x, y)
      }
    }

    size()
    const watch = new ResizeObserver(() => { size(); if (still) draw(0) })
    watch.observe(host)
    let frame = 0
    const loop = (ms: number) => { draw(ms); frame = requestAnimationFrame(loop) }
    if (still) draw(0); else frame = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  })

  const open = (url: string) => openUrl(url).catch(() => {})
</script>

<svelte:window on:keydown={typed} />

<div data-ui="about" bind:this={host} class="h-full relative overflow-hidden bg-black select-none">
  <canvas bind:this={canvas} class="absolute inset-0 w-full h-full" aria-hidden="true"></canvas>
  <div data-ui="about-scanlines" class="absolute inset-0 pointer-events-none"></div>

  <div bind:this={scroller} class="relative z-10 h-full w-full overflow-y-auto overflow-x-hidden flex flex-col items-center px-4 pt-[6vh] pb-28 text-center">
    <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-noninteractive-element-interactions -->
    <img data-ui="about-logo" bind:this={pad} src={flight ? letter : logo} alt="" on:click={e => { if (!flight && taps.tap(e.timeStamp)) takeOff() }} class="w-28 h-28 sm:w-36 sm:h-36 shrink-0" draggable="false" />
    <h1 data-ui="about-title" class="mt-3 max-w-full font-black whitespace-nowrap" aria-label="ARC LAUNCHER">{#each 'ARC LAUNCHER' as ch}{#if ch === ' '}{' '}{:else}<span data-hit aria-hidden="true">{ch}</span>{/if}{/each}</h1>
    <p data-hit class="mt-2 font-mono text-xs sm:text-sm text-white/70 tracking-widest">
      {version ? `VERSION ${version}` : ' '} · FREE FOR EVERYONE
    </p>

    <div data-ui="about-panel" data-hit class="mt-7 w-full max-w-md border-2 border-white/25 bg-black/60 px-4 py-4 font-mono text-sm">
      <div class="flex items-center justify-between gap-3">
        <span data-hit class="text-white/80 tracking-widest">MUSIC</span>
        <button data-ui="music-toggle" data-hit data-nav-default data-active={$musicOn} on:click={() => setMusic(!$musicOn)}
          class="px-4 py-1.5 border-2 tracking-widest transition-colors {$musicOn ? 'border-[#9ae29b] text-[#9ae29b]' : 'border-white/40 text-white/70 hover:text-white'}">
          {$musicOn ? '■ STOP' : '▶ PLAY'}
        </button>
      </div>
      <label data-hit class="mt-3 flex items-center gap-3 text-white/60">
        <span class="tracking-widest text-xs">VOLUME</span>
        <input type="range" min="0" max="1" step="0.05" value={$musicVolume}
          on:input={e => setVolume(Number(e.currentTarget.value))} class="flex-1 accent-[#9ae29b]" />
      </label>
      <p data-hit class="mt-3 text-xs text-white/45 leading-relaxed text-left">
        "Liftoff" is played by the app itself, note by note; nothing is downloaded. It keeps quiet while a game you started is running.
      </p>
    </div>

    <div class="mt-5 flex flex-wrap justify-center gap-3 font-mono text-xs tracking-widest">
      <button data-hit on:click={() => open('https://acosonic.github.io/arc-launcher/')} class="px-3 py-1.5 border border-white/30 text-white/75 hover:text-white hover:border-white">WEBSITE</button>
      <button data-hit on:click={() => open('https://github.com/acosonic/arc-launcher')} class="px-3 py-1.5 border border-white/30 text-white/75 hover:text-white hover:border-white">SOURCE</button>
      <button data-hit on:click={() => open('https://github.com/acosonic/arc-launcher/releases')} class="px-3 py-1.5 border border-white/30 text-white/75 hover:text-white hover:border-white">RELEASES</button>
      <button data-hit data-ui="report-bug" on:click={reportBug} class="px-3 py-1.5 border border-white/30 text-white/75 hover:text-white hover:border-white">REPORT A BUG</button>
    </div>
  </div>

  {#if flight}<Flight {host} {scroller} {pad} on:land={landed} />{/if}
</div>

<style>
  [data-ui="about-title"] {
    /* Fills a phone's width without running off it. */
    font-size: clamp(1.25rem, 7.4vw, 3rem);
    letter-spacing: 0.14em;
    /* The spacing after the last letter would push the word off centre. */
    margin-right: -0.14em;
    background: linear-gradient(180deg, #fff 0%, #b9a8ff 38%, #6c63ff 52%, #ff7a45 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    filter: drop-shadow(3px 3px 0 #1b1440);
  }
  [data-ui="about-logo"] { touch-action: manipulation; animation: about-float 4s ease-in-out infinite; }
  [data-ui="about-scanlines"] {
    background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.22) 0, rgba(0, 0, 0, 0.22) 1px, transparent 1px, transparent 3px);
    z-index: 5;
  }
  @keyframes about-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
  @media (prefers-reduced-motion: reduce) { [data-ui="about-logo"] { animation: none; } }
</style>
