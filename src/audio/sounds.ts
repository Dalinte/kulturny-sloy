import { BUILDINGS } from '../content/index.ts'
import type { DoomId, Era, GameEvent, Material } from '../core/types.ts'
import type { Sound } from './engine.ts'
import { ERA, KNOCK, MOTIF, pitch, T } from './tables.ts'

type Kind = GameEvent['type']
type Of<K extends Kind> = Extract<GameEvent, { type: K }>
const MATERIAL = new Map(BUILDINGS.map((b) => [b.id, b.material]))
const pick = (a: number, b: number) => a + Math.random() * (b - a)

/** Удар по материалу. */
function knock(s: Sound, m: Material, o: { at?: number; gain?: number; pitch?: number; pan?: number; dull?: boolean } = {}) {
  const k = KNOCK[m], at = o.at ?? 0, gain = o.gain ?? 1
  s.tone(k.body, k.freq * (o.pitch ?? 1) * pick(0.98, 1.02), { at, gain: k.gain * gain, pan: o.pan, decay: o.dull ? 0.5 : 1 })
  s.hiss({ at, freq: o.dull ? k.click * 0.4 : k.click, q: 0.9, gain: k.snap * gain, len: 0.045, pan: o.pan })
}
/** Тяжесть: предмет встал на землю. */
const thud = (s: Sound, at = 0, gain = 0.4, freq = 92) => { s.tone(T.skin, freq, { at, gain, bend: -5, decay: 0.8 }); s.hiss({ color: 'brown', type: 'lowpass', freq: 420, at, gain: gain * 0.5, len: 0.16 }) }
/** Аккорд перебором: ступени лада. */
const chord = (s: Sound, t: keyof typeof T, steps: readonly number[], o: { at?: number; gap?: number; gain?: number; dur?: number; decay?: number } = {}) =>
  steps.forEach((step, i) => s.tone(T[t], pitch(step), { at: (o.at ?? 0) + i * (o.gap ?? 0), gain: o.gain ?? 0.1, dur: o.dur, decay: o.decay, pan: (i / Math.max(1, steps.length - 1) - 0.5) * 0.5, must: true }))
const rubble = (s: Sound, at: number, len: number, gain: number, freq = 700, pan = 0) => { s.hiss({ color: 'crackle', freq, q: 0.6, at, gain: [[0, gain * 3], [len * 0.4, gain * 1.6], [len, 0]], rate: 0.7, pan }); s.hiss({ color: 'brown', type: 'lowpass', freq: 500, at, gain: [[0, gain], [len, 0]], pan }) }
const coin = (s: Sound, at: number, gain = 0.16, up = 0) => { const f = 2093 * 2 ** (up / 12) * pick(0.985, 1.015); s.tone(T.chime, f, { at, gain: gain * 0.6, decay: 0.25 }); s.tone(T.chime, f * 1.335, { at: at + 0.045, gain, decay: 0.4 }) }
const scrape = (s: Sound, at: number, len: number, gain: number, pan = 0) => { s.hiss({ freq: [[0, 700], [len * 0.6, 1900], [len, 900]], q: 0.8, at, gain: [[0, 0], [len * 0.3, gain], [len * 0.7, gain * 0.6], [len, 0]], pan }); s.hiss({ color: 'crackle', freq: 1500, q: 0.5, at, gain: [[0, 0], [len * 0.4, gain * 4], [len, 0]], pan }) }

// ───────── Катастрофы ─────────
// Удар приходит через 2.4 секунды после начала, осадок слоя обрывает хвост. k сжимает время при скорости ×2 и ×4.

