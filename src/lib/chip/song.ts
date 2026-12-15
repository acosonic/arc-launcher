// "Liftoff", the tune of the launcher. Written for this app, in the manner
// of home-computer music of the 1980s: three voices and a noise channel.
//
// Sixteen bars that loop. A bar is sixteen steps; a lead note is
// [step, note, length in steps].

export type Hit = [number, string, number]

export interface Bar {
  /** Notes of the chord, cycled quickly by the arpeggio voice. */
  chord: [string, string, string]
  /** Root for the bass, which bounces between it and its octave. */
  bass: string
  lead?: Hit[]
  /** A fill on the noise channel in the last quarter of the bar. */
  fill?: boolean
}

export const BPM = 126
export const STEPS = 16

const AM: Pick<Bar, 'chord' | 'bass'> = { chord: ['A3', 'C4', 'E4'], bass: 'A1' }
const F: Pick<Bar, 'chord' | 'bass'> = { chord: ['A3', 'C4', 'F4'], bass: 'F1' }
const C: Pick<Bar, 'chord' | 'bass'> = { chord: ['G3', 'C4', 'E4'], bass: 'C2' }
const G: Pick<Bar, 'chord' | 'bass'> = { chord: ['G3', 'B3', 'D4'], bass: 'G1' }
const E: Pick<Bar, 'chord' | 'bass'> = { chord: ['G#3', 'B3', 'E4'], bass: 'E1' }

export const SONG: Bar[] = [
  // Intro: bass, arpeggio and drums only.
  { ...AM }, { ...F }, { ...C }, { ...G, fill: true },
  // The tune.
  { ...AM, lead: [[0, 'E5', 3], [3, 'A5', 3], [6, 'G5', 2], [8, 'E5', 4], [12, 'C5', 2], [14, 'D5', 2]] },
  { ...F, lead: [[0, 'C5', 3], [3, 'F5', 3], [6, 'E5', 2], [8, 'C5', 4], [12, 'A4', 4]] },
  { ...C, lead: [[0, 'E5', 3], [3, 'G5', 3], [6, 'E5', 2], [8, 'C5', 2], [10, 'D5', 2], [12, 'E5', 4]] },
  { ...G, lead: [[0, 'D5', 6], [6, 'B4', 2], [8, 'D5', 2], [10, 'G5', 2], [12, 'F5', 2], [14, 'D5', 2]] },
  { ...AM, lead: [[0, 'E5', 3], [3, 'A5', 3], [6, 'C6', 2], [8, 'B5', 2], [10, 'A5', 2], [12, 'G5', 2], [14, 'E5', 2]] },
  { ...F, lead: [[0, 'F5', 3], [3, 'A5', 3], [6, 'C6', 2], [8, 'A5', 4], [12, 'F5', 4]] },
  { ...G, lead: [[0, 'G5', 2], [2, 'B5', 2], [4, 'D6', 4], [8, 'B5', 2], [10, 'G5', 2], [12, 'D5', 4]] },
  { ...E, lead: [[0, 'E5', 4], [4, 'G#5', 4], [8, 'B5', 4], [12, 'E6', 4]], fill: true },
  // Answer: a slower line an octave down, then back to the top.
  { ...AM, lead: [[0, 'A4', 6], [6, 'C5', 2], [8, 'E5', 8]] },
  { ...F, lead: [[0, 'F4', 6], [6, 'A4', 2], [8, 'C5', 8]] },
  { ...C, lead: [[0, 'G4', 6], [6, 'C5', 2], [8, 'E5', 4], [12, 'G5', 4]] },
  { ...E, lead: [[0, 'G#4', 4], [4, 'B4', 4], [8, 'E5', 4], [12, 'B4', 2], [14, 'G#4', 2]], fill: true },
]

const SEMITONE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }

/** Frequency in Hz of a note such as "A4" (440) or "G#3". */
export function freq(note: string): number {
  const m = /^([A-G]#?)(-?\d)$/.exec(note)
  if (!m) throw new Error(`Not a note: ${note}`)
  const midi = SEMITONE[m[1]] + (Number(m[2]) + 1) * 12
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/** Seconds one step lasts. */
export const stepSeconds = () => 60 / BPM / 4
/** Seconds one bar lasts. */
export const barSeconds = () => stepSeconds() * STEPS
