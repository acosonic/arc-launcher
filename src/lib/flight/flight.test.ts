import { describe, expect, it } from 'vitest'
import { Game, LIVES, POINTS, RECHARGE, type Controls, type World } from './game'
import { KONAMI, Sequence, Taps, WORD } from './codes'
import { letterSvg, rocketSvg } from './art'

const idle: Controls = { dx: 0, dy: 0, drag: null, fire: false }

function setup(over: Partial<World> = {}) {
  const log: string[] = []
  const world: World = {
    hit: () => false, blast: () => [], sound: s => log.push(s), burst: (_x, _y, v) => log.push('+' + v), ...over,
  }
  const game = new Game(world, () => 0.5)
  game.resize(1000, 700, 100)
  game.start(500, 300)
  const run = (seconds: number, c: Partial<Controls> = {}) => {
    for (let t = 0; t < seconds; t += 1 / 60) game.step(1 / 60, { ...idle, ...c })
  }
  return { game, log, run }
}
const rock = (x: number, y: number) => ({ x, y, vx: 0, vy: 0, speed: 0, radius: 25, angle: 0, spin: 0 })

describe('flying', () => {
  it('goes where it is steered, turns that way and stays on the screen', () => {
    const { game, run } = setup()
    run(0.5, { dx: 1 })
    expect(game.x).toBeGreaterThan(600)
    expect(game.angle).toBeCloseTo(Math.PI / 2, 1)
    run(5, { dx: 1, dy: 1 })
    expect(game.x).toBeLessThanOrEqual(960)
    expect(game.y).toBeLessThanOrEqual(700 - 76)
  })

  it('settles under the finger', () => {
    const { game, run } = setup()
    run(0.8, { drag: { x: 250, y: 200 } })
    expect(game.x).toBeCloseTo(250, 0)
    expect(game.y).toBeCloseTo(200, 0)
  })

  it('says how far it pushed past the edge, so the screen can scroll', () => {
    const { game } = setup()
    game.y = 40
    expect(game.step(1 / 60, { ...idle, dy: -1 })).toBeLessThan(0)
    expect(game.step(1 / 60, idle)).toBe(0)
  })
})

describe('shooting', () => {
  it('breaks an asteroid ahead, for points, and reloads between shots', () => {
    const { game, log } = setup()
    game.rocks = [rock(500, 100)]
    game.shoot(); game.shoot()
    expect(game.shots).toHaveLength(1)
    for (let i = 0; i < 30 && game.rocks.length; i++) game.step(1 / 60, idle)
    expect(game.rocks).toHaveLength(0)
    expect(game.points).toBe(POINTS.rock)
    expect(log).toContain('rock')
  })

  it('breaks things on the screen even when a frame is slow', () => {
    // Something only 10 pixels tall; one slow frame moves a shot 47.
    const { game } = setup({ hit: (_x, y) => y > 200 && y < 210 })
    game.shoot()
    for (let i = 0; i < 5; i++) game.step(0.05, idle)
    expect(game.points).toBe(POINTS.thing)
    expect(game.shots).toHaveLength(0)
  })
})

describe('asteroids', () => {
  it('cost a life each, with a moment of safety after a hit, and end the game', () => {
    const { game, log } = setup()
    game.rocks = [rock(500, 300)]
    game.step(1 / 60, idle)
    expect(game.lives).toBe(LIVES - 1)
    game.rocks = [rock(500, 300)]
    game.step(1 / 60, idle)
    expect(game.lives).toBe(LIVES - 1)
    for (let i = 0; i < 2; i++) { game.shield = 0; game.rocks = [rock(500, 300)]; game.step(1 / 60, idle) }
    expect(game.over).toBe(true)
    expect(log[log.length - 1]).toBe('lost')
    game.shoot(); game.dropBomb()
    expect([game.shots.length, game.bomb]).toEqual([0, null])
    game.start(500, 300)
    expect([game.lives, game.points]).toEqual([LIVES, 0])
  })

  it('come by themselves and reach a rocket that stands still', () => {
    const { game, run } = setup()
    run(12)
    expect(game.lives).toBeLessThan(LIVES)
  })
})

describe('the bomb', () => {
  it('clears the sky, breaks what is near, and has to recharge', () => {
    const { game, run } = setup({ blast: () => [{ x: 1, y: 1 }, { x: 2, y: 2 }] })
    game.rocks = [rock(100, 100), rock(900, 100)]
    game.dropBomb()
    run(0.4)
    expect(game.rocks).toHaveLength(0)
    expect(game.points).toBe(2 * POINTS.rock + 2 * POINTS.thing)
    run(0.6)
    expect(game.bomb).toBeNull()
    game.dropBomb()
    expect(game.bomb).toBeNull()
    game.recharge = 0
    game.dropBomb()
    expect(game.bomb).not.toBeNull()
    expect(game.recharge).toBe(RECHARGE)
  })
})

describe('the way in', () => {
  it('is the word, also after a false start', () => {
    const s = new Sequence(WORD)
    expect([...'lalaunch'].map(c => s.next(c)).filter(Boolean)).toHaveLength(1)
    expect([...'lunch'].some(c => s.next(c))).toBe(false)
  })

  it('is the old code, and knows when only B and A are missing', () => {
    const s = new Sequence(KONAMI)
    for (const k of ['up', ...KONAMI.slice(0, 8)]) expect(s.next(k)).toBe(false)
    expect(s.begun(8)).toBe(true)
    expect(s.next('b')).toBe(false)
    expect(s.begun(9)).toBe(true)
    expect(s.next('a')).toBe(true)
  })

  it('is five quick taps, not five slow ones', () => {
    const quick = new Taps(), slow = new Taps()
    expect([0, 200, 400, 600, 800].map(t => quick.tap(t))).toEqual([false, false, false, false, true])
    expect([0, 900, 1800, 2700, 3600].some(t => slow.tap(t))).toBe(false)
  })
})

it('cuts the logo into a rocket and a letter', () => {
  expect(rocketSvg).toContain('id="exhaust"')
  expect(rocketSvg).toContain('id="porthole"')
  expect(rocketSvg).not.toContain('id="letter-a"')
  expect(letterSvg).toContain('id="letter-a"')
  expect(letterSvg).not.toContain('id="exhaust"')
  expect(letterSvg).not.toContain('id="porthole"')
  expect(letterSvg.trim().endsWith('</svg>')).toBe(true)
})