const DOOMS: Record<DoomId, (s: Sound, k: number) => void> = {
  fire(s, k) {
    s.hiss({ color: 'crackle', type: 'highpass', freq: 900, gain: [[0, 0], [0.7 * k, 1], [2.4 * k, 2.6], [4 * k, 1.8], [5.4 * k, 0]], pan: -0.25, must: true })
    s.hiss({ color: 'crackle', freq: 480, q: 0.7, rate: 0.6, gain: [[0, 0], [1.2 * k, 1.4], [2.6 * k, 3], [5.2 * k, 0]], pan: 0.3, must: true })
    s.hiss({ color: 'brown', type: 'lowpass', freq: [[0, 180], [2.4 * k, 1100], [5.4 * k, 260]], gain: [[0, 0], [1.4 * k, 0.3], [2.5 * k, 0.6], [3.8 * k, 0.4], [5.4 * k, 0]], must: true })
    for (const [at, gain] of [[0, 0.2], [2.25, 0.4]] as const) s.hiss({ freq: [[0, 250], [0.35 * k, 1500], [0.9 * k, 300]], q: 0.7, at: at * k, gain: [[0, 0], [0.3 * k, gain], [0.9 * k, 0]] })
    for (const at of [1.1, 1.9, 2.45, 2.9, 3.6]) { knock(s, 'wood', { at: at * k, gain: 0.45, pitch: pick(0.5, 0.75), pan: pick(-0.6, 0.6) }); rubble(s, at * k + 0.02, 0.4, 0.14) }
  },
  eruption(s, k) {
    s.hiss({ color: 'brown', type: 'lowpass', freq: [[0, 90], [0.58 * k, 260], [5.6 * k, 110]], gain: [[0, 0.2], [0.55 * k, 0.7], [0.7 * k, 1], [2.6 * k, 0.6], [5.6 * k, 0]], must: true })
    s.tone(T.skin, 98, { at: 0.58 * k, gain: 0.9, bend: -20, decay: 4, must: true })
    s.hiss({ type: 'lowpass', freq: [[0, 5200], [0.5, 700], [2, 160]], at: 0.58 * k, gain: [[0, 0.85], [0.35, 0.4], [2, 0]], must: true })
    s.hiss({ type: 'highpass', freq: 3600, at: 1.2 * k, gain: [[0, 0], [1 * k, 0.09], [4.4 * k, 0]], pan: 0.2 })
    for (let i = 0; i < 6; i++) { const at = (0.58 + 1.07 + i * 0.32) * k, pan = pick(-0.7, 0.7); thud(s, at, pick(0.25, 0.45), pick(70, 110)); rubble(s, at, 0.35, 0.12, 900, pan) }
  },
  flood(s, k) {
    s.hiss({ type: 'lowpass', freq: [[0, 220], [2.4 * k, 2600], [3.6 * k, 900], [5.8 * k, 260]], gain: [[0, 0], [1.5 * k, 0.2], [2.4 * k, 0.55], [3.4 * k, 0.28], [5.8 * k, 0]], pan: -0.3, must: true })
    s.hiss({ freq: [[0, 500], [2.6 * k, 1500], [5.6 * k, 400]], q: 0.6, gain: [[0, 0], [1.8 * k, 0.1], [2.6 * k, 0.4], [4 * k, 0.2], [5.6 * k, 0]], pan: 0.35, must: true })
    s.hiss({ color: 'brown', type: 'lowpass', freq: 240, gain: [[0, 0], [2.3 * k, 0.5], [2.8 * k, 0.6], [5.4 * k, 0]], must: true })
    thud(s, 2.4 * k, 0.6, 80)
    for (let i = 0; i < 16; i++) s.tone(T.skin, pick(260, 620), { at: (1.4 + i * 0.25 + pick(0, 0.14)) * k, gain: pick(0.04, 0.1), bend: pick(6, 11), decay: 0.32, pan: pick(-0.7, 0.7) })
  },
  invasion(s, k) {
    const drums = [0, 0.6, 1.2, 1.5, 1.8, 2.1, 2.25, 2.4, 3, 3.3, 3.6, 4.2, 4.5]
    drums.forEach((at, i) => { s.tone(T.skin, i % 2 ? 88 : 73, { at: at * k, gain: at === 2.4 ? 0.7 : 0.42, bend: -4, decay: 1.5, pan: i % 2 ? 0.25 : -0.25, must: true }); s.hiss({ at: at * k, freq: 330, gain: 0.2, len: 0.07 }) })
    for (const [at, step, dur, gain] of [[0.25, -7, 0.5, 0.16], [0.85, -3, 1.2, 0.2], [2.5, -7, 0.4, 0.13], [2.95, -3, 1.1, 0.14]] as const) { s.tone(T.horn, pitch(step), { at: at * k, dur: dur * k, gain, pan: -0.4, must: true }); s.tone(T.horn, pitch(step - 4), { at: at * k, dur: dur * k, gain: gain * 0.6, pan: 0.4 }) }
    s.hiss({ color: 'brown', freq: 420, q: 0.7, gain: [[0, 0], [2 * k, 0.6], [3.2 * k, 0.7], [5 * k, 0]] })
    for (const at of [2.42, 2.7, 3.15, 3.7]) knock(s, 'metal', { at: at * k, gain: 0.4, pitch: pick(0.8, 1.3), pan: pick(-0.6, 0.6) })
  },
  quake(s, k) {
    s.hiss({ color: 'brown', type: 'lowpass', freq: 200, gain: [[0, 0], [0.4 * k, 0.5], [0.8 * k, 0.3], [1.4 * k, 0.7], [1.9 * k, 0.4], [2.4 * k, 0.9], [4 * k, 0.45], [5.4 * k, 0]], must: true })
    // Скрежет: шум с острым резонансом, который ползёт вверх и вниз.
    for (const [at, len, from, to, pan] of [[0.3, 1.5, 190, 420, -0.4], [1.3, 1.6, 520, 230, 0.4], [2.5, 1.9, 300, 140, 0]] as const) {
      s.hiss({ color: 'brown', freq: [[0, from], [len * k, to]], q: 9, at: at * k, gain: [[0, 0], [0.3 * len * k, 7], [0.5 * len * k, 3], [0.7 * len * k, 6], [len * k, 0]], pan, must: true })
      s.hiss({ color: 'crackle', freq: 1100, q: 0.8, rate: 0.8, at: at * k, gain: [[0, 0], [0.4 * len * k, 1.6], [len * k, 0]], pan })
    }
    for (const at of [0.9, 1.7, 2.4, 2.75, 3.3, 3.9]) { knock(s, 'stone', { at: at * k, gain: 0.7, pitch: pick(0.35, 0.6), pan: pick(-0.6, 0.6) }); rubble(s, at * k, 0.5, 0.18, 600) }
  },
  plague(s, k) {
    for (const [at, gain] of [[0.1, 0.24], [1.7, 0.2], [3.2, 0.15]] as const) s.tone(T.bell, 146.8 * 0.944, { at: at * k, gain, decay: Math.sqrt(k), must: true })
    s.tone(T.dread, 69.3, { dur: 3.2 * k, gain: 0.12, must: true })
    // Шёпот: слоги из шума в формантах гласных, то слева, то справа.
    for (let i = 0; i < 22; i++) { const len = pick(0.1, 0.24), at = (0.3 + i * 0.19 + pick(0, 0.08)) * k; s.hiss({ freq: [1100, 1700, 2500, 3300][i % 4]! * pick(0.9, 1.1), q: 3.5, at, gain: [[0, 0], [len * 0.3, 0.7 * Math.sin(((i + 2) / 25) * Math.PI)], [len, 0]], pan: (i % 2 ? 1 : -1) * pick(0.2, 0.75) }) }
    s.hiss({ freq: [[0, 380], [2.4 * k, 620], [5 * k, 300]], q: 1.6, gain: [[0, 0], [1.6 * k, 0.09], [3 * k, 0.11], [5 * k, 0]] })
  },
  meteor(s, k) {
    s.tone({ attack: 1.6 * k, decay: 0.75 * k, vibrato: 25 }, 2300, { gain: 0.13, bend: -30, must: true })
    s.hiss({ freq: [[0, 4200], [2.38 * k, 700]], q: 3, gain: [[0, 0], [1.6 * k, 0.16], [2.36 * k, 0.6], [2.42 * k, 0]], must: true })
    s.tone(T.skin, 92, { at: 2.4 * k, gain: 1, bend: -22, decay: 4.5, must: true })
    s.hiss({ type: 'lowpass', freq: [[0, 7000], [0.4, 900], [2.4, 130]], at: 2.4 * k, gain: [[0, 1], [0.3, 0.5], [2.4, 0]], must: true })
    s.hiss({ color: 'brown', type: 'lowpass', freq: 160, at: 2.4 * k, gain: [[0, 0.9], [1 * k, 0.5], [3.3 * k, 0]], must: true })
    for (let i = 0; i < 7; i++) rubble(s, (2.7 + i * 0.3) * k, 0.4, 0.16 - i * 0.015, pick(600, 1600), pick(-0.7, 0.7))
  },
}

