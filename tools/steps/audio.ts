// Сводит звуки игры в файлы, считает громкость и рисует спектрограммы: ушей у проверки нет.
//   SHOT_BUILD=audio npm run shot -- --steps tools/steps/audio.ts --query "?state=medieval-5"
//   ONLY=doom,score   только звуки, чьё имя содержит одно из слов
//   --skip-build --wait 0   повторить замер на прошлой сборке
//   LIVE=1            вместо сведения проверить живую игру: первое нажатие, громкость, скрытая вкладка, ошибки
//   PERF=1            живая игра: задержка первого звука, кадры во время сведения петли, петли в памяти. С ?wave=2 ещё и здания второй волны
// Файлы и листы лежат в .shots/audio. Пик должен быть ниже −3 дБ, музыка около −26 дБ, звуки около −18 дБ.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Page } from 'playwright-core'
import { RATE } from '../../src/audio/engine.ts'
import type { Take } from '../../src/audio/lab.ts'
import { SECOND } from '../../src/content/buildings/second.ts'
import { BUILDINGS } from '../../src/content/index.ts'
import type { Command, DoomId, GameEvent, GameState, Material } from '../../src/core/types.ts'

type Kind = GameEvent['type']
const fixture = (name: string) => JSON.parse(readFileSync(`tests/fixtures/journal-${name}.json`, 'utf8')) as { before: GameState; command: Command; applied: { events: GameEvent[] } }
const all = ['build', 'bury', 'dig', 'doom-eruption', 'doom-fire', 'doom-flood', 'doom-invasion', 'doom-meteor', 'doom-plague', 'doom-quake', 'finale', 'generation', 'legend', 'raid', 'upgrade']
const pool = all.flatMap((n) => fixture(n).applied.events)
/** Событие для одиночного звука: настоящее из журналов или собранное. */
const one = (type: Kind, more: object = {}): Take => ({ events: [{ ...(pool.find((e) => e.type === type) ?? { type }), t: 0, ...more } as GameEvent] })
const building = (m: Material) => ({ uid: 1, id: BUILDINGS.find((b) => b.material === m)!.id, star: false, grown: 0, fortified: false, capsule: false, station: false, cursed: false })
const scored = (n: number, of: number): Take => ({ events: Array.from({ length: of }, (_, i) => ({ ...pool.find((e) => e.type === 'scored')!, type: 'scored', time: 1, t: i * 0.24, n }) as GameEvent) })
const journal = (name: string, more: object = {}): Take => { const { before, command } = fixture(name); return { before, command, ...more } }

