import { describe, expect, it } from 'vitest'
import { BPM, SONG, STEPS, barSeconds, freq, stepSeconds } from './song'

describe('the song', () => {
  it('knows its notes', () => {
    expect(freq('A4')).toBeCloseTo(440, 5)
    expect(freq('A3')).toBeCloseTo(220, 5)
    expect(freq('C4')).toBeCloseTo(261.626, 2)
    expect(freq('G#3')).toBeCloseTo(207.652, 2)
    expect(() => freq('H2')).toThrow()
  })

  it('keeps time', () => {
    expect(stepSeconds() * 4).toBeCloseTo(60 / BPM, 10)
    expect(barSeconds()).toBeCloseTo((60 / BPM) * 4, 10)
  })

  it('has only notes that exist, inside their bars and not on top of each other', () => {
    expect(SONG.length % 4).toBe(0)
    for (const [i, bar] of SONG.entries()) {
      for (const n of [...bar.chord, bar.bass]) expect(freq(n), `bar ${i}`).toBeGreaterThan(20)
      let free = 0
      for (const [step, note, length] of bar.lead ?? []) {
        expect(freq(note), `bar ${i}`).toBeGreaterThan(100)
        expect(step, `bar ${i}: ${note} starts before the note before it ends`).toBeGreaterThanOrEqual(free)
        expect(length).toBeGreaterThan(0)
        free = step + length
      }
      expect(free, `bar ${i} runs past its end`).toBeLessThanOrEqual(STEPS)
    }
  })
})

import { CELL, GLYPH_H, GLYPH_W, glyphs, hasGlyph, textWidth } from './font'

describe('the dot-matrix font', () => {
  it('has well-formed glyphs for everything the About screen writes', () => {
    for (const [ch, cells] of Object.entries(glyphs())) {
      expect(cells.length, ch).toBe(GLYPH_W * GLYPH_H)
      expect(/^[#.]+$/.test(cells), ch).toBe(true)
      expect(cells.includes('#'), ch).toBe(true)
    }
    const used = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,:!"\'*-+/?()■□▶'
    for (const ch of used) expect(hasGlyph(ch), ch).toBe(true)
    expect(hasGlyph('~')).toBe(false)
  })

  it('measures text', () => {
    expect(textWidth('')).toBe(0)
    expect(textWidth('A')).toBe(GLYPH_W)
    expect(textWidth('AB', 3)).toBe((CELL * 2 - 1) * 3)
  })
})
