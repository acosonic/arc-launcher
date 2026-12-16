<script lang="ts">
  // The hidden game, laid over the About screen: draws what game.ts decides
  // and passes on keys, fingers and the controller. Things marked with
  // data-hit can be shot; they are only hidden, and return on landing.
  import { createEventDispatcher, onMount } from 'svelte'
  import { get } from 'svelte/store'
  import { FUSE, Game, LIVES, RECHARGE, WAVE, type Sound } from '../flight/game'
  import { asteroid, rocket } from '../flight/art'
  import { createEffects, type Effects } from '../flight/sounds'
  import { best, flying, record, setSounds, soundsOn } from '../flight/state'
  import { musicVolume } from '../chip/music'
  import { interceptPad, onBack, padConnected } from '../nav'

  /** The screen flown over; this component fills it. */
  export let host: HTMLElement
  /** The part of it that scrolls when the rocket pushes past an edge. */
  export let scroller: HTMLElement
  /** The logo the rocket takes off from. */
  export let pad: HTMLElement
  const emit = createEventDispatcher<{ land: void }>()

  let layer: HTMLElement, canvas: HTMLCanvasElement, ship: HTMLElement
  let lives = LIVES, points = 0, charge = 1, newBest = false
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  // ── Sounds ────────────────────────────────────────────────────────────
  let effects: Effects | null = null
  function sound(name: Sound) {
    if (!get(soundsOn)) return
    effects ??= createEffects(get(musicVolume))
    effects?.resume()
    effects?.play(name)
  }
  function toggleSounds() {
    setSounds(!$soundsOn)
    if ($soundsOn) sound('hit')
    else { effects?.close(); effects = null }
  }

  // ── The screen as a target ────────────────────────────────────────────
  interface Burst { x: number; y: number; age: number; value: number; pixels: { x: number; y: number; vx: number; vy: number; size: number; color: string }[] }
  const COLORS = ['#fff6bd', '#ffad62', '#ff6d9a', '#bd91ff', '#60edff']
  let bursts: Burst[] = []
  let sparks: { x: number; y: number; vx: number; vy: number; life: number; radius: number }[] = []

  const broken = new Set<HTMLElement>()
  function breakThing(el: HTMLElement) { el.dataset.broken = ''; broken.add(el) }
  function mend() { for (const el of broken) delete el.dataset.broken; broken.clear() }

  /** What can be hit at this point of the layer, looking through the rocket. */
  function thingAt(x: number, y: number): HTMLElement | null {
    const r = layer.getBoundingClientRect()
    const top = document.elementsFromPoint(r.left + x, r.top + y).find(el => el !== ship)
    const el = top?.closest<HTMLElement>('[data-hit]') ?? null
    // A frame holds until everything in it is gone.
    return el?.querySelector('[data-hit]:not([data-broken])') ? null : el
  }

  const game = new Game({
    hit(x, y) {
      const el = thingAt(x, y)
      if (el) breakThing(el)
      return !!el
    },
    blast(x, y, radius) {
      const r = layer.getBoundingClientRect()
      const found: { el: HTMLElement; x: number; y: number }[] = []
      for (const el of host.querySelectorAll<HTMLElement>('[data-hit]')) {
        const b = el.getBoundingClientRect()
        const at = { x: b.left + b.width / 2 - r.left, y: b.top + b.height / 2 - r.top }
        if (!broken.has(el) && Math.hypot(at.x - x, at.y - y) <= radius && el.contains(thingAt(at.x, at.y))) found.push({ el, ...at })
      }
      for (const { el } of found) breakThing(el)
      return found
    },
    sound,
    burst(x, y, value) {
      const pixels = reduced ? [] : Array.from({ length: 32 }, (_, i) => {
        const a = Math.random() * Math.PI * 2, speed = 60 + Math.random() * 220
        return { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 75, size: 3 + Math.random() * 6, color: COLORS[i % COLORS.length] }
      })
      bursts.push({ x: Math.max(24, Math.min(game.width - 24, x)), y, age: 0, value, pixels })
    },
  })

  // ── Controls ──────────────────────────────────────────────────────────
  const WAYS: Record<string, [number, number]> = {
    arrowright: [1, 0], d: [1, 0], arrowleft: [-1, 0], a: [-1, 0], arrowdown: [0, 1], s: [0, 1], arrowup: [0, -1], w: [0, -1],
  }
  const held = new Set<string>()
  let space = false
  let drag: { id: number; x: number; y: number } | null = null
  let firePointer: number | null = null
  /** The button that started the game must be let go before it fires. */
  let padReady = false
  let lostAt = 0

  function release() {
    held.clear()
    space = false
    drag = null
    firePointer = null
    game.stop()
  }

  // Ahead of the app's own keys, which would move focus or reach a button.
  function keydown(e: KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return
    const el = e.target as HTMLElement
    if (el.matches?.('input:not([type="range"]), textarea, select')) return
    const key = e.key.toLowerCase()
    const way = WAYS[key]
    const onButton = !!el.closest?.('[data-ui="flight-panel"] button')
    if (way) {
      if (!held.has(key)) game.nudge(way[0], way[1])
      held.add(key)
    } else if (key === ' ') {
      if (onButton) { e.stopPropagation(); return }
      if (!e.repeat) { space = true; game.shoot() }
    } else if (key === 'b') { if (!e.repeat) game.dropBomb() }
    else if (key === 'r') { if (!e.repeat && game.over) start() }
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  function keyup(e: KeyboardEvent) {
    if (e.key === ' ') space = false
    held.delete(e.key.toLowerCase())
  }

  function grab(e: PointerEvent) {
    if (game.over || drag || e.button !== 0) return
    ship.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  function pull(e: PointerEvent) {
    if (drag?.id === e.pointerId) { drag.x = e.clientX; drag.y = e.clientY }
  }
  function drop(e: PointerEvent) { if (drag?.id === e.pointerId) drag = null }

  // The fire button keeps its own finger, so another one can steer.
  function fireDown(e: PointerEvent) {
    if (game.over || firePointer !== null || e.button !== 0) return
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    firePointer = e.pointerId
    game.shoot()
  }
  function fireUp(e: PointerEvent) { if (firePointer === e.pointerId) firePointer = null }

  /** Stick or D-pad, and the fire button, of any connected controller. */
  function readPads(): { dx: number; dy: number; fire: boolean } {
    const out = { dx: 0, dy: 0, fire: false }
    if (typeof navigator.getGamepads !== 'function' || !document.hasFocus()) return out
    let pads: (Gamepad | null)[] = []
    try { pads = [...navigator.getGamepads()] } catch { return out }
    for (const p of pads) {
      if (!p?.connected) continue
      const on = (i: number) => p.buttons[i]?.pressed ? 1 : 0
      const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0
      if (Math.hypot(x, y) > 0.25) { out.dx += x; out.dy += y }
      out.dx += on(15) - on(14)
      out.dy += on(13) - on(12)
      if (on(0)) out.fire = true
    }
    if (!out.fire) padReady = true
    if (!padReady) out.fire = false
    return out
  }

  // ── Drawing ───────────────────────────────────────────────────────────
  const rockArt = new Image()
  rockArt.src = asteroid

  function drawWorld(ctx: CanvasRenderingContext2D) {
    const b = game.bomb
    if (b) {
      const t = (b.age - FUSE) / WAVE
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.shadowColor = '#c467ff'
      ctx.shadowBlur = 18
      const ring = (radius: number, width: number, color: string) => {
        ctx.strokeStyle = color; ctx.lineWidth = width
        ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke()
      }
      if (t < 0) {
        ctx.fillStyle = '#f7c9ff'
        ctx.beginPath(); ctx.arc(0, 0, Math.max(2, 10 + t * 8), 0, Math.PI * 2); ctx.fill()
        ring(15, 2, '#e6c9ff')
      } else {
        const wave = reduced ? 48 : (2 * t - t * t) * Math.hypot(game.width, game.height)
        ctx.globalAlpha = Math.max(0, 1 - t)
        ring(wave, 7, '#e6c9ff')
        if (!reduced) ring(wave * 0.82, 3, '#71f7ff')
      }
      ctx.restore()
    }

    ctx.lineCap = 'round'
    for (const s of game.shots) {
      ctx.beginPath()
      ctx.moveTo(s.x - s.dx * 22, s.y - s.dy * 22)
      ctx.lineTo(s.x, s.y)
      for (const [width, color] of [[10, 'rgba(66, 222, 255, 0.28)'], [5, '#47eaff'], [2, '#fff']] as const) {
        ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke()
      }
    }

    for (const r of game.rocks) {
      ctx.save()
      ctx.translate(r.x, r.y)
      if (!reduced) ctx.rotate(r.angle)
      ctx.shadowColor = '#ff603a'
      ctx.shadowBlur = 12
      if (rockArt.naturalWidth) ctx.drawImage(rockArt, -r.radius, -r.radius, r.radius * 2, r.radius * 2)
      else { ctx.fillStyle = '#ff9162'; ctx.beginPath(); ctx.arc(0, 0, r.radius, 0, Math.PI * 2); ctx.fill() }
      ctx.restore()
    }

    if (game.shield > 0) {
      ctx.strokeStyle = '#80faff'
      ctx.lineWidth = 2
      ctx.globalAlpha = Math.min(1, game.shield * 2)
      ctx.beginPath(); ctx.arc(game.x, game.y, game.size * 0.41, 0, Math.PI * 2); ctx.stroke()
      ctx.globalAlpha = 1
    }
  }

  function drawBursts(ctx: CanvasRenderingContext2D, dt: number) {
    bursts = bursts.filter(b => (b.age += dt) < 0.6)
    ctx.font = 'bold 16px monospace'
    ctx.textAlign = 'center'
    for (const b of bursts) {
      const t = b.age
      ctx.globalAlpha = 1 - t / 0.6
      for (const p of b.pixels) {
        ctx.fillStyle = p.color
        ctx.fillRect(p.x + p.vx * t, p.y + p.vy * t + 280 * t * t, p.size, p.size)
      }
      ctx.globalAlpha = Math.min(1, (0.6 - t) * 4)
      const label = b.value ? '+' + b.value : '−1 ♥'
      const offset = b.value ? 14 : game.size * 0.48
      const rise = offset + (reduced ? 0 : 54 * t)
      const y = b.y + (b.y < offset + 51 ? rise : -rise)
      ctx.lineWidth = 3
      ctx.strokeStyle = '#251339'
      ctx.strokeText(label, b.x, y)
      ctx.fillStyle = b.value ? '#fff2b3' : '#ff7192'
      ctx.fillText(label, b.x, y)
    }
    ctx.globalAlpha = 1
  }

  function drawExhaust(ctx: CanvasRenderingContext2D, dt: number) {
    if (!game.over && game.speed > 30 && !reduced) {
      const dx = Math.sin(game.angle), dy = -Math.cos(game.angle), spread = Math.random() * 70 - 35
      sparks.push({
        x: game.x - dx * game.size * 0.32, y: game.y - dy * game.size * 0.32,
        vx: -dx * 130 + dy * spread, vy: -dy * 130 - dx * spread, life: 1, radius: 1 + Math.random() * 3,
      })
    }
    sparks = sparks.filter(s => (s.life -= dt * 2.6) > 0)
    for (const s of sparks) {
      s.x += s.vx * dt
      s.y += s.vy * dt
      ctx.globalAlpha = s.life
      ctx.fillStyle = s.life > 0.7 ? '#ffe169' : s.life > 0.35 ? '#ff735b' : '#bd83ff'
      ctx.beginPath(); ctx.arc(s.x, s.y, s.radius * s.life, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // ── The flight ────────────────────────────────────────────────────────
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = layer.clientWidth, height = layer.clientHeight
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
    game.resize(width, height, Math.max(86, Math.min(112, width * 0.12)))
  }

  function start() {
    release()
    mend()
    bursts = []
    sparks = []
    newBest = false
    padReady = false
    const from = pad.getBoundingClientRect(), r = layer.getBoundingClientRect()
    game.start(from.left + from.width / 2 - r.left, from.top + from.height / 2 - r.top,
      reduced ? 0 : Math.min(960, game.width * 1.5), reduced ? 0 : -600)
  }

  const land = () => emit('land')

  onMount(() => {
    const ctx = canvas.getContext('2d')
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    flying.set(true)
    resize()
    start()
    const watch = new ResizeObserver(resize)
    watch.observe(layer)

    const stopBack = onBack(() => { land(); return true })
    const stopPad = interceptPad(c => {
      if (c.type === 'back') return false  // lands, like Escape
      if (c.type === 'favorite') game.dropBomb()
      // A was being hammered a moment ago: give the result time to be read.
      else if (game.over && (c.type === 'play' || (c.type === 'activate' && performance.now() - lostAt > 900))) start()
      return true
    })
    const hidden = () => { if (document.hidden) release() }
    window.addEventListener('keydown', keydown, true)
    window.addEventListener('keyup', keyup, true)
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', hidden)

    let frame = 0, last = performance.now()
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
      last = now
      const input = readPads()
      for (const key of held) { input.dx += WAYS[key][0]; input.dy += WAYS[key][1] }
      const r = layer.getBoundingClientRect()
      const wasOver = game.over
      const pushed = game.step(dt, {
        dx: input.dx, dy: input.dy, fire: input.fire || space || firePointer !== null,
        drag: drag && { x: drag.x - r.left, y: drag.y - r.top },
      })
      if (pushed) scroller.scrollTop += pushed
      if (game.over && !wasOver) { release(); lostAt = now; newBest = record(game.points) }
      lives = game.lives
      points = game.points
      charge = 1 - game.recharge / RECHARGE
      ship.style.width = ship.style.height = game.size + 'px'
      ship.style.transform = `translate(${game.x - game.size / 2}px, ${game.y - game.size / 2}px) rotate(${game.angle}rad)`
      if (ctx) {
        ctx.clearRect(0, 0, game.width, game.height)
        if (!game.over) drawWorld(ctx)
        drawBursts(ctx, dt)
        drawExhaust(ctx, dt)
      }
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      record(game.points)
      mend()
      watch.disconnect()
      stopBack()
      stopPad()
      window.removeEventListener('keydown', keydown, true)
      window.removeEventListener('keyup', keyup, true)
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', hidden)
      effects?.close()
      flying.set(false)
    }
  })
  // Clicked with a finger or the mouse, the fire button already shot on the way down.
  const byKeyboard = (e: MouseEvent, act: () => void) => { if (e.detail === 0) act() }
</script>

<div data-ui="flight" class:lost={lives === 0} bind:this={layer}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  <!-- svelte-ignore a11y-no-static-element-interactions -->
  <div data-ui="flight-ship" bind:this={ship} style="background-image: url(&quot;{rocket}&quot;)"
    on:pointerdown={grab} on:pointermove={pull} on:lostpointercapture={drop}></div>

  <div data-ui="flight-panel">
    <span class="stats">
      {#if lives}
        <span class="lives" aria-label="{lives} {lives === 1 ? 'life' : 'lives'}">{'♥'.repeat(lives)}{'♡'.repeat(LIVES - lives)}</span>
      {:else}
        <span class="lives" role="status">{newBest ? 'NEW BEST' : 'GAME OVER'}</span>
      {/if}
      <span class="points" data-ui="flight-points">{points}</span>
      <span class="best" data-ui="flight-best">BEST {Math.max($best, points)}</span>
    </span>
    <button class="sounds" aria-label="Sound effects" aria-pressed={$soundsOn} title={$soundsOn ? 'Mute sound effects' : 'Turn on sound effects'} on:click={toggleSounds}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3Z" />
        <path d={$soundsOn ? 'M16 9q3 3 0 6m3-9q6 6 0 12' : 'm16 10 5 5m0-5-5 5'} />
      </svg>
    </button>
    {#if lives}
      <button class="fire" data-ui="flight-fire" on:pointerdown={fireDown} on:lostpointercapture={fireUp} on:contextmenu|preventDefault
        on:click={e => byKeyboard(e, () => game.shoot())}>FIRE <kbd>{$padConnected ? 'A' : 'SPACE'}</kbd></button>
      <button class="bomb" data-ui="flight-bomb" disabled={charge < 1} style="--charge: {charge}" title="Clears the asteroids and breaks what is near"
        on:pointerdown={e => { if (e.button === 0) game.dropBomb() }} on:click={e => byKeyboard(e, () => game.dropBomb())}>BOMB <kbd>{$padConnected ? 'X' : 'B'}</kbd></button>
    {:else}
      <button class="retry" data-ui="flight-retry" on:click={start}>RETRY <kbd>{$padConnected ? 'START' : 'R'}</kbd></button>
    {/if}
    <button class="land" data-ui="flight-land" on:click={land}>LAND <kbd>{$padConnected ? 'B' : 'ESC'}</kbd></button>
  </div>
</div>

<style>
  [data-ui="flight"] { position: absolute; top: 0; right: 0; bottom: 0; left: 0; z-index: 20; overflow: hidden; pointer-events: none; }
  canvas { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  [data-ui="flight-ship"] {
    position: absolute; top: 0; left: 0; background-size: 100% 100%;
    pointer-events: auto; touch-action: none; cursor: grab;
    filter: drop-shadow(0 2px 4px #150f3d) drop-shadow(0 0 10px rgba(125, 95, 255, 0.55));
  }
  [data-ui="flight-ship"]:active { cursor: grabbing; }
  .lost [data-ui="flight-ship"] { display: none; }

  /* The same plain frames and letters as the rest of the About screen. */
  [data-ui="flight-panel"] {
    position: absolute; left: 50%; bottom: 12px; bottom: calc(12px + env(safe-area-inset-bottom));
    transform: translateX(-50%); display: flex; align-items: center; gap: 8px; padding: 6px 8px;
    pointer-events: auto; white-space: nowrap; background: rgba(0, 0, 0, 0.88); border: 2px solid rgba(255, 255, 255, 0.25);
    font: bold 12px ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace; letter-spacing: 0.08em; color: #fff;
  }
  .stats { display: grid; grid-template-columns: auto auto; column-gap: 10px; align-items: baseline; min-width: 9.5em; padding: 0 6px; line-height: 1.4; }
  .lives { grid-column: 1 / 3; color: #ff7291; letter-spacing: 0.15em; }
  .points { color: #ffcf81; font-size: 15px; font-variant-numeric: tabular-nums; }
  .best { color: rgba(255, 255, 255, 0.5); font-size: 10px; text-align: right; }
  button {
    position: relative; overflow: hidden; min-height: 44px; padding: 0 12px; border: 2px solid currentColor; background: #000;
    font: inherit; letter-spacing: inherit; touch-action: none; -webkit-touch-callout: none;
  }
  button:hover:not(:disabled) { background: rgba(255, 255, 255, 0.12); }
  kbd { font: inherit; opacity: 0.55; margin-left: 2px; }
  .sounds { color: #a5a5c5; padding: 0 9px; }
  .fire { color: #ffad62; }
  .bomb { color: #c9a4ff; }
  .bomb:disabled { color: #6f6390; }
  .bomb:disabled::after {
    content: ""; position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: #bf9bff;
    transform-origin: left; transform: scaleX(var(--charge, 0));
  }
  .retry { color: #9ae29b; }
  .land { color: #8fa8ff; }
  @media (pointer: coarse) { kbd { display: none; } }
  @media (max-width: 640px) {
    kbd { display: none; }
    [data-ui="flight-panel"] { gap: 5px; padding: 5px; letter-spacing: 0.02em; }
    .stats { min-width: 7.5em; padding: 0 3px; column-gap: 5px; }
    button { padding: 0 8px; }
  }
  /* Broken things keep their place and their state; they are only not seen. */
  :global([data-broken]) { visibility: hidden !important; }
</style>