const takes: Record<string, Take> = {
  ...Object.fromEntries(([1, 2, 3, 4, 5, 'museum'] as const).map((scene) => [`music-${scene}`, { music: scene, bars: scene === 'museum' ? 12 : 8 }])),
  // Шов петли на второй из четырёх тактов, и те же ноты живыми голосами: громкость должна совпасть.
  ...Object.fromEntries(([1, 2, 3, 4, 5, 'museum'] as const).map((scene) => [`music-seam-${scene}`, { music: scene, from: 18, bars: 4 }])), 'music-live-3': { music: 3, bars: 8, live: true }, 'music-live-5': { music: 5, bars: 8, live: true },
  'music-change-2-3': { music: 2, to: 3, bars: 10 }, 'music-dread-1': { music: 3, tension: 1, bars: 6 }, 'music-dread-2': { music: 3, tension: 2, bars: 6 },
  ...Object.fromEntries((['wood', 'clay', 'stone', 'metal', 'bone', 'gold'] as const).map((m) => [`built-${m}`, one('built', { building: building(m), gift: null })])),
  ...Object.fromEntries((['upgraded', 'moved', 'fortified', 'capsuled', 'hired', 'walled', 'stationed', 'shafted', 'laborGained', 'offered', 'buried', 'dug', 'findOffered', 'findTaken', 'findSold', 'setCompleted', 'grew', 'starred', 'gloryGained', 'coinsChanged', 'legendFormed', 'legendBroken', 'generationEnded', 'generationStarted', 'raided', 'cityScored', 'buildingLost', 'ruinLost', 'drifted', 'folded', 'ashed', 'cratered', 'layerSettled', 'foreignersCame', 'epochEnded', 'omensShown', 'shopOpened'] as const).map((k) => [k, one(k, { ...(k === 'epochEnded' && { passed: true }), ...(k === 'coinsChanged' && { n: 6 }) })])),
  ...Object.fromEntries(([1, 2, 3, 4, 5] as const).map((epoch) => [`epochStarted-${epoch}`, one('epochStarted', { epoch })])),
  'score-small': scored(12, 8), 'score-middle': scored(150, 8), 'score-big': scored(4000, 8),
  ...Object.fromEntries((['fire', 'eruption', 'flood', 'invasion', 'quake', 'plague', 'meteor'] as DoomId[]).map((id) => [`doom-${id}`, { ...one('doomStruck', { doom: { id } }), tail: 7 }])),
  'end-won': one('runEnded', { won: true }), 'end-lost': one('runEnded', { won: false }),
  ...Object.fromEntries((['hover', 'press', 'refuse', 'pickup'] as const).map((t) => [`touch-${t}`, { touch: t }])),
  ...Object.fromEntries(['generation', 'finale', 'doom-fire', 'doom-meteor', 'dig', 'legend', 'raid'].map((n) => [`journal-${n}`, journal(n)])),
  'journal-generation-x4': journal('generation', { speed: 4 }), 'journal-finale-x4': journal('finale', { speed: 4 }), 'journal-generation-skip': journal('generation', { skipped: true }), 'journal-doom-fire-skip': journal('doom-fire', { skipped: true }),
}

const REPORT = `import sys, wave, numpy as np
from PIL import Image, ImageDraw
names = sys.argv[1:]
db = lambda x: 20 * np.log10(max(x, 1e-9))
print(f"{'звук':28}{'пик':>7}{'громк.':>8}{'длина':>7}{'центр':>7}  частоты, Гц")
cells = []
for n in names:
    w = wave.open(f'.shots/audio/{n}.wav'); r = w.getframerate()
    a = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2) / 32768
    m = a.mean(1); step = r // 20
    f = np.sqrt((a[:len(a) // step * step] ** 2).reshape(-1, step * 2).mean(1)); top = f.max()
    live = f[f > top * 10 ** (-25 / 20)]; heard = np.nonzero(f > 10 ** (-55 / 20))[0]
    # Музыка: средняя за всё время. Звук: самая громкая четверть секунды, иначе хвост эха занижает удар.
    sq = np.concatenate([f ** 2, np.zeros(5)]); loud = np.sqrt((live ** 2).mean() if n.startswith('music') else max(sq[i:i + 5].mean() for i in range(len(f))))
    spec = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ; hz = np.fft.rfftfreq(len(m), 1 / r)
    centre = (spec ** 2 * hz).sum() / max((spec ** 2).sum(), 1e-12); peaks = []; s = spec.copy()
    for _ in range(4):
        i = s.argmax(); peaks.append(round(hz[i])); s[(hz > hz[i] * .94) & (hz < hz[i] * 1.06)] = 0
    print(f"{n:28}{db(np.abs(a).max()):7.1f}{db(loud):8.1f}{(heard[-1] + 1) / 20 if len(heard) else 0:7.2f}{centre:7.0f}  {' '.join(map(str, peaks))}")
    N = 2048; hop = max(256, len(m) // 380); pad = np.concatenate([m, np.zeros(N)])
    S = np.array([np.abs(np.fft.rfft(pad[i:i + N] * np.hanning(N))) for i in range(0, len(m), hop)]).T
    L = np.clip((20 * np.log10(S / N * 4 + 1e-9) + 100) / 80, 0, 1)
    rows = np.geomspace(40, 12000, 170)[::-1]; img = L[(rows / (r / N)).astype(int)]
    rgb = np.stack([np.clip(img * 2, 0, 1), np.clip(img * 1.6 - .5, 0, 1), np.clip(.35 * (img > .02) + img * .4 - .2, 0, 1)], -1)
    p = Image.fromarray((rgb * 255).astype('u1')).resize((380, 170)); ImageDraw.Draw(p).text((4, 3), f'{n} {len(m) / r:.1f}s', fill='white'); cells.append(p)
for n in [x for x in names if 'seam' in x]:
    w = wave.open(f'.shots/audio/{n}.wav'); r = w.getframerate(); a = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2)[:, 0] / 32768
    # Щелчок виден как скачок второй разности: сравниваем шов со всеми остальными местами дорожки.
    j = np.abs(np.diff(a, 2)); at = int((2 * 240 / 66 - .08) * r); w0 = int(.004 * r)
    print(f"{n}: скачок на шве {j[at - w0:at + int(.055 * r)].max():.4f}, рядом {np.percentile(j[at - r:at - w0], 99.9):.4f}, во всей дорожке до {j.max():.4f}")
for k in range(0, len(cells), 20):
    part = cells[k:k + 20]; sheet = Image.new('RGB', (4 * 386, -(-len(part) // 4) * 176), '#222')
    for i, p in enumerate(part): sheet.paste(p, (i % 4 * 386, i // 4 * 176))
    sheet.save(f'.shots/audio/sheet-{k // 20 + 1}.png'); print(f'.shots/audio/sheet-{k // 20 + 1}.png')`