// ───────── События журнала ─────────

/** Громкость события: подобрана по замерам tools/steps/audio.ts. */
const LEVEL: Partial<Record<Kind | 'press' | 'hover' | 'refuse' | 'pickup' | DoomId, number>> = {
  built: 1.3, moved: 1.3, fortified: 1.3, walled: 1.3, epochStarted: 1.35, omensShown: 1.4, epochEnded: 1.5, capsuled: 2, hired: 1.2, stationed: 1.4, laborGained: 1.5, offered: 1.6, dug: 2, findOffered: 1.6, findTaken: 1.7, findSold: 2, setCompleted: 1.8, grew: 4, starred: 1.8, gloryGained: 1.6, coinsChanged: 1.3,
  legendFormed: 2.2, legendBroken: 1.4, generationEnded: 2, generationStarted: 1.4, buildingLost: 2.2, ruinLost: 2, drifted: 2, ashed: 1.6, cratered: 1.5, foreignersCame: 1.8, shopOpened: 1.8, layerSettled: 0.7, cursed: 0.7,
  eruption: 0.8, quake: 0.8, meteor: 0.8, hover: 2.6, press: 2.4, pickup: 2,
}
/** Чаще такого промежутка звук одного вида не повторяется, секунды. На ×4 счёт прореживается, а не слипается. */
const GAP: Partial<Record<Kind, number>> = { scored: 0.055, grew: 0.06, coinsChanged: 0.07, gloryGained: 0.07, starred: 0.07, buried: 0.06, buildingLost: 0.06, ruinLost: 0.06, drifted: 0.08, ashed: 0.1, folded: 0.1, finaleScored: 0.07, legendFormed: 0.12, legendBroken: 0.12, laborGained: 0.07 }
/** Что останется от пропущенного журнала: побеждает событие, которое в списке раньше. */
const SUMMARY: readonly Kind[] = ['layerSettled', 'cursed', 'legendFormed', 'cityScored', 'upgraded', 'built', 'findOffered', 'walled', 'stationed', 'shafted', 'moved', 'fortified', 'generationStarted']

