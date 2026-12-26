import type { Era } from '../core/types.ts'
import { LOOP_RATE, Sound } from './engine.ts'
import { BEAT, ERA, FORM, type Hit, pitch, ROUND, T } from './tables.ts'

export const BAR = BEAT * 4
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

/** Ноты такта. Эпохи звучат на одном ладу и темпе, поэтому меняются внахлёст, а не обрывом. */
export class Score {
  private readonly weight: Record<Era, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  private fresh = true
  private readonly s: Sound
  constructor(s: Sound) { this.s = s }
  restart() { this.fresh = true }

  write(bar: number, at: number, scene: Scene) {
    let n = bar % ROUND, part = 0
    while (n >= FORM[part]!.chords.length) n -= FORM[part++]!.chords.length
    const section = FORM[part]!, target: Era = scene === 'museum' ? ERAS[Math.floor((bar % ROUND) / 4)]! : scene
    for (const era of ERAS) {
      // Новая эпоха вступает за три такта, старая за три такта уходит.
      const w = (this.weight[era] = this.fresh ? (era === target ? 1 : 0) : Math.max(0, Math.min(1, this.weight[era] + (era === target ? 0.34 : -0.34))))
      if (w > 0.01) this.era(era, bar, at, w ** 0.7 * ERA[era].mix * (scene === 'museum' ? 0.85 : 1), section.chords[n]!, section.tune[n])
    }
    this.fresh = false
  }

  private era(era: Era, bar: number, at: number, k: number, chord: number, tune: (typeof FORM)[number]['tune'][number] | undefined) {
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
    if (x.toll && bar % x.toll.every === 0) s.tone(T[x.toll.with], pitch(root + x.toll.octave * 7), { at, dur: BAR * 0.8, gain: x.toll.gain * k, pan: -0.3 })
    for (const [hit, beat, gain] of x.beats) HITS[hit](s, at + beat * BEAT + late(), gain * k)
  }
}

// ───────── Петля ─────────

/** Петля начинается чуть раньше первой доли: шов приходится на хвосты, а не на удар. */
const LEAD = 0.08
const SEAM = 0.05
/** Такты перед петлёй: их хвосты звучат в её начале. */
const RUN_UP = 2
const START = RUN_UP * BAR - LEAD, END = START + ROUND * BAR

/**
 * Свести круг музыки в буфер. Считает поток браузера, ноты добавляются по такту.
 * Музыка вся ниже 12 кГц, поэтому хватает половинной частоты: это вдвое меньше памяти и счёта.
 * alive отвечает нет, когда петля больше не нужна: сведение бросают на полпути.
 */
export async function bake(scene: Scene, alive: () => boolean = () => true): Promise<AudioBuffer | null> {
  const rate = LOOP_RATE, ctx = new OfflineAudioContext(2, Math.ceil((END + SEAM) * rate) + 1, rate), s = new Sound(ctx, true), score = new Score(s)
  const write = (i: number) => s.into('music', 1, () => score.write((i + ROUND - RUN_UP) % ROUND, i * BAR - s.now, scene))
  return new Promise((done, fail) => {
    write(0)
    for (let i = 1; i < ROUND + RUN_UP; i++) void ctx.suspend(i * BAR - 0.2).then(() => {
      if (!alive()) return done(null)
      write(i)
      void ctx.resume()
    })
    ctx.startRendering().then((buffer) => {
      // Конец петли перетекает в её начало: щелчка на шве нет.
      const from = Math.round(START * rate), to = Math.round(END * rate), n = Math.round(SEAM * rate)
      for (let c = 0; c < 2; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < n; i++) { const k = i / n; d[from + i] = d[from + i]! * k + d[to + i]! * (1 - k) } }
      done(buffer)
    }, fail)
  })
}

/**
 * Тихая музыка. Обычно крутится готовая петля, и процессор почти свободен.
 * Пока петля сводится, те же такты играют живые голоса, потом петля подхватывает их на границе такта.
 */
