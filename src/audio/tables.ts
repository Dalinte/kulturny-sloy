import type { Era, Material } from '../core/types.ts'
import type { Timbre } from './engine.ts'

// Таблицы звука: лад, инструменты, материалы, эпохи. Лад и темп у всей игры общие, поэтому счёт всегда попадает в музыку.

/** Ре миксолидийский: светлый и немного древний. */
export const MODE = [0, 2, 4, 5, 7, 9, 10] as const
export const ROOT = 293.66
/** Четверть в секундах. */
export const BEAT = 60 / 66

/** Ступень лада в частоту. 0 это ре первой октавы, 7 на октаву выше. */
export function pitch(step: number, root = ROOT): number {
  const octave = Math.floor(step / 7)
  return root * 2 ** ((octave * 12 + MODE[step - octave * 7]!) / 12)
}

const TIMBRES = {
  flute: { wave: [1, 0.2, 0.09, 0.03], attack: 0.07, decay: 0.25, hold: true, breath: 0.35, vibrato: 13 },
  aulos: { wave: [0.8, 0.5, 0.9, 0.35, 0.5, 0.2, 0.22, 0.1], attack: 0.05, decay: 0.2, hold: true, bright: [2.6, 3.4], vibrato: 15 },
  kithara: { wave: [1, 0.5, 0.24, 0.16, 0.08, 0.05], attack: 0.004, decay: 2.2, bright: [6, 1.3] },
  lute: { wave: [1, 0.7, 0.48, 0.3, 0.24, 0.15, 0.12, 0.08], attack: 0.003, decay: 1.9, bright: [8, 1.6], twin: 6 },
  bell: { partials: [[0.5, 0.4, 1], [1, 1, 0.8], [1.25, 0.28, 0.6], [1.5, 0.2, 0.5], [2, 0.5, 0.4], [2.67, 0.18, 0.25], [4.1, 0.1, 0.12]], attack: 0.004, decay: 4 },
  horn: { wave: [1, 0.75, 0.55, 0.36, 0.22, 0.14, 0.08, 0.05], attack: 0.09, decay: 0.3, hold: true, bright: [1.4, 3.6], vibrato: 5, twin: 5 },
  bellows: { wave: [1, 0.35, 0.5, 0.2, 0.28, 0.1, 0.12, 0.05], attack: 0.4, decay: 0.6, hold: true, bright: [3, 4], twin: 9, tremolo: 0.12 },
  vibes: { partials: [[1, 1, 1], [4, 0.2, 0.35], [10, 0.05, 0.08]], attack: 0.003, decay: 3.2, tremolo: 0.28 },
  haze: { wave: [1, 0.5, 0.33, 0.25, 0.2, 0.16, 0.14], attack: 1.1, decay: 1.8, hold: true, bright: [1.6, 2.6], twin: 14 },
  hum: { wave: [1, 0.5, 0.22, 0.1], attack: 0.8, decay: 1.2, hold: true, bright: [3, 3], twin: 7 },
  choir: { wave: [1, 0.8, 0.7, 0.6, 0.5, 0.42, 0.36, 0.3, 0.26, 0.22, 0.18, 0.15], attack: 0.3, decay: 1.2, hold: true, formants: [[620, 4, 1], [1080, 7, 0.6], [2650, 9, 0.22]], twin: 15, vibrato: 17 },
  mallet: { partials: [[1, 1, 1], [3.93, 0.22, 0.25], [9.2, 0.05, 0.1]], attack: 0.002, decay: 1.1 },
  chime: { partials: [[1, 1, 1], [2.76, 0.3, 0.5], [5.4, 0.12, 0.25]], attack: 0.002, decay: 1.5 },
  /** Глухой удар кожи или земли: звучит со съезжающей вниз высотой. */
  skin: { partials: [[1, 1, 1], [1.6, 0.35, 0.5], [2.3, 0.15, 0.3]], attack: 0.003, decay: 0.45 },
  /** Низкий тревожный тон: призвуки слышны и на маленьких колонках. */
  dread: { wave: [1, 0.6, 0.5, 0.25, 0.12], attack: 1.2, decay: 1.6, hold: true },
  /** Глухое сердце последнего поколения. */
  heart: { wave: [1, 0.35, 0.15], attack: 0.004, decay: 0.45 },
} satisfies Record<string, Timbre>
export type Instrument = keyof typeof TIMBRES
export const T: Record<Instrument, Timbre> = TIMBRES

/** Стук по материалу: что звенит и какой щелчок у удара. */
export const KNOCK: Record<Material, { body: Timbre; freq: number; gain: number; click: number; snap: number }> = {
  wood: { body: { partials: [[1, 1, 1], [2.6, 0.5, 0.5], [5.1, 0.2, 0.25]], attack: 0.001, decay: 0.24 }, freq: 220, gain: 0.75, click: 1600, snap: 0.3 },
  clay: { body: { partials: [[1, 1, 1], [2.2, 0.35, 0.5], [3.6, 0.2, 0.3]], attack: 0.003, decay: 0.32 }, freq: 330, gain: 0.7, click: 800, snap: 0.24 },
  stone: { body: { partials: [[1, 0.8, 1], [2.9, 0.6, 0.6], [5.4, 0.3, 0.3]], attack: 0.001, decay: 0.22 }, freq: 440, gain: 1.2, click: 2600, snap: 0.7 },
  metal: { body: { partials: [[1, 0.8, 1], [2.76, 0.55, 0.6], [5.4, 0.35, 0.35], [8.9, 0.12, 0.15]], attack: 0.001, decay: 1.4 }, freq: 587, gain: 0.34, click: 4600, snap: 0.26 },
  bone: { body: { partials: [[1, 1, 1], [2.7, 0.45, 0.5], [6, 0.15, 0.2]], attack: 0.001, decay: 0.26 }, freq: 880, gain: 0.85, click: 3200, snap: 0.3 },
  gold: { body: { partials: [[1, 1, 1], [2, 0.5, 0.8], [3.01, 0.35, 0.5], [4.2, 0.2, 0.3]], attack: 0.002, decay: 1.8 }, freq: 1174.7, gain: 0.24, click: 5200, snap: 0.12 },
}