type Recipes = { [K in Kind]?: (c: Show, e: Of<K>) => void }
const PLAY: Recipes = {
  built({ s }, e) {
    const m = MATERIAL.get(e.building.id) ?? 'stone'
    knock(s, m); knock(s, m, { at: 0.11, gain: 0.8, pitch: 1.12 }); thud(s, 0.11, 0.26)
    if (e.gift) chord(s, 'chime', [11, 14], { at: 0.2, gap: 0.06, gain: 0.05, decay: 0.6 })
  },
  upgraded(c, e) {
    const { s } = c, m = c.material(e.plot) ?? 'metal'
    knock(s, m, { gain: 0.8 }); knock(s, m, { at: 0.1, gain: 0.7, pitch: 1.26 })
    chord(s, 'chime', [7, 11, 14], { at: 0.12, gap: 0.09, gain: 0.13 }); chord(s, c.voice, [0], { gain: 0.12, at: 0.12 })
  },
  moved({ s }) {
    // Скрип: частые срывы трения, высота ползёт вместе с усилием.
    for (const [at, len, f] of [[0, 0.17, 520], [0.19, 0.19, 640]] as const) for (let i = 0; i * 0.017 < len; i++) s.hiss({ freq: f * (1 + 0.5 * Math.sin((i * 0.017 / len) * Math.PI)), q: 14, at: at + i * 0.017, gain: 1.1 * Math.sin(((i + 1) * 0.017 / len) * Math.PI) ** 2 + 0.05, len: 0.03 })
    thud(s, 0.42, 0.5); knock(s, 'wood', { at: 0.42, gain: 0.5, pitch: 0.8 })
  },
  fortified({ s }) { for (const [at, g] of [[0, 0.8], [0.2, 1]] as const) { knock(s, 'metal', { at, gain: 0.55 * g, pitch: 0.75, dull: true }); knock(s, 'stone', { at, gain: 0.6 * g, pitch: 0.7 }) } thud(s, 0.2, 0.35) },
  capsuled({ s }) { knock(s, 'wood', { gain: 0.6, pitch: 1.4 }); knock(s, 'metal', { at: 0.12, gain: 0.35, pitch: 1.6, dull: true }); chord(s, 'chime', [14, 11, 9], { at: 0.22, gap: 0.11, gain: 0.07, decay: 0.7 }) },
  hired({ s }) { coin(s, 0, 0.12, -3); knock(s, 'wood', { at: 0.12, gain: 0.6 }); knock(s, 'wood', { at: 0.24, gain: 0.7, pitch: 1.2 }) },
  walled({ s }) { for (let i = 0; i < 4; i++) { knock(s, 'stone', { at: i * 0.11, gain: 0.7 + i * 0.1, pitch: 0.55 + i * 0.07, pan: -0.4 + i * 0.27 }); thud(s, i * 0.11, 0.24, 84 + i * 6) } scrape(s, 0.02, 0.4, 0.09) },
  stationed({ s }) {
    s.hiss({ freq: [[0, 2400], [0.5, 900]], q: 0.7, gain: [[0, 0], [0.03, 0.2], [0.2, 0.08], [0.55, 0]], pan: -0.2 }); knock(s, 'metal', { gain: 0.6, pitch: 0.5, dull: true })
    for (const step of [4, 6, 8]) s.tone(T.flute, pitch(step), { at: 0.14, dur: 0.3, gain: 0.07 })
  },
  shafted({ s }) {
    s.hiss({ color: 'brown', freq: [[0, 160], [0.45, 420]], q: 5, gain: [[0, 0], [0.08, 3], [0.4, 3.4], [0.5, 0]] }); s.hiss({ color: 'crackle', freq: 1300, q: 0.6, gain: [[0, 1.6], [0.5, 0]] })
    thud(s, 0.5, 0.6, 70); chord(s, 'bell', [-7], { at: 0.55, gain: 0.1, decay: 0.5 })
  },
  laborGained({ s }) { knock(s, 'wood', { gain: 0.4, pitch: 1.5 }); knock(s, 'wood', { at: 0.07, gain: 0.4, pitch: 2 }) },
  offered({ s }, e) { e.trays.slice(0, 4).forEach((_, i) => { s.hiss({ freq: 1100, q: 0.7, at: i * 0.07, gain: [[0, 0], [0.03, 0.05], [0.07, 0]] }); knock(s, 'wood', { at: 0.05 + i * 0.07, gain: 0.3, pitch: 1.3 + i * 0.12, pan: -0.3 + i * 0.2 }) }) },

  buried(c, e) {
    const { s } = c, k = c.doomed ? 0.6 : 1
    s.tone(T.skin, 118, { gain: 0.5 * k, bend: -14, decay: 1.3 }); s.hiss({ color: 'brown', type: 'lowpass', freq: [[0, 700], [0.5, 160]], gain: [[0, 0.5 * k], [0.12, 0.6 * k], [0.5, 0]] })
    knock(s, MATERIAL.get(e.ruin.id) ?? 'stone', { gain: 0.35 * k, pitch: 0.6, dull: true })
  },
  dug({ s }) { scrape(s, 0, 0.16, 0.3, -0.25); scrape(s, 0.17, 0.15, 0.32, 0.2); scrape(s, 0.33, 0.14, 0.26, 0); knock(s, 'stone', { at: 0.44, gain: 0.45, pitch: 0.9 }) },
  findOffered({ s }) { chord(s, 'chime', [7, 9, 11, 14], { gap: 0.075, gain: 0.1 }); chord(s, 'choir', [0, 4], { dur: 0.5, gain: 0.05 }) },
  findTaken({ s }) { knock(s, 'wood', { gain: 0.5, pitch: 1.1 }); chord(s, 'vibes', [4, 7, 11], { at: 0.06, gap: 0.05, gain: 0.1, decay: 0.5 }) },
  findSold({ s }) { knock(s, 'wood', { gain: 0.5, pitch: 0.8 }) },
  setCompleted({ s }) { chord(s, 'chime', [4, 7, 9, 11, 14], { gap: 0.09, gain: 0.1 }); chord(s, 'choir', [0, 4, 9], { at: 0.2, dur: 0.9, gain: 0.05 }) },

  grew(c) { const n = Math.min(c.run('grew'), 12); knock(c.s, 'bone', { gain: 0.3, pitch: pitch(n, 0.75) }) },
  starred(c) { const n = c.run('starred') % 6; chord(c.s, 'chime', [11 + n, 15 + n], { gap: 0.05, gain: 0.09, decay: 0.7 }) },
  gloryGained(c) { const n = Math.min(c.run('gloryGained'), 9); c.s.tone(T.mallet, pitch(4 + n), { gain: 0.16, decay: 0.7 }) },
  coinsChanged(c, e) {
    const { s } = c
    if (e.n > 0) for (let i = 0; i < Math.min(4, Math.ceil(e.n / 2)); i++) coin(s, i * 0.065 * c.k, 0.13, i * 2)
    else { coin(s, 0, 0.07, -7); knock(s, 'wood', { at: 0.03, gain: 0.35, pitch: 0.9 }) }
  },
  legendFormed(c, e) {
    const { s } = c
    thud(s, 0, 0.4, 73); chord(s, 'choir', e.first ? [-7, -3, 0, 2, 4, 7] : [-7, 0, 2, 4], { gap: 0.03, dur: e.first ? 1.7 : 1.1, gain: 0.085 })
    chord(s, 'bell', [0, 4], { gain: 0.09, decay: 0.8 }); chord(s, c.voice, [7, 9, 11, 14], { at: 0.12, gap: 0.09, gain: 0.07 })
  },
  legendBroken({ s }) { chord(s, 'kithara', [4, 1, -2], { gap: 0.09, gain: 0.12, decay: 0.5 }) },

  generationEnded(c) { c.ladder(); knock(c.s, 'wood', { gain: 0.55, pitch: 0.7 }); c.s.hiss({ freq: [[0, 1800], [0.22, 700]], q: 0.5, gain: [[0, 0], [0.08, 0.07], [0.24, 0]] }) },
  generationStarted({ s }) { thud(s, 0, 0.3, 98); chord(s, 'vibes', [0, 4], { at: 0.02, gap: 0.08, gain: 0.08, decay: 0.5 }) },
  raided(c, e) {
    const { s, k } = c
    for (const [step, at] of [[-7, 0], [-3, 0.22]] as const) s.tone(T.horn, pitch(step), { at: at * k, dur: 0.3 * k, gain: 0.14, pan: -0.3 })
    for (const at of [0, 0.2, 0.4, 0.55, 0.7]) s.tone(T.skin, 82, { at: at * k, gain: 0.4, bend: -4, decay: 1.2 })
    if (e.held) { knock(s, 'metal', { at: 0.72 * k, gain: 0.7, pitch: 0.7 }); knock(s, 'stone', { at: 0.72 * k, gain: 0.6, pitch: 0.6 }); chord(s, 'horn', [0, 4], { at: 0.8 * k, dur: 0.35, gain: 0.07 }) }
    else { rubble(s, 0.7 * k, 0.5, 0.3); knock(s, 'wood', { at: 0.72 * k, gain: 0.8, pitch: 0.55 }) }
  },

  /** Счёт: каждая нота на ступень выше прежней. Повтор здания звучит той же нотой с октавой. */
  scored: (c, e) => c.sing(c.step, e.n, e.time > 1),
  cityScored(c, e) {
    const { s, k } = c, full = fullness(e.n, 14)
    // Фраза закрывается ближайшей сверху нотой основного аккорда.
    let top = Math.max(c.step + 1, 2)
    while (![0, 2, 4].includes(((top % 7) + 7) % 7)) top++
    top = Math.min(top, 18)
    chord(s, c.voice, [top - 7, top - 5, top - 3, top].map((x) => near(x)), { gap: 0.05 * k, gain: 0.09 + 0.05 * full, decay: 1.2 })
    chord(s, 'mallet', [-7, -3, 0], { gain: 0.14, decay: 1.6 })
    if (full > 0.5) chord(s, 'bellows', [-7, 0, 4], { dur: 0.5, gain: 0.06 * full })
    if (full > 0.75) { chord(s, 'horn', [0, 2, 4], { dur: 0.6, gain: 0.06 * full }); thud(s, 0, 0.4, 73) }
  },

  doomStruck(c, e) { c.doomed = true; c.s.into('show', LEVEL[e.doom.id] ?? 1, () => DOOMS[e.doom.id](c.s, c.k)) },
  buildingLost(c, e) { const { s } = c, m = c.uids.get(e.uid) ?? 'stone', pan = pick(-0.4, 0.4); knock(s, m, { gain: 0.8, pitch: 0.6, pan }); knock(s, m, { at: 0.07, gain: 0.5, pitch: 0.45, pan }); rubble(s, 0.02, 0.5, 0.35, 700, pan) },
  ruinLost({ s }) { rubble(s, 0, 0.35, 0.28, 500) },
  drifted({ s }) { s.hiss({ freq: [[0, 500], [0.12, 1700], [0.4, 500]], q: 0.8, gain: [[0, 0], [0.08, 0.26], [0.4, 0]], pan: pick(-0.4, 0.4) }); s.tone(T.skin, 300, { gain: 0.16, bend: 9, decay: 0.4 }) },
  folded({ s }) { s.tone(T.skin, 82, { gain: 0.8, bend: -14, decay: 2.4 }); knock(s, 'stone', { gain: 1, pitch: 0.35 }); rubble(s, 0, 0.8, 0.45, 450) },
  ashed({ s }) { s.hiss({ type: 'highpass', freq: 3200, gain: [[0, 0.1], [0.5, 0]] }) },
  cratered({ s }) { s.hiss({ type: 'highpass', freq: 2600, gain: [[0, 0.14], [1.1, 0]] }); chord(s, 'chime', [14, 11, 16], { at: 0.35, gap: 0.16, gain: 0.08 }) },
  cursed: (c) => c.settle(),
  layerSettled: (c) => c.settle(),
  foreignersCame({ s }) { ([[4, 0], [5, 0.16], [4, 0.28], [1, 0.4]] as const).forEach(([step, at]) => s.tone(T.aulos, pitch(step), { at, dur: 0.14, gain: 0.08 })) },

  epochEnded(c, e) { if (e.passed && !c.last) chord(c.s, 'bellows', [-7, -3, 0, 2], { dur: 1, gain: 0.05 }) },
  omensShown({ s }) { chord(s, 'vibes', [-7, 1, 4], { gap: 0.22, gain: 0.12, decay: 0.8 }); s.hiss({ freq: [[0, 500], [0.9, 1400]], q: 1.5, gain: [[0, 0], [0.5, 0.05], [1, 0]] }) },
  shopOpened({ s }) { chord(s, 'chime', [14, 11], { gap: 0.12, gain: 0.1, decay: 0.7 }); knock(s, 'wood', { gain: 0.5, pitch: 0.7 }) },
  epochStarted(c, e) {
    const era = ERA[e.epoch]
    thud(c.s, 0, 0.5, 73); chord(c.s, era.score, [-7, -3, 0, 4], { gap: 0.09, gain: 0.12 })
    MOTIF.forEach((step, i) => c.s.tone(T[era.lead.with], pitch(step + era.lead.octave * 7), { at: 0.4 + i * 0.24, dur: 0.2, gain: era.lead.gain }))
  },
  finaleScored: (c, e) => c.sing(c.step, e.n, false),
  runEnded: (c, e) => c.finale(e.won),
}

