// Spatial navigation: which element is "next" in a direction, judged by
// where things are on screen rather than by DOM order.

export type Direction = 'up' | 'down' | 'left' | 'right'

export interface Box { left: number; top: number; right: number; bottom: number }

/** How far `b` lies past `a` in the direction, and how far off to the side. */
function distance(a: Box, b: Box, dir: Direction): { along: number; across: number } | null {
  const horizontal = dir === 'left' || dir === 'right'
  const bc = horizontal ? (b.left + b.right) / 2 : (b.top + b.bottom) / 2
  // The candidate's centre must lie past our edge in the direction of travel.
  const edge = dir === 'right' ? a.right : dir === 'left' ? a.left : dir === 'down' ? a.bottom : a.top
  if (dir === 'right' || dir === 'down' ? bc <= edge : bc >= edge) return null

  let along: number
  if (dir === 'right') along = b.left - a.right
  else if (dir === 'left') along = a.left - b.right
  else if (dir === 'down') along = b.top - a.bottom
  else along = a.top - b.bottom
  along = Math.max(0, along)

  // Sideways offset: zero while the two overlap on the other axis.
  const [a1, a2, b1, b2] = horizontal ? [a.top, a.bottom, b.top, b.bottom] : [a.left, a.right, b.left, b.right]
  const across = b1 > a2 ? b1 - a2 : a1 > b2 ? a1 - b2 : 0
  return { along, across }
}

/**
 * Index of the best candidate in `dir` from `from`, or -1. Anything straight
 * ahead (overlapping us on the other axis) beats anything off to the side,
 * however near; within each group the closest wins, and among equals the
 * larger one, so a table row is preferred over a button inside it.
 */
export function pickNext(from: Box, candidates: Box[], dir: Direction): number {
  let best = -1, bestInLine = false, bestScore = Infinity, bestArea = 0
  candidates.forEach((c, i) => {
    const d = distance(from, c, dir)
    if (!d) return
    const inLine = d.across === 0
    if (bestInLine && !inLine) return
    const score = d.along + d.across * 3
    const area = (c.right - c.left) * (c.bottom - c.top)
    const better = (inLine && !bestInLine) || score < bestScore - 0.5 || (Math.abs(score - bestScore) <= 0.5 && area > bestArea)
    if (better) { best = i; bestInLine = inLine; bestScore = score; bestArea = area }
  })
  return best
}

const REGION = 'aside, main, [data-nav-region]'
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  if (r.width < 1 || r.height < 1) return false
  // A closed drawer is still laid out, off screen; it is marked inert.
  if (el.closest('[inert]')) return false
  const s = getComputedStyle(el)
  return s.visibility !== 'hidden' && s.display !== 'none'
}

/**
 * Where navigation may go right now: inside the topmost `[data-nav-scope]`
 * (a dialog, the lightbox) when there is one, the whole document otherwise.
 */
export function scopeRoot(): HTMLElement {
  const scopes = document.querySelectorAll<HTMLElement>('[data-nav-scope]')
  return scopes.length ? scopes[scopes.length - 1] : document.body
}

export function focusables(root: HTMLElement = scopeRoot()): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible)
}

/** The element to move to from `current`, or null when there is nothing that way. */
export function nextInDirection(current: HTMLElement, dir: Direction): HTMLElement | null {
  // Controls nested in the current item (or the item around the current
  // control) are not "somewhere else", so they are not targets.
  let all = focusables().filter(el => el !== current && !current.contains(el) && !el.contains(current))
  // Up and down stay within the sidebar or the main area; left and right
  // are what crosses between them.
  if (dir === 'up' || dir === 'down') {
    const region = current.closest(REGION)
    if (region) all = all.filter(el => region.contains(el))
  }
  const i = pickNext(current.getBoundingClientRect(), all.map(el => el.getBoundingClientRect()), dir)
  return i < 0 ? null : all[i]
}

export function focusElement(el: HTMLElement | null | undefined): boolean {
  if (!el) return false
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  return document.activeElement === el
}

/** Where focus starts when nothing has it: a marked default, else the first item of the main area. */
export function focusDefault(): boolean {
  const root = scopeRoot()
  const preferred = root.querySelector<HTMLElement>('[data-nav-default]')
  if (preferred && visible(preferred) && focusElement(preferred)) return true
  const main = root === document.body ? document.querySelector<HTMLElement>('main') : root
  const first = (main && focusables(main)[0]) || focusables(root)[0]
  return focusElement(first)
}
