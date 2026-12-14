import { describe, expect, it } from 'vitest'
import { pickNext, type Box } from './spatial'
import { PadReader, type PadSnapshot } from './gamepad'
import { goBack, onBack } from './back'

const box = (left: number, top: number, w = 100, h = 150): Box => ({ left, top, right: left + w, bottom: top + h })

describe('spatial navigation', () => {
  // A sidebar column on the left and a 3 x 2 grid of cards.
  const side = [box(0, 0, 180, 30), box(0, 40, 180, 30), box(0, 80, 180, 30)]
  const grid = [box(200, 0), box(320, 0), box(440, 0), box(200, 170), box(320, 170), box(440, 170)]
  const all = [...side, ...grid]
  const go = (from: number, dir: Parameters<typeof pickNext>[2]) => {
    const others = all.filter((_, i) => i !== from)
    const i = pickNext(all[from], others, dir)
    return i < 0 ? -1 : all.indexOf(others[i])
  }

  it('moves through a grid', () => {
    expect(go(3, 'right')).toBe(4)
    expect(go(4, 'right')).toBe(5)
    expect(go(5, 'right')).toBe(-1)
    expect(go(4, 'down')).toBe(7)
    expect(go(7, 'up')).toBe(4)
    expect(go(8, 'left')).toBe(7)
    expect(go(3, 'up')).toBe(-1)
  })

  it('crosses between the sidebar and the grid', () => {
    expect(go(0, 'right')).toBe(3)
    expect(go(3, 'left')).toBe(0)
    expect(go(6, 'left')).toBe(2)
    expect(go(0, 'down')).toBe(1)
    expect(go(1, 'up')).toBe(0)
  })

  it('prefers what is straight ahead over what is nearer but off to the side', () => {
    const from = box(0, 0, 100, 40)
    const offside = box(120, 45, 100, 40)   // close, but below the row
    const ahead = box(400, 0, 100, 40)      // far, but in line
    expect(pickNext(from, [offside, ahead], 'right')).toBe(1)
  })

  it('prefers a row over a button inside it', () => {
    const from = box(0, 0, 600, 30)
    const row = box(0, 34, 600, 30)
    const buttonInRow = box(520, 38, 60, 22)
    expect(pickNext(from, [buttonInRow, row], 'down')).toBe(1)
  })
})

describe('gamepad reader', () => {
  const pad = (buttons: number[] = [], axes: number[] = [0, 0, 0, 0]): PadSnapshot => {
    const b = Array(17).fill(false)
    for (const i of buttons) b[i] = true
    return { buttons: b, axes }
  }
  const types = (r: PadReader, p: PadSnapshot, t: number) => r.read(p, t).map(c => (c.type === 'move' ? c.dir : c.type))

  it('fires a button once per press', () => {
    const r = new PadReader()
    expect(types(r, pad([0]), 0)).toEqual(['activate'])
    expect(types(r, pad([0]), 16)).toEqual([])
    expect(types(r, pad(), 32)).toEqual([])
    expect(types(r, pad([0, 1]), 48)).toEqual(['activate', 'back'])
  })

  it('repeats a held direction after a delay', () => {
    const r = new PadReader()
    expect(types(r, pad([15]), 0)).toEqual(['right'])
    expect(types(r, pad([15]), 200)).toEqual([])
    expect(types(r, pad([15]), 390)).toEqual(['right'])
    expect(types(r, pad([15]), 450)).toEqual([])
    expect(types(r, pad([15]), 505)).toEqual(['right'])
    expect(types(r, pad(), 520)).toEqual([])
    expect(types(r, pad([13]), 540)).toEqual(['down'])
  })

  it('reads the left stick as a direction and ignores small tilts', () => {
    const r = new PadReader()
    expect(types(r, pad([], [0.3, 0.2, 0, 0]), 0)).toEqual([])
    expect(types(r, pad([], [0.2, -0.9, 0, 0]), 16)).toEqual(['up'])
    expect(types(r, pad([], [0.95, -0.6, 0, 0]), 32)).toEqual(['right'])
  })

  it('scrolls with the right stick in proportion to time', () => {
    const r = new PadReader()
    r.read(pad(), 0)
    const [c] = r.read(pad([], [0, 0, 0, 1]), 100)
    expect(c).toEqual({ type: 'scroll', amount: 140 })
    expect(r.read(pad([], [0, 0, 0, 0.1]), 200)).toEqual([])
  })

  it('ignores buttons held when it is muted, until all are released', () => {
    const r = new PadReader()
    r.mute()
    expect(types(r, pad([0, 15]), 0)).toEqual([])
    expect(types(r, pad([0]), 16)).toEqual([])
    expect(types(r, pad(), 32)).toEqual([])
    expect(types(r, pad([0]), 48)).toEqual(['activate'])
  })
})

describe('back', () => {
  it('asks the most recent handler first and stops at the first that acts', () => {
    const calls: string[] = []
    let dialogOpen = true
    const offPage = onBack(() => { calls.push('page'); return true })
    const offDialog = onBack(() => { calls.push('dialog'); if (!dialogOpen) return false; dialogOpen = false; return true })
    expect(goBack()).toBe(true)
    expect(calls).toEqual(['dialog'])
    expect(goBack()).toBe(true)
    expect(calls).toEqual(['dialog', 'dialog', 'page'])
    offDialog(); offPage()
    expect(goBack()).toBe(false)
  })
})