function wav(name: string, pcm: Buffer) {
  const head = Buffer.alloc(44)
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22)
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40)
  writeFileSync(`.shots/audio/${name}.wav`, Buffer.concat([head, pcm]))
}

interface Lab { audioLab: { render(t: Take): Promise<string>; live(): { ctx: AudioContext } | null } }

async function live(page: Page) {
  // Сигнал снимаем после ползунков, до ограничителя: за полсекунды самая громкая точка каждой шины.
  const say = async (what: string) => console.log(what.padEnd(34), await page.evaluate(async () => {
    const x = (window as unknown as Lab).audioLab.live() as unknown as { ctx: AudioContext; s: { level: Record<'music' | 'sfx', GainNode> } } | null
    if (!x) return 'звука нет'
    const read = (['music', 'sfx'] as const).map((k) => { const a = x.ctx.createAnalyser(); a.fftSize = 8192; x.s.level[k].connect(a); return { k, a, top: 0 } }), d = new Float32Array(8192)
    for (let i = 0; i < 6; i++) { await new Promise((ok) => setTimeout(ok, 90)); if (x.ctx.state === 'running') for (const r of read) { r.a.getFloatTimeDomainData(d); for (const v of d) r.top = Math.max(r.top, Math.abs(v)) } }
    for (const r of read) x.s.level[r.k].disconnect(r.a)
    return `${x.ctx.state}  ${read.map((r) => `${r.k} ${r.top.toFixed(3)}`).join('  ')}`
  }))
  const wait = (ms: number) => page.waitForTimeout(ms), journal = (n: string) => page.evaluate((name) => { void window.playJournal(name) }, n)
  const hidden = (on: boolean) => page.evaluate((v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) }, on)
  await say('до первого нажатия')
  await page.mouse.click(5, 5); await wait(1500); await say('музыка после щелчка')
  await journal('generation'); await wait(1300); await say('счёт')
  await page.waitForFunction('!window.game.playing'); await journal('doom-fire'); await wait(4300); await say('пожар, музыка молчит')
  await page.evaluate(() => window.game.skip()); await wait(400); await say('пропуск: нота, потом музыка')
  await hidden(true); await wait(200); await say('вкладка скрыта'); await hidden(false)
  await page.evaluate(() => { window.game.skip(); window.game.leave() }); await wait(3500); await say('музей')
  const b = page.locator('button:visible').first()
  await b.hover({ timeout: 1500 }).catch(() => {}); await say('наведение или тишина')
  await page.getByRole('button', { name: /Настройки/ }).first().click({ timeout: 2000 }); await wait(500)
  const sliders = page.locator('input[type=range]'), n = await sliders.count()
  console.log('ползунков на экране:', n)
  for (let i = 0; i < n; i++) await sliders.nth(i).fill('0')
  if (n) { await wait(500); await say('ползунки на нуле') }
}

