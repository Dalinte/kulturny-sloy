import { core } from '../core/index.ts'
import type { Command, GameEvent, GameState } from '../core/types.ts'
import { RATE, Sound } from './engine.ts'
import { bake, BAR, Music, Score, type Scene } from './music.ts'
import { Show, touch, type Touch } from './sounds.ts'

// Только для рабочей сборки: сводит звук в файл без колонок. Пользуется tools/steps/audio.ts.

export type Take =
  /** live: сыграть голосами, как пока сводится петля. from: с какого такта, чтобы услышать шов. */
  | { music: Scene; tension?: 0 | 1 | 2; bars: number; to?: Scene; from?: number; live?: boolean }
  | { touch: Touch }
  | { events: readonly GameEvent[]; speed?: number; tail?: number; skipped?: boolean; before?: GameState; last?: boolean; won?: boolean }
  | { command: Command; before: GameState; speed?: number; skipped?: boolean }

/** Сколько миллисекунд заняло последнее сведение петли и дорожки и сколько секунд в дорожке. */
const spent = { bake: 0, render: 0, seconds: 0 }
const kept = new Map<Scene, AudioBuffer>()
async function loopOf(scene: Scene): Promise<AudioBuffer> {
  if (!kept.has(scene)) { const from = performance.now(); kept.set(scene, (await bake(scene))!); spent.bake = performance.now() - from }
  return kept.get(scene)!
}

async function render(take: Take): Promise<string> {
  if ('command' in take) {
    const done = core.apply(take.before, take.command)
    return render({ events: done.events, before: take.before, speed: take.speed, skipped: take.skipped, tail: 4, last: done.state.phase === 'won' || done.state.phase === 'lost' })
  }
  const speed = 'events' in take ? take.speed ?? 1 : 1
  const seconds = 'music' in take ? take.bars * BAR : 'touch' in take ? 0.8 : (take.skipped ? 0 : take.events.at(-1)!.t / speed) + (take.events.some((e) => e.type === 'runEnded') ? 9 : take.tail ?? 3)
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE), s = new Sound(ctx)
  // Ноты планируются по ходу сведения, как в живой игре: иначе все узлы дорожки считаются с самого начала.
  const marks = new Map<number, (() => void)[]>()
  const at = (t: number, act: () => void) => { const frame = Math.round((t * RATE) / 128) * 128; marks.set(frame, [...(marks.get(frame) ?? []), act]) }
  if ('music' in take) {
    const from = take.from ?? 0
    if (take.live) { const score = new Score(s); for (let i = 0; i < take.bars; i++) at(Math.max(0, i * BAR - 0.2), () => s.into('music', 1, () => score.write(from + i, i * BAR - s.now, take.music))) }
    else {
      const m = new Music(s)
      for (const x of [take.music, take.to ?? take.music]) m.loops.set(x, await loopOf(x))
      m.scene = take.music; m.tension = take.tension ?? 0
      m.play(0)
      Object.assign(m, { bar: from })
      for (let t = 0; t < seconds - 1; t++) at(t, () => { if (take.to && t > seconds / 2) m.scene = take.to; m.pump(s.now + 1.2) })
    }
  } else if ('touch' in take) touch(s, take.touch)
  else {
    const show = new Show(s)
    show.k = 1 / speed
    if (take.before) show.look(take.before)
    show.open(!!take.last, take.before?.epochs ?? 5)
    if (take.skipped) { for (const e of take.events) show.event(e, true); show.close() }
    else for (const e of take.events) at(e.t / speed, () => show.event(e))
  }
  for (const [frame, acts] of marks) {
    if (!frame) for (const act of acts) act()
    else void ctx.suspend(frame / RATE).then(() => { for (const act of acts) act(); void ctx.resume() })
  }
  const began = performance.now(), out = await ctx.startRendering()
  spent.render = performance.now() - began; spent.seconds = seconds
  const pcm = new Int16Array(out.length * 2)
  for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); for (let i = 0; i < d.length; i++) pcm[i * 2 + c] = Math.max(-1, Math.min(1, d[i]!)) * 32767 }
  const bytes = new Uint8Array(pcm.buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(text)
}

export function lab(live: () => { ctx: AudioContext } | null) { Object.assign(window, { audioLab: { render, live, spent, kept } }) }