/** Полнота звука от 0 до 1: слава растёт в тысячи раз, поэтому шкала логарифмическая. */
const fullness = (n: number, top = 11.5) => Math.min(1, Math.log2(1 + Math.max(0, n)) / top)
/** Ближайшая снизу ступень основного аккорда. */
const near = (step: number) => { while (![0, 2, 4].includes(((step % 7) + 7) % 7)) step--; return step }

/** В финале каждая эпоха повторяет начало темы выше предыдущей. При поражении тот же ход спокойно спускается. */
const LIFT = [-2, 0, 2, 4, 7] as const, FALL = [4, 2, 1, 0] as const

/** Проигрывает события журнала и финал. */
export class Show {
  readonly s: Sound
  /** Во сколько раз сжато время: 1, 1/2 или 1/4. */
  k = 1
  era: Era = 1
  /** Идёт катастрофа: отдельные потери тише общего гула. */
  doomed = false
  /** Забег закончится этим журналом. */
  last = false
  /** Сколько эпох отзовётся в финале. */
  epochs: Era = 1
  /** Материалы зданий, которые стояли до команды: погибшее здание звучит своим. */
  uids = new Map<number, Material>()
  /** Ступень лестницы счёта. */
  step = 0
  private from = 0
  private readonly before = new Map<Kind, number>()
  private streak = { kind: '' as Kind | '', n: 0, at: 0 }
  private skipped: GameEvent | null = null
  private town = new Map<number, Material>()
  /** Финал уже прозвучал. */
  ended = false
  /** До этого момента музыка ждёт: звучит нота слоя или финал. */
  quiet = 0