/** Кадр рисуем заново целиком, как в scene-perf.ts: покой сцены спрятал бы просадку. */
const frames = (page: Page, seconds: number) => page.evaluate(async (s) => {
  const { stage } = window.hill as unknown as { stage: { renderNow(shadow?: boolean): void; renderer: { getContext(): WebGL2RenderingContext } } }, gl = stage.renderer.getContext(), px = new Uint8Array(4), gaps: number[] = [], work: number[] = []
  for (let last = performance.now(), end = last + s * 1000; last < end;) {
    const now = await new Promise<number>((ok) => requestAnimationFrame(() => ok(performance.now())))
    stage.renderNow(true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
    gaps.push(now - last); work.push(performance.now() - now); last = now
  }
  const at = (l: number[], k: number) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * k)]!.toFixed(1)
  return `кадров ${gaps.length}, рисование: середина ${at(work, 0.5)}, 95% до ${at(work, 0.95)}; промежуток: середина ${at(gaps, 0.5)}, 95% до ${at(gaps, 0.95)}, худший ${at(gaps, 1)} мс`
}, seconds)

interface LiveMusic { ctx: AudioContext; s: { level: Record<string, GainNode> }; music: { loops: Map<unknown, AudioBuffer>; deck: { scene: unknown } | null }; show: { event(e: unknown): void } }
async function perf(page: Page) {
  const loops = () => page.evaluate(() => { const x = (window as unknown as Lab).audioLab.live() as unknown as LiveMusic; return `играет петля ${x.music.deck?.scene ?? 'нет: живые голоса или пауза'}; в памяти: ${[...x.music.loops].map(([k, b]) => `${k} (${((b.length * b.numberOfChannels * 4) / 1e6).toFixed(1)} МБ)`).join(', ') || 'пусто'}` })
  const ready = (scene: unknown) => page.waitForFunction((k) => ((window as unknown as Lab).audioLab.live() as unknown as LiveMusic).music.deck?.scene === k, scene, { timeout: 40000 })
  await frames(page, 1)
  console.log('до звука:       ', await frames(page, 3))
  await page.evaluate(() => {
    const w = window as unknown as Lab & { first: Promise<string>; began: number }
    w.first = new Promise((ok) => addEventListener('pointerdown', (e) => {
      // Отсчёт от самого нажатия: создание звука тоже входит в задержку.
      const from = (w.began = e.timeStamp)
      queueMicrotask(() => {
        const woke = performance.now() - from, x = w.audioLab.live() as unknown as LiveMusic, a = x.ctx.createAnalyser(), d = new Float32Array(2048)
        let ran = 0
        x.s.level.sfx!.connect(a)
        const look = () => { if (!ran && x.ctx.currentTime > 0) ran = performance.now() - from; a.getFloatTimeDomainData(d); if (d.some((v) => Math.abs(v) > 1e-4)) ok(`запуск занял ${woke.toFixed(0)} мс главного потока, часы звука пошли через ${ran.toFixed(0)} мс, щелчок в сигнале через ${(performance.now() - from).toFixed(0)} мс, выход колонок ещё ${((x.ctx.baseLatency + (x.ctx.outputLatency || 0)) * 1000).toFixed(0)} мс`); else setTimeout(look, 1) }
        look()
      })
    }, { once: true }))
  })
  const b = (await page.locator('button:visible').first().boundingBox())!
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2)
  console.log('первое нажатие: ', await page.evaluate(() => (window as unknown as { first: Promise<string> }).first))
  console.log('петля сводится: ', await frames(page, 3), '|', await loops())
  await page.waitForFunction(() => ((window as unknown as Lab).audioLab.live() as unknown as LiveMusic).music.loops.size > 0, undefined, { timeout: 40000, polling: 50 })
  console.log('петля готова через', await page.evaluate(() => ((performance.now() - (window as unknown as { began: number }).began) / 1000).toFixed(1)), 'с после нажатия')
  await page.waitForTimeout(4000)
  console.log('петля играет:   ', await frames(page, 3), '|', await loops())
  await page.evaluate(() => window.game.leave())
  await ready('museum')
  console.log('ушли в музей:   ', await loops())
  if (!page.url().includes('wave=2')) return
  const list = SECOND.map((x) => x.id)
  console.log('вторая волна:   ', await page.evaluate(async (ids) => {
    const { show } = (window as unknown as Lab).audioLab.live() as unknown as LiveMusic
    for (const id of ids) { show.event({ type: 'built', t: 0, plot: 0, gift: null, building: { uid: 1, id } }); show.event({ type: 'upgraded', t: 0, plot: 0 }); show.event({ type: 'buildingLost', t: 0, plot: 0, uid: 1, reason: 'doom' }); show.event({ type: 'buried', t: 0, plot: 0, layer: 0, reason: 'doom', ruin: { uid: 1, id } }); await new Promise((ok) => setTimeout(ok, 30)) }
    return `сыграно зданий ${ids.length}`
  }, list))
  await page.evaluate(() => window.game.start({ hill: 'river', step: 0, traditions: ['farmers', 'warriors'] }))
  let built = 0
  for (let i = 0; i < 10; i++) built += await page.evaluate(async () => {
    const g = window.game, s = g.state!
    if (s.phase !== 'build') return 0
    const c = s.trays.flatMap((_, tray) => s.plots.map((_, plot) => ({ type: 'build', tray, plot }) as Command)).find((x) => !g.core.check(s, x))
    if (c) { void g.send(c); await new Promise((ok) => setTimeout(ok, 500)) }
    if (g.state!.choice) await g.send({ type: 'takeFind', index: null })
    void g.send({ type: 'endGeneration' }); await new Promise((ok) => setTimeout(ok, 700)); g.skip()
    await new Promise((ok) => setTimeout(ok, 50))
    return c ? 1 : 0
  })
  console.log('забег второй волны: поставлено зданий', built, '|', await loops())
}

