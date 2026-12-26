import { REFUSALS, SUMMON_COINS } from '../../content/index.ts'
import type { Side } from '../../core/types.ts'
import { icon, pic } from '../art.ts'
import { h, plural } from '../dom.ts'
import { doom, doomPlace, doomSigns, doomTip } from '../info.ts'
import { tip } from '../tip.ts'
import { eraName } from '../view.ts'
import { keyed, type Ctx, type Thing } from './ctx.ts'

export const SIDE_NAME: Record<Side, string> = { back: 'с дальней стороны', right: 'справа', front: 'с ближней стороны', left: 'слева' }
const EMBLEMS = ['era1', 'era2', 'era3', 'era4', 'era5']
const TAU = Math.PI * 2

/** Каменный диск с пятью секторами. turn ставит эпоху наверх. Эпохи, до которых этот холм не доживёт, погашены. */
export function disc(epoch: number, epochs: number) {
  return h('span', { class: 'wheel-disc', style: { '--turn': `${-72 * (epoch - 1)}deg` } }, pic('desk/wheel'),
    epochs < EMBLEMS.length && h('i', { class: 'wheel-shut', style: { '--from': `${72 * epochs - 36}deg`, '--dark': `${72 * (EMBLEMS.length - epochs)}deg` } }),
    EMBLEMS.slice(0, epochs).map((name, i) => h('span', { class: `wheel-sign${i + 1 === epoch ? ' now' : i + 1 < epoch ? ' past' : ''}`, style: { '--a': `${72 * i}deg` } }, pic(`props/${name}`))))
}