  constructor(s: Sound) { this.s = s }

  get voice() { return ERA[this.era].score }
  material(plot: number) { return this.town.get(plot) }

  /** Город перед командой. */
  look(state: { epoch: Era; phase: string; epochs: Era; plots: readonly { building: { uid: number; id: string } | null }[] }) {
    this.era = state.epoch
    if (state.phase !== 'won' && state.phase !== 'lost') this.ended = false
    this.uids.clear(); this.town.clear()
    state.plots.forEach((p, i) => { const m = p.building && MATERIAL.get(p.building.id); if (m) { this.uids.set(p.building!.uid, m); this.town.set(i, m) } })
    // Большой город начинает на октаву ниже, иначе лестница упрётся в писк.
    this.from = this.uids.size > 14 ? -7 : this.uids.size > 9 ? -3 : 0
  }
  /** Новый журнал. */
  open(last: boolean, epochs: Era) { this.last = last; this.epochs = epochs; this.doomed = false; this.ended = false; this.skipped = null; this.before.clear(); this.ladder() }
  ladder() { this.step = this.from - 1 }
  /** Который раз подряд идёт событие этого вида. */
  run(kind: Kind) { const now = this.s.now; this.streak = { kind, n: this.streak.kind === kind && now - this.streak.at < 0.6 ? this.streak.n + 1 : 0, at: now }; return this.streak.n }