export default async (page: Page) => {
  await page.waitForFunction('window.ready === true && !!window.audioLab')
  if (process.env.PERF) return perf(page)
  if (process.env.LIVE) return live(page)
  mkdirSync('.shots/audio', { recursive: true })
  const only = process.env.ONLY?.split(','), names = Object.keys(takes).filter((n) => !only || only.some((x) => n.includes(x)))
  // Сведение идёт в своих потоках браузера, поэтому четыре звука сразу: по числу ядер, которые даёт heavy.
  // Сцена на это время замирает и не отнимает ядра, долгие звуки идут первыми.
  await page.evaluate(() => { (window.hill as unknown as { stage: { hold: boolean } }).stage.hold = true })
  const long = (n: string) => (/^music|^journal/.test(n) ? 0 : 1), queue = [...names].sort((a, b) => long(a) - long(b)), began = Date.now()
  await Promise.all(Array.from({ length: 4 }, async () => { for (let name = queue.shift(); name; name = queue.shift()) wav(name, Buffer.from(await page.evaluate((t) => (window as unknown as Lab).audioLab.render(t), takes[name]!), 'base64')) }))
  console.log(`Сведено ${names.length} звуков за ${((Date.now() - began) / 1000).toFixed(0)} с`)
  console.log(execFileSync('python3', ['-c', REPORT, ...names], { encoding: 'utf8' }))
}