export class Music {
  scene: Scene = 'museum'
  /** 0 спокойно, 1 предпоследнее поколение эпохи, 2 последнее. */
  tension: 0 | 1 | 2 = 0
  /** Не больше двух: та, что звучит, и новая или прошлая. */
  readonly loops = new Map<Scene, AudioBuffer>()
  private deck: { scene: Scene; src: AudioBufferSourceNode; gain: AudioParam } | null = null
  private playing = false
  private next = 0
  private bar = 0
  private busy: Scene | null = null
  /** До этого момента прошлая петля ещё уходит. */
  private fading = 0
  private readonly score: Score
  private readonly s: Sound
  constructor(s: Sound) { this.s = s; this.score = new Score(s) }

  /** Вступить через delay секунд. Если музыка уже идёт, ничего не меняется. */
  play(delay = 0.3) {
    if (this.playing) return
    this.playing = true
    this.s.cut('music'); this.s.cut('loop')
    this.s.dim(1, 0.1)
    this.next = this.s.now + delay
    this.bar = 0
    this.score.restart()
  }
  hush(seconds = 1) {
    if (!this.playing) return
    this.playing = false
    this.s.cut('music', seconds); this.s.cut('loop', seconds)
    // Источник гаснет раньше, чем шину отключат: иначе браузер держал бы петлю в памяти.
    this.deck?.src.stop(this.s.now + seconds * 1.8)
    this.deck = null
  }

  /** Спланировать такты, которые начнутся раньше until. */
  pump(until = this.s.now + 0.5) {
    if (!this.playing) return
    this.prepare()
    // Ползунок стоял на нуле: такты прошли без нас, а петля крутилась дальше.
    while (this.next < this.s.now - 0.2) { this.next += BAR; this.bar++ }
    for (; this.next < until; this.next += BAR) this.step(this.next, this.bar++)
  }

  private step(at: number, bar: number) {
    const { s, scene } = this, buffer = this.loops.get(scene), late = at - s.now
    if (buffer && this.deck?.scene !== scene) {
      const old = this.deck, from = Math.max(s.now, at - LEAD), deck = s.spin(buffer, from, START + (bar % ROUND) * BAR, START, END), fade = old ? BAR * 3 : SEAM
      deck.gain.setValueAtTime(0, from); deck.gain.linearRampToValueAtTime(1, from + fade)
      if (old) { old.gain.setValueAtTime(1, from); old.gain.linearRampToValueAtTime(0, from + fade); old.src.stop(from + fade); this.fading = from + fade }
      else s.cut('music', SEAM, from)
      this.deck = { scene, ...deck }
    }
    if (!this.deck) s.into('music', 1, () => this.score.write(bar, late, scene))
    if (this.tension) s.into('loop', 1, () => this.dread(late))
  }

  /** Начать сводить петлю, если её ещё нет. */
  private prepare() {
    const { scene } = this
    if (this.busy === scene || this.loops.has(scene) || this.s.now < this.fading) return
    for (const k of this.loops.keys()) if (k !== this.deck?.scene) this.loops.delete(k)
    this.busy = scene
    const free = () => { if (this.busy === scene) this.busy = null }
    bake(scene, () => this.busy === scene).then((b) => { if (b && this.busy === scene) this.loops.set(scene, b); free() }, free)
  }

  /** Тревога снизу: малая секунда к основному тону и глухое сердце. */
  private dread(at: number) {
    const { s } = this, k = this.tension === 2 ? 1 : 0.55
    s.tone(T.dread, 73.4, { at, dur: BAR * 0.9, gain: 0.07 * k })
    s.tone(T.dread, 77.8, { at: at + 0.2, dur: BAR * 0.85, gain: 0.05 * k })
    if (this.tension === 2) for (const b of [0, 0.4, 2, 2.4]) s.tone(T.heart, 62, { at: at + b * BEAT, gain: b % 1 ? 0.12 : 0.2, bend: -4 })
  }
}
