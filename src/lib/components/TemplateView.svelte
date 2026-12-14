<script lang="ts">
  // Shows a view through the active theme's template when it has one, and
  // through the built-in markup (the default slot) when it does not, or when
  // the template fails.
  import { afterUpdate, createEventDispatcher, onDestroy } from 'svelte'
  import { openUrl } from '@tauri-apps/plugin-opener'
  import { templates, setTemplateError } from '../theme'
  import { render as renderTemplate } from '../tpl/engine'
  import { sanitize } from '../tpl/sanitize'
  import type { SlotMount, TemplateAction } from '../tpl/view'

  /** Template file, e.g. "library.tpl". */
  export let name: string
  export let data: Record<string, unknown> = {}
  /** Built-in widgets the template may place with `data-slot="…"`. */
  export let slots: Record<string, SlotMount> = {}
  /** Slots are mounted again when this changes, even if the HTML did not. */
  export let key: unknown = null

  const emit = createEventDispatcher<{ action: TemplateAction }>()
  const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k)

  let host: HTMLElement
  let mounted: { html: string; key: unknown; host: HTMLElement } | null = null
  let cleanups: (() => void)[] = []

  function build(file: string, tpls: Record<string, string>, d: Record<string, unknown>): string | null {
    if (!has(tpls, file)) return null
    try {
      const html = sanitize(renderTemplate(file, d, f => (has(tpls, f) ? tpls[f] : undefined)))
      queueMicrotask(() => setTemplateError(file, null))
      return html
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      queueMicrotask(() => setTemplateError(file, message))
      return null
    }
  }

  $: html = build(name, $templates, data)

  function unmount() {
    for (const fn of cleanups) fn()
    cleanups = []
    mounted = null
  }

  afterUpdate(() => {
    if (html === null || !host) { if (mounted) unmount(); return }
    if (mounted && mounted.html === html && mounted.key === key && mounted.host === host) return
    unmount()
    for (const el of host.querySelectorAll<HTMLElement>('[data-slot]')) {
      const mount = has(slots, el.dataset.slot!) ? slots[el.dataset.slot!] : undefined
      const done = mount?.(el)
      if (done) cleanups.push(done)
    }
    mounted = { html, key, host }
  })

  onDestroy(unmount)

  function onClick(e: MouseEvent) {
    const target = e.target as Element
    // Controls inside a built-in widget handle their own clicks.
    const slot = target.closest('[data-slot]')
    if (slot && target.closest('input, button, a, select, textarea, label, iframe') && slot.contains(target.closest('input, button, a, select, textarea, label, iframe'))) return
    const link = target.closest('a[href]')
    if (link && host.contains(link)) {
      // Never navigate the app window away; web links open in the browser.
      e.preventDefault()
      const href = link.getAttribute('href') ?? ''
      if (/^https?:\/\//i.test(href)) openUrl(href).catch(() => {})
    }
    const el = target.closest<HTMLElement>('[data-action]')
    if (!el || !host.contains(el)) return
    const { action, id, value, view, src } = el.dataset
    emit('action', { action: action!, id, value, view, src })
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    const el = e.target as HTMLElement
    if (!el.matches?.('[data-action]') || el.matches('button, a, input, select, textarea')) return
    e.preventDefault()
    el.click()
  }

  // A broken image is hidden (see app.css) rather than shown as a broken icon.
  function onError(e: Event) {
    const el = e.target as HTMLElement
    if (el.tagName === 'IMG') el.setAttribute('data-broken', 'true')
  }
</script>

{#if html !== null}
  <!-- svelte-ignore a11y-click-events-have-key-events a11y-no-static-element-interactions -->
  <div class="contents" data-tpl={name} bind:this={host}
    on:click={onClick} on:keydown={onKey} on:error|capture={onError}>
    {@html html}
  </div>
{:else}
  <slot />
{/if}
