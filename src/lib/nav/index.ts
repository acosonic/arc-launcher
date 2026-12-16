// Keyboard and gamepad navigation for the whole window.
//
// Arrow keys or a D-pad / left stick move focus by position on screen;
// Enter or A activates; Escape or B goes back. The rest of the controller
// (favourite, search, play, sections, scrolling) is reported to the app.

import { writable } from 'svelte/store'
import { goBack } from './back'
import { watchGamepads, type PadCommand } from './gamepad'
import { focusDefault, focusElement, nextInDirection, scopeRoot, type Direction } from './spatial'

export { onBack } from './back'
export { focusDefault, focusElement } from './spatial'

/** True while a controller is connected. */
export const padConnected = writable(false)
/** "keys" after keyboard or controller navigation, "pointer" after the mouse was used. */
export const inputMode = writable<'pointer' | 'keys'>('pointer')

type Interceptor = (c: PadCommand) => boolean
const interceptors: Interceptor[] = []

/**
 * Lets a screen take controller commands for itself: the one registered
 * last is asked first, and returns true for a command that should do
 * nothing else. Returns its remover.
 */
export function interceptPad(fn: Interceptor): () => void {
  interceptors.push(fn)
  return () => {
    const i = interceptors.lastIndexOf(fn)
    if (i >= 0) interceptors.splice(i, 1)
  }
}

export interface NavHandlers {
  /** Toggle the favourite mark of the game with this id (null: the game being shown). */
  favorite: (id: string | null) => void
  /** Start the game with this id (null: the game being shown). */
  play: (id: string | null) => void
  /** Move to the next or previous section of the sidebar. */
  section: (step: 1 | -1) => void
  /** Quit the app (Select / View / Share button). */
  exit: () => void
}

const ARROWS: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }

function isTextField(el: Element | null): boolean {
  if (!el) return false
  if (el.tagName === 'TEXTAREA') return true
  return el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'range'].includes((el as HTMLInputElement).type)
}

function setMode(mode: 'pointer' | 'keys') {
  inputMode.set(mode)
  document.documentElement.dataset.input = mode
}

function current(): HTMLElement | null {
  const el = document.activeElement as HTMLElement | null
  if (!el || el === document.body || !scopeRoot().contains(el)) return null
  return el
}

export function move(dir: Direction): boolean {
  setMode('keys')
  const from = current()
  if (!from) return focusDefault()
  return focusElement(nextInDirection(from, dir))
}

/** The game a command is about: the focused card or row, if any. */
function focusedGameId(): string | null {
  const el = current()?.closest<HTMLElement>('[data-game-id], [data-id]')
  return el ? el.dataset.gameId ?? el.dataset.id ?? null : null
}

function scrollBy(amount: number) {
  let el: HTMLElement | null = current() ?? document.querySelector<HTMLElement>('main > *')
  while (el && el !== document.body) {
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) break
    el = el.parentElement
  }
  const target = el && el !== document.body ? el : document.querySelector<HTMLElement>('main [class*="overflow-y-auto"], main .p-main')
  target?.scrollBy(0, amount)
}

export function initNavigation(handlers: NavHandlers): () => void {
  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const active = document.activeElement
    const dir = ARROWS[e.key]
    if (dir) {
      // In a text field, left and right belong to the caret.
      if (isTextField(active) && (dir === 'left' || dir === 'right')) return
      e.preventDefault()
      move(dir)
    } else if (e.key === 'Escape') {
      if (isTextField(active)) { (active as HTMLElement).blur(); e.preventDefault(); return }
      if (goBack()) e.preventDefault()
    }
  }

  function onPad(c: PadCommand) {
    for (let i = interceptors.length - 1; i >= 0; i--) if (interceptors[i](c)) return
    if (c.type === 'scroll') { scrollBy(c.amount); return }
    setMode('keys')
    switch (c.type) {
      case 'move': move(c.dir); break
      case 'activate': {
        const el = current()
        if (!el) focusDefault()
        else if (el instanceof HTMLSelectElement) {
          // A native list cannot be opened from a controller: step through its options instead.
          el.selectedIndex = (el.selectedIndex + 1) % el.options.length
          el.dispatchEvent(new Event('change', { bubbles: true }))
        } else el.click()
        break
      }
      case 'back':
        if (isTextField(document.activeElement)) (document.activeElement as HTMLElement).blur()
        else goBack()
        break
      case 'favorite': handlers.favorite(focusedGameId()); break
      case 'play': handlers.play(focusedGameId()); break
      case 'search': {
        const box = document.querySelector<HTMLInputElement>('[data-search]')
        if (box) { focusElement(box); box.select() }
        break
      }
      case 'section': handlers.section(c.step); break
      case 'exit': handlers.exit(); break
    }
  }

  const pointer = () => setMode('pointer')
  window.addEventListener('keydown', onKey)
  window.addEventListener('mousemove', pointer)
  window.addEventListener('mousedown', pointer)
  setMode('pointer')
  const stopPads = watchGamepads(onPad, connected => padConnected.set(connected))
  return () => {
    window.removeEventListener('keydown', onKey)
    window.removeEventListener('mousemove', pointer)
    window.removeEventListener('mousedown', pointer)
    stopPads()
  }
}