  event(e: GameEvent, skipped = false) {
    if (skipped) {
      if (!this.skipped) this.s.cut('show')
      const rank = (x: GameEvent | null) => { const i = x ? SUMMARY.indexOf(x.type) : -1; return i < 0 ? 99 : i }
      if (!this.skipped || rank(e) < rank(this.skipped)) this.skipped = e
      return
    }
    if (e.type === 'scored' && e.time === 1 || e.type === 'finaleScored') this.step++
    if (e.type === 'finaleScored' && this.doomed) { this.doomed = false; this.step = 0 }
    if (e.type === 'built') { const m = MATERIAL.get(e.building.id); if (m) { this.uids.set(e.building.uid, m); this.town.set(e.plot, m) } }
    const now = this.s.now, gap = GAP[e.type]
    if (gap && now - (this.before.get(e.type) ?? -9) < gap) return
    this.before.set(e.type, now)
    this.voiceOf(e)
  }
  private voiceOf(e: GameEvent) { const act = PLAY[e.type] as ((c: Show, e: GameEvent) => void) | undefined; if (act) this.s.into('show', LEVEL[e.type] ?? 1, () => act(this, e)) }

  /** Журнал кончился: пропущенный показ оставляет один звук. */
  close() {
    const e = this.skipped
    this.skipped = null
    if (e && !this.last && SUMMARY.includes(e.type)) this.voiceOf(e)
  }

