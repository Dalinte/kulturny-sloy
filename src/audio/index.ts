import type { CreateAudio } from '../app/contract.ts'
import { onSettings, settings } from '../app/settings.ts'
import { RATE, Sound, warm } from './engine.ts'
import { Music } from './music.ts'
import { Show, touch, type Touch } from './sounds.ts'

// Звук слушает Game и нажатия. Тембры и ноты лежат в tables.ts, события в sounds.ts, музыка в music.ts.
export const createAudio: CreateAudio = (game) => {
  let live: { ctx: AudioContext; s: Sound; show: Show; music: Music } | null = null
  let playing = false, seen: unknown

  /** Сверить музыку и звук с состоянием игры. */
  function sync() {
    if (!live) return
    const { s, show, music } = live, state = game.state, over = state?.phase === 'won' || state?.phase === 'lost'
    if (game.playing && state) {
      if (!playing) { playing = true; show.open(over, over && state.phase === 'lost' ? Math.max(1, Math.min(5, state.history.length)) as typeof state.epoch : state.epochs) }
      return
    }
    if (playing) { playing = false; show.close(); s.dim(1, 1.2) }
    if (state === seen) return
    seen = state
    if (state) show.look(state)
    const left = state?.phase === 'build' ? game.core.rule(state, 'generations') - state.generation : 9
    music.scene = !state || over ? 'museum' : state.epoch
    music.tension = left <= 0 ? 2 : left === 1 ? 1 : 0
    music.play(Math.max(0.4, show.quiet - s.now))
  }

  let last = { kind: '' as Touch | '', at: -1 }
  /** Одно касание даёт один звук: отказ и взятое здание приходят раньше самого нажатия. */
  function feel(kind: Touch) {
    if (!live) return
    const now = live.s.now, gap = now - last.at
    if (last.kind !== 'hover' ? gap < 0.09 : kind === 'hover' && gap < 0.04) return
    last = { kind, at: now }
    touch(live.s, kind)
  }

  game.on('change', sync)
  game.on('journal', ({ event, skipped }) => {
    if (!live) return
    sync()
    const { s, show, music } = live
    show.k = 1 / settings.speed
    if (event.type === 'generationEnded') s.dim(0.45)
    if (event.type === 'doomStruck') music.hush(1.2 * show.k)
    show.event(event, skipped)
  })
  game.on('refused', () => feel('refuse'))
  game.on('did', (what) => {
    if (what === 'picked') feel('pickup')
    if (what === 'exhibitBought') live?.show.event({ type: 'setCompleted', id: '', t: 0 })
  })
  // Пропущенный финал и сдача звучат коротко: сразу общий аккорд.
  game.on('finished', ({ won }) => {
    if (!live || live.show.ended) return
    live.music.hush(0.8)
    live.show.finale(won, true)
    live.music.play(live.show.quiet - live.s.now)
  })

  const button = (e: Event) => (e.target instanceof Element ? e.target.closest('button, [role=button]') : null)
  const off = (b: Element) => b.hasAttribute('disabled') || b.getAttribute('aria-disabled') === 'true'
  let under: Element | null = null
  document.addEventListener('pointerover', (e) => { const b = button(e); if (b !== under && b && !off(b)) feel('hover'); under = b })
  document.addEventListener('click', (e) => { const b = button(e); if (b) feel(off(b) ? 'refuse' : 'press') })

  warm()
  // Браузер разрешает звук только после первого действия игрока. Escape и колесо действием не считаются.
  const wake = () => {
    if (live || navigator.userActivation?.hasBeenActive === false) return
    const ctx = new AudioContext({ sampleRate: RATE }), s = new Sound(ctx), music = new Music(s)
    live = { ctx, s, show: new Show(s), music }
    onSettings((x) => { s.volume('music', x.music); s.volume('sfx', x.sfx) })
    setInterval(() => { if (ctx.state === 'running' && settings.music > 0) music.pump() }, 120)
    if (document.hidden) void ctx.suspend()
    for (const k of STARTS) removeEventListener(k, wake, true)
    sync()
  }
  const STARTS = ['pointerdown', 'pointerup', 'keydown'] as const
  for (const k of STARTS) addEventListener(k, wake, true)
  document.addEventListener('visibilitychange', () => { void (document.hidden ? live?.ctx.suspend() : live?.ctx.resume()) })

  // Сведение без колонок для проверки громкости. В выпуск не попадает.
  if (import.meta.env.MODE === 'work') void import('./lab.ts').then((x) => x.lab(() => live))
}