/** Обод с засечками поколений: прожитые горят, последнее отмечено катастрофой. */
function rim(generation: number, total: number) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), gap = 0.05, r = 47.4
  svg.setAttribute('viewBox', '-50 -50 100 100')
  svg.setAttribute('class', 'wheel-rim')
  const at = (a: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`
  for (let i = 0; i < total; i++) {
    const p = document.createElementNS(ns, 'path'), a = (i / total) * TAU + gap, b = ((i + 1) / total) * TAU - gap
    p.setAttribute('d', `M${at(a)}A${r} ${r} 0 0 1 ${at(b)}`)
    p.setAttribute('class', `tick${i + 1 < generation ? ' gone' : i + 1 === generation ? ' now' : ''}${i + 1 === total ? ' last' : ''}`)
    svg.append(p)
  }
  return svg
}
const onRim = (generation: number, total: number) => { const a = ((generation - 0.5) / total) * TAU; return { '--x': Math.sin(a).toFixed(4), '--y': (-Math.cos(a)).toFixed(4) } }

/** Колесо эпох, знак катастрофы над ним и флаги набегов на ободе. */
export function createWheel(confirm: (text: string, ok: string, act: () => void, near: HTMLElement) => void): Thing {
  const face = h('span', { class: 'wheel-face' }), flags = h('span', { class: 'wheel-flags' }), hub = h('span', { class: 'wheel-hub num' })
  const plate = h('span', { class: 'plate enamel wheel-plate' }, h('span', { class: 'wheel-word' }), h('kbd', null, 'Пробел'))
  const word = plate.firstElementChild as HTMLElement
  const button = h('button', { class: 'wheel' }, face, h('span', { class: 'wheel-pointer' }), hub, plate)
  const sign = h('div', { class: 'doom', tabindex: '0' })
  const summon = h('button', { class: 'plate enamel summon' }, icon('refresh'), h('span', null, 'Призвать катастрофу'))
  const el = h('section', { class: 'wheel-box', 'aria-label': 'Колесо эпох' }, h('div', { class: 'doom-stack' }, summon, sign), button, flags)
  let ctx: Ctx

  function end() {
    const { game, state } = ctx
    if (game.playing) return game.skip()
    // Реставрация идёт из лавки: колесо возвращает к прилавку.
    if (state.phase !== 'build') return game.take(null)
    if (!state.built && state.trays.length) return confirm('Здание ещё не поставлено. Завершить поколение без постройки?', 'Завершить', () => void game.send({ type: 'endGeneration' }), button)
    void game.send({ type: 'endGeneration' })
  }
  button.addEventListener('click', end)
  summon.addEventListener('click', () => {
    const coins = SUMMON_COINS * (ctx.view.generations - ctx.view.generation)
    confirm(`Катастрофа придёт сразу после этого поколения. За пропущенное время город получит ${coins} ${plural(coins, 'монету', 'монеты', 'монет')}.`, 'Призвать', () => void ctx.game.send({ type: 'summon' }), summon)
  })
  tip(button, () => {
    const { view } = ctx, last = view.generation >= view.generations
    if (ctx.state.phase !== 'build') return null
    return { title: `${eraName(view.epoch)}, поколение ${view.generation} из ${view.generations}`, text: last ? 'Город в последний раз принесёт [[слава|славу]], и придёт катастрофа.' : 'Заверши поколение, и город принесёт [[слава|славу]].', foot: 'Клавиша Пробел' }
  }, 420)
  tip(sign, () => !ctx.has('signs') ? { title: doom(ctx.view.doom.id).name, text: 'Катастрофа закончит эпоху. Город станет слоем истории, а на нём вырастет новый.' } : doomTip(ctx.view.doom.id, [doomPlace(ctx.view.doom, ctx.state.width)?.concat(ctx.view.doom.plot === undefined ? ', если считать слева.' : ', если считать от дальнего левого угла.'), ctx.view.epoch === ctx.view.epochs && 'Это последняя катастрофа забега.'].filter(Boolean).join(' ') || undefined))
  tip(summon, () => {
    const no = ctx.game.core.check(ctx.state, { type: 'summon' })
    return { title: 'Призвать катастрофу', text: no ? REFUSALS[no] : 'Цель достигнута: эпоху можно закончить раньше. Каждое пропущенное поколение принесёт монеты.' }
  })

  return {
    el,
    draw(c) {
      ctx = c
      const { view, game, state } = c, left = view.generations - view.generation, last = left <= 0
      keyed(face, `${view.epoch}/${view.epochs}/${view.generation}/${view.generations}`, () => [disc(view.epoch, view.epochs), rim(view.generation, view.generations) as unknown as Node])
      hub.replaceChildren(h('b', null, view.generation), h('small', null, `из ${view.generations}`))
      word.textContent = c.scoring ? 'Пропустить показ' : state.phase === 'shop' ? 'Вернуться в лавку' : last ? 'Встретить катастрофу' : 'Завершить поколение'
      // Между эпохами колесо молчит. Табличка нужна только реставрации, она возвращает в лавку.
      const restoring = state.phase === 'shop' && game.hand?.kind === 'tool' && game.hand.tool === 'restore', live = state.phase === 'build' || restoring || c.scoring
      plate.classList.toggle('off', !live)
      button.toggleAttribute('disabled', !live)
      button.classList.toggle('ready', !game.playing && (restoring || (state.phase === 'build' && view.built)))
      button.classList.toggle('busy', c.scoring)

      const signs = c.has('signs')
      keyed(sign, JSON.stringify([view.doom.id, left, signs]), () => {
        sign.classList.toggle('near', left <= 1)
        return [
          pic(`dooms/${view.doom.id}`, 'doom-pic'),
          h('div', { class: 'doom-text' },
            h('div', { class: 'doom-name' }, doom(view.doom.id).name),
            h('div', { class: 'doom-when' }, last ? 'в конце поколения' : `через ${left} ${plural(left, 'поколение', 'поколения', 'поколений')}`),
            signs && doomSigns(view.doom.id, false, doomPlace(view.doom, state.width))),
        ]
      })
      // Флаги набегов стоят на ободе у своего поколения.
      keyed(flags, JSON.stringify([view.raids, view.walls, view.generation, view.generations]), () => view.raids.map((r) => {
        const held = r.sides.every((s) => view.walls.includes(s)), gone = r.generation < view.generation
        const f = h('span', { class: `raid${held ? ' held' : ''}${gone ? ' gone' : ''}${r.generation === view.generation ? ' now' : ''}`, tabindex: '0', style: onRim(r.generation, view.generations) }, icon('raid'), r.sides.map((s) => h('i', { class: `raid-side ${s}` })))
        tip(f, () => ({ title: 'Набег', text: `Придёт ${r.sides.map((s) => SIDE_NAME[s]).join(' и ')} в поколении ${r.generation}. Здания вдоль этой стороны не принесут славу, если там нет [[стена|стены]] и они не [[укрепление|укреплены]].`, foot: held ? 'Стена уже стоит.' : undefined }))
        return f
      }))
      const can = !game.playing && state.phase === 'build' && !last && state.config.features.includes('shop') && !game.core.check(state, { type: 'summon' })
      summon.classList.toggle('on', can)
      summon.toggleAttribute('disabled', !can)
    },
  }
}