  /** Нота счёта. Чем больше слава, тем больше голосов под ней. */
  sing(step: number, n: number, again: boolean) {
    const { s } = this, full = fullness(n), v = T[this.voice], short = this.k < 1 ? 0.6 : 1, f = pitch(Math.min(step, 20)), high = step > 12 ? 0.75 : 1
    s.tone(T.mallet, f, { gain: (0.16 + 0.1 * full) * high, decay: (0.7 + 0.6 * full) * short })
    s.tone(v, f, { gain: (0.05 + 0.08 * full) * high, decay: (0.35 + 0.3 * full) * short, dur: 0.15 })
    if (again) s.tone(T.mallet, f * 2, { gain: 0.13 * high, decay: 0.6 * short })
    if (full > 0.45) s.tone(T.mallet, pitch(Math.min(step, 20) - 7), { gain: 0.14 * full, decay: 0.9 * short })
    if (full > 0.65) s.tone(T.kithara, pitch(near(Math.min(step, 20) - 2)), { gain: 0.1 * full, decay: 0.4 * short, pan: 0.2 })
    if (full > 0.85) { s.tone(T.horn, pitch(near(step - 7)), { dur: 0.16, gain: 0.05, decay: short }); s.tone(T.chime, f * 2, { gain: 0.04 * high, decay: 0.6 * short, pan: -0.2 }) }
  }

  /** Гул обрывается, тишина, потом одна нота: слой лёг. */
  settle() {
    const { s, k } = this
    s.cut('show', 0.35 * k)
    this.quiet = s.now + 2.4 * k
    s.tone(T[this.voice === 'mallet' ? 'vibes' : this.voice], pitch(4), { at: 0.6 * k, gain: 0.24, decay: 1.2, must: true })
    s.tone(T.hum, pitch(-7), { at: 0.6 * k, dur: 0.6, gain: 0.05, must: true })
  }

  /** Финал: эпохи отзываются снизу вверх началом общей темы и сходятся в аккорд. */
  finale(won: boolean, short = false) {
    if (this.ended) return
    this.ended = true
    this.s.into('show', won ? 1 : 0.9, () => {
      const { s } = this, gap = won ? 0.75 : 0.95, note = won ? 0.25 : 0.34, eras = short ? 0 : this.epochs
      for (let e = 1; e <= eras; e++) {
        const era = ERA[e as Era], lift = LIFT[e - 1]!
        ;(won ? MOTIF : FALL).forEach((step, i) => s.tone(T[era.lead.with], pitch(step + lift), { at: (e - 1) * gap + i * note, dur: note * 0.9, gain: era.lead.gain * 1.6, pan: (e - 3) * 0.22, must: true }))
        s.tone(T.hum, pitch(-7 + near(e - 1)), { at: (e - 1) * gap, dur: gap, gain: 0.05, must: true })
      }
      const at = eras * gap + (eras ? 0.35 : 0)
      this.quiet = s.now + at + 4.5
      if (won) {
        thud(s, at, 0.5, 73)
        for (let e = 1; e <= this.epochs; e++) s.tone(T[ERA[e as Era].lead.with], pitch([0, 4, 7, 9, 11][e - 1]!), { at, dur: 2.4, gain: ERA[e as Era].lead.gain, pan: (e - 3) * 0.22, must: true })
        chord(s, 'choir', [-7, -3, 0, 2, 4, 7], { at, gap: 0.04, dur: 2.4, gain: 0.07 }); chord(s, 'bell', [0, 4, 7], { at, gap: 0.12, gain: 0.1 }); chord(s, 'chime', [7, 9, 11, 14, 16], { at: at + 0.2, gap: 0.13, gain: 0.07 })
      } else {
        // Соль мажор под ре: дом рядом, но не здесь. Спокойно, без минора.
        chord(s, 'bellows', [-4, 0, 3, 5], { at, dur: 2.2, gain: 0.06 }); chord(s, 'kithara', [-4, 0, 3, 5, 7], { at, gap: 0.16, gain: 0.11 }); s.tone(T.vibes, pitch(4), { at: at + 1.5, gain: 0.12, must: true })
      }
    })
  }
}

// ───────── Интерфейс: мягкое дерево и латунь ─────────

export type Touch = 'hover' | 'press' | 'refuse' | 'pickup'
const TOUCH: Record<Touch, (s: Sound) => void> = {
  hover: (s) => s.tone(KNOCK.wood.body, 620 * pick(0.96, 1.04), { gain: 0.05, decay: 0.35 }),
  press: (s) => { knock(s, 'wood', { gain: 0.5, pitch: 1.6 }); s.tone(T.chime, 1174.7, { at: 0.012, gain: 0.05, decay: 0.3 }) },
  refuse: (s) => { for (const at of [0, 0.1]) { s.tone(T.skin, 150, { at, gain: 0.4, bend: -3, decay: 0.45 }); knock(s, 'wood', { at, gain: 0.35, pitch: 0.55, dull: true }) } },
  pickup: (s) => { knock(s, 'wood', { gain: 0.4, pitch: 1.2 }); knock(s, 'clay', { at: 0.05, gain: 0.3, pitch: 1.6 }) },
}
export const touch = (s: Sound, kind: Touch) => s.into('ui', LEVEL[kind] ?? 1, () => TOUCH[kind](s))
