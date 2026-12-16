// The secret ways into the game.

/** Watches a stream of inputs for one sequence. */
export class Sequence {
  private recent: string[] = []
  constructor(private wanted: string[]) {}

  /** Takes the next input; true when it completes the sequence. */
  next(input: string): boolean {
    this.recent = [...this.recent, input].slice(-this.wanted.length)
    if (this.recent.length < this.wanted.length || this.recent.some((v, i) => v !== this.wanted[i])) return false
    this.recent = []
    return true
  }

  /** Whether the last `n` inputs are the first `n` of the sequence. */
  begun(n: number): boolean {
    return this.recent.length >= n && this.recent.slice(-n).every((v, i) => v === this.wanted[i])
  }
}

export const WORD = [...'launch']
export const KONAMI = ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right', 'b', 'a']

/** Counts taps that follow each other quickly. */
export class Taps {
  private count = 0
  private last = -Infinity
  constructor(private needed = 5, private gap = 700) {}

  tap(now: number): boolean {
    this.count = now - this.last <= this.gap ? this.count + 1 : 1
    this.last = now
    if (this.count < this.needed) return false
    this.count = 0
    return true
  }
}