export type Hit = 'frame' | 'edge' | 'rattle' | 'zill' | 'tick' | 'puff' | 'pulse'
type Part = { with: Instrument; octave: number; gain: number }
/** Чем играет эпоха. pluck: какие ступени аккорда берёт сопровождение, по восьмым, null это пауза. beats: удар, доля такта, громкость. */
export interface EraSound {
  lead: Part
  pluck?: Part & { steps: readonly (number | null)[] }
  pad?: Part & { steps: readonly number[] }
  /** Нота в начале такта. */
  toll?: Part & { every: number }
  beats: readonly (readonly [Hit, number, number])[]
  /** Общая громкость эпохи, чтобы переход не прыгал. */
  mix: number
  /** Голос счёта. */
  score: Instrument
}
export const ERA: Record<Era, EraSound> = {
  1: {
    lead: { with: 'flute', octave: 1, gain: 0.13 }, pad: { with: 'hum', octave: -1, gain: 0.05, steps: [0, 4] },
    beats: [['frame', 0, 0.34], ['edge', 1.5, 0.1], ['frame', 2, 0.2], ['edge', 3, 0.12], ['rattle', 3.5, 0.05]], mix: 0.85, score: 'mallet',
  },
  2: {
    lead: { with: 'aulos', octave: 0, gain: 0.07 }, pluck: { with: 'kithara', octave: -1, gain: 0.12, steps: [0, 4, 7, null, 2, 4, 7, null] }, pad: { with: 'hum', octave: -1, gain: 0.025, steps: [0] },
    beats: [['zill', 2, 0.035], ['frame', 0, 0.14]], mix: 1.8, score: 'kithara',
  },
  3: {
    lead: { with: 'lute', octave: 0, gain: 0.15 }, pluck: { with: 'lute', octave: -1, gain: 0.075, steps: [0, null, 4, null, 7, null, 4, 2] }, toll: { with: 'bell', octave: 0, gain: 0.05, every: 2 }, pad: { with: 'hum', octave: -1, gain: 0.03, steps: [0, 4] },
    beats: [], mix: 2.2, score: 'bell',
  },
  4: {
    lead: { with: 'horn', octave: 0, gain: 0.07 }, pad: { with: 'bellows', octave: -1, gain: 0.032, steps: [0, 2, 4] }, pluck: { with: 'mallet', octave: 1, gain: 0.025, steps: [0, null, 4, null, 2, null, 4, null] },
    beats: [['puff', 0, 0.05], ['tick', 1, 0.05], ['puff', 2, 0.035], ['tick', 3, 0.05]], mix: 2.3, score: 'chime',
  },
  5: {
    lead: { with: 'vibes', octave: 1, gain: 0.1 }, pad: { with: 'haze', octave: -1, gain: 0.03, steps: [0, 4, 8] }, toll: { with: 'hum', octave: -2, gain: 0.07, every: 1 },
    beats: [['pulse', 0, 0.12], ['tick', 1.5, 0.025], ['pulse', 2.5, 0.07], ['tick', 3, 0.03]], mix: 1.5, score: 'vibes',
  },
}

/** Мелодия: ступень и длина в долях, null это пауза. Одна на все эпохи. */
type Bar = readonly (readonly [number | null, number])[]
export interface Section { chords: readonly number[]; tune: readonly Bar[] }
const THEME: Section = {
  chords: [0, 6, 3, 0, 5, 6, 3, 0],
  tune: [
    [[4, 1.5], [5, 0.5], [4, 1], [2, 1]], [[3, 1.5], [2, 0.5], [1, 2]], [[3, 1], [4, 1], [5, 1.5], [4, 0.5]], [[4, 3], [null, 1]],
    [[5, 1.5], [6, 0.5], [5, 1], [4, 1]], [[6, 1.5], [5, 0.5], [4, 1], [3, 1]], [[5, 1], [3, 1], [1, 1], [2, 1]], [[0, 3], [null, 1]],
  ],
}
const ANSWER: Section = {
  chords: [3, 0, 1, 6, 3, 0, 6, 0],
  tune: [
    [[5, 2], [7, 2]], [[8, 1], [7, 1], [4, 2]], [[5, 1], [4, 0.5], [3, 0.5], [1, 2]], [[3, 3], [null, 1]],
    [[5, 2], [7, 1], [8, 1]], [[9, 1.5], [8, 0.5], [7, 2]], [[6, 1], [4, 1], [3, 1], [1, 1]], [[2, 2], [0, 1], [null, 1]],
  ],
}
/** Мелодия молчит: уху нужен отдых. */
const REST: Section = { chords: [0, 3, 6, 0], tune: [] }
export const FORM: readonly Section[] = [THEME, REST, ANSWER]
/** Тактов в круге музыки. Делится на пять: в музее каждой эпохе достаётся по четыре такта. */
export const ROUND = FORM.reduce((n, x) => n + x.chords.length, 0)
/** Первая фраза темы: по ней финал узнаёт эпохи. */
export const MOTIF = [4, 5, 4, 2] as const

