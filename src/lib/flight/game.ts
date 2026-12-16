// The rules of the hidden game on the About screen: a rocket, the asteroids
// that chase it, shots and a bomb. Nothing here draws or touches the page,
// so it can be tested; Flight.svelte shows it and passes on the controls.
//
// The same game runs on the website (docs/flight.js), where it began.

export type Sound = 'launch' | 'shot' | 'hit' | 'rock' | 'charge' | 'boom' | 'damage' | 'lost'

/** What the game needs to know of the screen it flies over, and tells it. */
export interface World {
  /** Breaks whatever is at this point; true if there was something. */
  hit(x: number, y: number): boolean
  /** Breaks everything within `radius` of this point. Returns where each thing was. */
  blast(x: number, y: number, radius: number): { x: number; y: number }[]
  sound(name: Sound): void
  /** Something burst here. `value` is the points it gave; 0 is the rocket being struck. */
  burst(x: number, y: number, value: number): void
}

export interface Controls {
  /** Direction from keys or stick, each -1 to 1. */
  dx: number
  dy: number
  /** Where a finger or the mouse is dragging the rocket to. */
  drag: { x: number; y: number } | null
  fire: boolean
}

export interface Rock { x: number; y: number; vx: number; vy: number; speed: number; radius: number; angle: number; spin: number }
export interface Shot { x: number; y: number; dx: number; dy: number; wrapped: boolean }
export interface Bomb { x: number; y: number; dx: number; dy: number; age: number }

export const LIVES = 3
/** Space kept free at the bottom for the panel with the buttons. */
export const FLOOR = 76
export const RECHARGE = 5
export const FUSE = 0.28
export const WAVE = 0.55
const SHIELD = 2.5
const RELOAD = 0.165
const SHOT_SPEED = 940
export const POINTS = { thing: 100, rock: 250 }

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))

export class Game {
  width = 0
  height = 0
  /** Side of the square the rocket is drawn in. */
  size = 0
  x = 0
  y = 0
  vx = 0
  vy = 0
  /** Where the nose points, in radians; 0 is up. */
  angle = 0
  lives = LIVES
  points = 0
  /** Seconds left during which asteroids do no harm. */
  shield = 0
  /** Seconds until the bomb can be used again. */
  recharge = 0
  rocks: Rock[] = []
  shots: Shot[] = []
  bomb: Bomb | null = null
  private spawnIn = 0.85
  private reload = 0

  constructor(private world: World, private random: () => number = Math.random) {}

  get over() { return this.lives === 0 }
  get speed() { return Math.hypot(this.vx, this.vy) }

  resize(width: number, height: number, size: number) {
    this.width = width
    this.height = height
    this.size = size
    this.keepInside()
  }

  /** Leaves the ground at this point with this speed, as a new game. */
  start(x: number, y: number, vx = 0, vy = 0) {
    Object.assign(this, { x, y, vx, vy, angle: 0, lives: LIVES, points: 0, shield: 0, spawnIn: 0.85, reload: 0 })
    this.clear()
    this.keepInside()
    this.world.sound('launch')
  }

  /** A quick tap on a key may begin and end between two frames: it still moves the rocket. */
  nudge(dx: number, dy: number) {
    if (this.over) return
    this.vx += dx * 110
    this.vy += dy * 110
  }

  stop() { this.vx = this.vy = 0 }

  shoot() {
    if (this.over || this.reload > 0) return
    this.reload = RELOAD
    const dx = Math.sin(this.angle), dy = -Math.cos(this.angle)
    const nose = this.size * 0.31
    this.shots.push({ x: this.x + dx * nose, y: this.y + dy * nose, dx, dy, wrapped: false })
    this.world.sound('shot')
  }

  dropBomb() {
    if (this.over || this.recharge > 0) return
    this.recharge = RECHARGE
    this.bomb = { x: this.x, y: this.y, dx: Math.sin(this.angle), dy: -Math.cos(this.angle), age: 0 }
    this.world.sound('charge')
  }

  /** Moves everything on by `dt` seconds. Returns how far the rocket pushed past the top or bottom. */
  step(dt: number, c: Controls): number {
    if (this.over) return 0
    this.reload = Math.max(0, this.reload - dt)
    const pushed = this.fly(dt, c)
    if (c.fire) this.shoot()
    this.moveBomb(dt)
    this.moveShots(dt)
    this.moveRocks(dt)
    return pushed
  }

  private keepInside() {
    const edge = this.size * 0.4
    this.x = clamp(this.x, edge, Math.max(edge, this.width - edge))
    this.y = clamp(this.y, edge, Math.max(edge, this.height - edge - FLOOR))
  }

  private clear() {
    this.rocks = []
    this.shots = []
    this.bomb = null
    this.recharge = 0
  }

