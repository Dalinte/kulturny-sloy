import type { Era } from '../core/types.ts'
import type { Sound } from './engine.ts'
import { BEAT, ERA, FORM, type Hit, pitch, T } from './tables.ts'

const BAR = BEAT * 4
const ERAS = [1, 2, 3, 4, 5] as const
/** Музей помнит все эпохи: тема переходит от одной к другой. */
export type Scene = Era | 'museum'

/** Удары сопровождения. */
const HITS: Record<Hit, (s: Sound, at: number, gain: number) => void> = {
  frame: (s, at, gain) => { s.tone(T.skin, 98, { at, gain, bend: -3, decay: 1.3 }); s.hiss({ at, freq: 500, gain: gain * 0.35, len: 0.05 }) },
  edge: (s, at, gain) => { s.tone(T.skin, 235, { at, gain, bend: -1, decay: 0.35, pan: 0.15 }); s.hiss({ at, freq: 1700, gain: gain * 0.6, len: 0.04, pan: 0.15 }) },
  rattle: (s, at, gain) => { for (const [d, k] of [[0, 1], [0.06, 0.5], [0.13, 0.7]] as const) s.hiss({ at: at + d, freq: 5200, q: 2, gain: gain * k, len: 0.07, pan: -0.3 }) },
  zill: (s, at, gain) => s.tone(T.chime, 2349, { at, gain, decay: 0.9, pan: 0.35 }),
  tick: (s, at, gain) => { s.tone(T.mallet, 880, { at, gain, decay: 0.12, pan: 0.3 }); s.hiss({ at, freq: 3600, q: 2, gain: gain * 0.6, len: 0.025, pan: 0.3 }) },
  puff: (s, at, gain) => s.hiss({ at, freq: [[0, 900], [0.35, 380]], q: 0.8, gain: [[0, 0], [0.06, gain], [0.4, 0]], pan: -0.25 }),
  pulse: (s, at, gain) => s.tone(T.skin, 73.4, { at, gain, bend: -1, decay: 1.4 }),
}

/** Тихая музыка по тактам. Эпохи звучат на одном ладу и темпе, поэтому меняются внахлёст, а не обрывом. */
export class Music {
  scene: Scene = 'museum'
  /** 0 спокойно, 1 предпоследнее поколение эпохи, 2 последнее. */
  tension: 0 | 1 | 2 = 0
  private playing = false
  private next = 0
  private bar = 0
  private pass = 0
  private readonly weight: Record<Era, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  private readonly s: Sound
  constructor(s: Sound) { this.s = s }

  /** Вступить через delay секунд. Если музыка уже идёт, ничего не меняется. */
  play(delay = 0.3) {
    if (this.playing) return
    this.playing = true
    this.s.cut('music')
    this.s.dim(1, 0.1)
    this.next = this.s.now + delay
    this.bar = 0
    for (const e of ERAS) this.weight[e] = 0
  }
  hush(seconds = 1) { if (this.playing) { this.playing = false; this.s.cut('music', seconds) } }

  /** Спланировать такты, которые начнутся раньше until. */
  pump(until = this.s.now + 0.5) {
    if (!this.playing) return
    // После скрытой вкладки или долгой паузы не догоняем пропущенное.
    if (this.next < this.s.now - 0.2) this.next = this.s.now + 0.05
    while (this.next < until) { this.s.into('music', 1, () => this.write(this.next - this.s.now)); this.next += BAR }
  }

  private write(at: number) {
    let n = this.bar++, part = 0
    while (n >= FORM[part]!.chords.length) { n -= FORM[part]!.chords.length; part = (part + 1) % FORM.length; if (!part) this.pass++ }
    const section = FORM[part]!, chord = section.chords[n]!, tune = section.tune[n], start = this.bar === 1
    const target: Era = this.scene === 'museum' ? ERAS[Math.floor((this.bar - 1) / 4) % 5]! : this.scene
    for (const era of ERAS) {
      // Новая эпоха вступает за три такта, старая за три такта уходит.
      const w = (this.weight[era] = start ? (era === target ? 1 : 0) : Math.max(0, Math.min(1, this.weight[era] + (era === target ? 0.34 : -0.34))))
      if (w > 0.01) this.era(era, at, w ** 0.7 * ERA[era].mix * (this.scene === 'museum' ? 0.85 : 1), chord, tune)
    }
    if (this.tension) this.dread(at)
  }

  private era(era: Era, at: number, k: number, chord: number, tune: (typeof FORM)[number]['tune'][number] | undefined) {
    const { s } = this, x = ERA[era], late = () => Math.random() * 0.014
    if (tune) {
      let beat = 0
      for (const [step, beats] of tune) {
        if (step !== null) s.tone(T[x.lead.with], pitch(step + x.lead.octave * 7), { at: at + beat * BEAT + late(), dur: beats * BEAT * 0.86, gain: x.lead.gain * k * (beat ? 0.88 : 1) * (0.92 + Math.random() * 0.16), pan: -0.12 })
        beat += beats
      }
    }
    const root = chord > 4 ? chord - 7 : chord
    // Без мелодии сопровождение немного выходит вперёд.
    x.pluck?.steps.forEach((step, i) => { if (step !== null) s.tone(T[x.pluck!.with], pitch(root + step + x.pluck!.octave * 7), { at: at + i * BEAT / 2 + late(), gain: x.pluck!.gain * k * (i % 4 ? 0.75 : 1) * (tune ? 1 : 1.25), pan: 0.22 }) })
    x.pad?.steps.forEach((step, i) => s.tone(T[x.pad!.with], pitch(root + step + x.pad!.octave * 7), { at, dur: BAR * 0.8, gain: x.pad!.gain * k, pan: (i - 1) * 0.3 }))
    if (x.toll && (this.bar - 1) % x.toll.every === 0) s.tone(T[x.toll.with], pitch(root + x.toll.octave * 7), { at, dur: BAR * 0.8, gain: x.toll.gain * k, pan: -0.3 })
    for (const [hit, beat, gain] of x.beats) HITS[hit](s, at + beat * BEAT + late(), gain * k)
  }

  /** Тревога снизу: малая секунда к основному тону и глухое сердце. */
  private dread(at: number) {
    const { s } = this, k = this.tension === 2 ? 1 : 0.55
    s.tone(T.dread, 73.4, { at, dur: BAR * 0.9, gain: 0.07 * k })
    s.tone(T.dread, 77.8, { at: at + 0.2, dur: BAR * 0.85, gain: 0.05 * k })
    if (this.tension === 2) for (const b of [0, 0.4, 2, 2.4]) s.tone(T.skin, 62, { at: at + b * BEAT, gain: b % 1 ? 0.12 : 0.2, bend: -4 })
  }
}
