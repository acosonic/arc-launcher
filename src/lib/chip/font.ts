// A 5x7 dot-matrix font, drawn pixel by pixel: the About screen shows text
// the way a home computer of the 1980s did, with no smoothing.

const GLYPHS: Record<string, string> = {
  A: '.###.#...##...#######...##...##...#',
  B: '####.#...##...#####.#...##...#####.',
  C: '.###.#...##....#....#....#...#.###.',
  D: '####.#...##...##...##...##...#####.',
  E: '######....#....####.#....#....#####',
  F: '######....#....####.#....#....#....',
  G: '.###.#...##....#.####...##...#.###.',
  H: '#...##...##...#######...##...##...#',
  I: '.###...#....#....#....#....#...###.',
  J: '..###...#....#....#....#.#..#..##..',
  K: '#...##..#.#.#..##...#.#..#..#.#...#',
  L: '#....#....#....#....#....#....#####',
  M: '#...###.###.#.##.#.##...##...##...#',
  N: '#...###..##.#.##..###...##...##...#',
  O: '.###.#...##...##...##...##...#.###.',
  P: '####.#...##...#####.#....#....#....',
  Q: '.###.#...##...##...##.#.##..#..##.#',
  R: '####.#...##...#####.#.#..#..#.#...#',
  S: '.#####....#.....###.....#....#####.',
  T: '#####..#....#....#....#....#....#..',
  U: '#...##...##...##...##...##...#.###.',
  V: '#...##...##...##...##...#.#.#...#..',
  W: '#...##...##...##.#.##.#.###.###...#',
  X: '#...##...#.#.#...#...#.#.#...##...#',
  Y: '#...##...#.#.#...#....#....#....#..',
  Z: '#####....#...#...#...#...#....#####',
  '0': '.###.#...##..###.#.###..##...#.###.',
  '1': '..#...##....#....#....#....#...###.',
  '2': '.###.#...#....#...#...#...#...#####',
  '3': '####.....#....#.###.....#....#####.',
  '4': '...#...##..#.#.#..#.#####...#....#.',
  '5': '######....####.....#....##...#.###.',
  '6': '.###.#....#....####.#...##...#.###.',
  '7': '#####....#...#...#...#....#....#...',
  '8': '.###.#...##...#.###.#...##...#.###.',
  '9': '.###.#...##...#.####....#....#.###.',
  '.': '.........................##...##...',
  ',': '....................##....#...#....',
  ':': '......##...##........##...##.......',
  '!': '..#....#....#....#....#.........#..',
  '"': '.#.#..#.#..#.#.....................',
  "'": '..#....#...#.......................',
  '*': '.....#.#.#.###.#####.###.#.#.#.....',
  '-': '...............#####...............',
  '+': '.......#....#..#####..#....#.......',
  '/': '....#....#...#...#...#...#....#....',
  '?': '.###.#...#....#...#...#.........#..',
  '(': '...#...#...#....#....#.....#.....#.',
  ')': '.#.....#.....#....#....#...#...#...',
  '■': '###################################',
  '□': '######...##...##...##...##...######',
  '▶': '#....##...###..####.###..##...#....',
}

export const GLYPH_W = 5
export const GLYPH_H = 7
/** Width of a character cell, with the gap to the next one. */
export const CELL = 6

/** Whether the font has this character (a space counts). */
export const hasGlyph = (ch: string) => ch === ' ' || ch in GLYPHS

/** Width in pixels of `text` at `scale`. */
export const textWidth = (text: string, scale = 1) => Math.max(0, text.length * CELL - 1) * scale

/**
 * Draws one character with its top-left corner at (x, y). `color` is a fill
 * style, or a function that gives one for each of the glyph's seven rows.
 */
export function drawChar(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, scale: number, color: string | ((row: number) => string)) {
  const glyph = GLYPHS[ch.toUpperCase()]
  if (!glyph) return
  for (let row = 0; row < GLYPH_H; row++) {
    ctx.fillStyle = typeof color === 'string' ? color : color(row)
    for (let col = 0; col < GLYPH_W; col++) {
      if (glyph[row * GLYPH_W + col] === '#') ctx.fillRect(x + col * scale, y + row * scale, scale, scale)
    }
  }
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, scale: number, color: string | ((row: number) => string)) {
  for (let i = 0; i < text.length; i++) drawChar(ctx, text[i], x + i * CELL * scale, y, scale, color)
}

/** For tests: every glyph, as its 35 cells. */
export const glyphs = (): Record<string, string> => GLYPHS