  private fly(dt: number, c: Controls): number {
    const dx = c.drag ? c.drag.x - this.x : c.dx
    const dy = c.drag ? c.drag.y - this.y : c.dy
    const limit = c.drag ? 780 : Math.min(470, this.width * 0.85)
    // Near the finger it slows down, so it settles there without overshooting.
    const scale = limit / Math.max(c.drag ? 55 : 1, Math.hypot(dx, dy))
    const response = 1 - Math.exp(-(c.drag ? 60 : 8) * dt)
    this.vx += (dx * scale - this.vx) * response
    this.vy += (dy * scale - this.vy) * response
    if (this.speed > 5) {
      const turn = Math.atan2(this.vx, -this.vy) - this.angle
      this.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt))
    }
    this.x += this.vx * dt
    this.y += this.vy * dt
    const wanted = this.y
    this.keepInside()
    return dy ? wanted - this.y : 0
  }

  private moveBomb(dt: number) {
    this.recharge = Math.max(0, this.recharge - dt)
    const b = this.bomb
    if (!b) return
    const charging = b.age < FUSE
    b.age += dt
    if (charging) {
      b.x = clamp(b.x + b.dx * dt * 320, 14, this.width - 14)
      b.y = clamp(b.y + b.dy * dt * 320, 14, this.height - 14)
      if (b.age >= FUSE) this.detonate(b)
    }
    if (b.age >= FUSE + WAVE) this.bomb = null
  }

  private detonate(b: Bomb) {
    this.world.sound('boom')
    while (this.rocks.length) this.shatter(this.rocks.length - 1)
    this.spawnIn = 2
    // The wave clears the sky, but only what is near breaks.
    for (const at of this.world.blast(b.x, b.y, Math.min(240, this.width * 0.47))) this.score(at.x, at.y, POINTS.thing)
  }

  private score(x: number, y: number, value: number) {
    this.points += value
    this.world.burst(x, y, value)
  }

  private shatter(index: number) {
    const [rock] = this.rocks.splice(index, 1)
    this.score(rock.x, rock.y, POINTS.rock)
  }

  private moveShots(dt: number) {
    // In short steps, so that a slow frame does not let a shot jump over a line of text.
    const distance = SHOT_SPEED * dt
    const steps = Math.max(1, Math.ceil(distance / 8))
    this.shots = this.shots.filter(shot => {
      for (let i = 0; i < steps; i++) {
        shot.x += shot.dx * distance / steps
        shot.y += shot.dy * distance / steps
        if (shot.x < 0 || shot.y < 0 || shot.x >= this.width || shot.y >= this.height) {
          // Out at one side, in at the other, once.
          if (shot.wrapped) return false
          shot.wrapped = true
          shot.x = (shot.x + this.width) % this.width
          shot.y = (shot.y + this.height) % this.height
        }
        const rock = this.rocks.findIndex(r => Math.hypot(shot.x - r.x, shot.y - r.y) <= r.radius + 3)
        if (rock >= 0) {
          this.shatter(rock)
          this.world.sound('rock')
          return false
        }
        if (this.world.hit(shot.x, shot.y)) {
          this.score(shot.x, shot.y, POINTS.thing)
          this.world.sound('hit')
          return false
        }
      }
      return true
    })
  }

  private spawn() {
    const narrow = this.width < 600
    // From the side away from the rocket, also when it hugs an edge.
    const left = this.x > this.width * 0.7 || (this.x > this.width * 0.3 && this.random() < 0.5)
    const radius = this.size * (0.21 + this.random() * 0.1)
    const speed = (narrow ? 66 : 98) + this.random() * 30
    this.rocks.push({
      x: left ? -radius : this.width + radius,
      y: (this.height - FLOOR) * (0.12 + this.random() * 0.76),
      vx: left ? speed : -speed, vy: 0, speed, radius,
      angle: this.random() * 6, spin: (left ? 1 : -1) * (0.5 + this.random()),
    })
  }

  private moveRocks(dt: number) {
    this.shield = Math.max(0, this.shield - dt)
    this.spawnIn -= dt
    if (this.spawnIn <= 0 && this.rocks.length < (this.width < 600 ? 3 : 5)) {
      this.spawn()
      this.spawnIn = 2.4 + this.random() * 0.9
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i]
      const dx = this.x - r.x, dy = this.y - r.y
      const distance = Math.hypot(dx, dy)
      if (distance < r.radius + this.size * 0.15) {
        if (this.bomb) { this.shatter(i); continue }
        this.rocks.splice(i, 1)
        if (this.shield > 0) continue
        this.lives--
        this.world.burst(this.x, this.y, 0)
        this.world.sound(this.lives ? 'damage' : 'lost')
        if (!this.lives) { this.stop(); this.clear(); return }
        this.shield = SHIELD
        continue
      }
      // They turn slowly: a sharp change of course shakes them off.
      const turn = 1 - Math.exp(-1.5 * dt)
      r.vx += (dx / distance * r.speed - r.vx) * turn
      r.vy += (dy / distance * r.speed - r.vy) * turn
      r.x += r.vx * dt
      r.y += r.vy * dt
      r.angle += r.spin * dt
    }
  }
}
