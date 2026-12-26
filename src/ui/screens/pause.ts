import { set, settings, type Settings } from '../../app/settings.ts'
import { h } from '../dom.ts'
import { stepLine, stepTip } from '../info.ts'
import { tip } from '../tip.ts'
import { plate, type Desk, type Sheet } from './sheet.ts'

/** Настройки и пауза: доска с латунными ручками. */
export function pauseScreen(desk: Desk, relearn: () => void): Sheet {
  const { game } = desk, run = !!game.state
  const fader = (name: string, key: 'music' | 'sfx') => {
    const input = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(settings[key] * 100), 'aria-label': name, class: 'fader' }), out = h('b', { class: 'num' }, Math.round(settings[key] * 100))
    const paint = () => { input.style.setProperty('--v', `${input.value}%`); out.textContent = input.value }
    input.addEventListener('input', () => { set({ [key]: Number(input.value) / 100 }); paint() })
    paint()
    return h('label', { class: 'pref' }, h('span', null, name), input, out)
  }
  const speeds = h('div', { class: 'speeds', role: 'radiogroup', 'aria-label': 'Скорость показа' })
  const paintSpeed = () => speeds.replaceChildren(...([1, 2, 4] as const).map((n) => h('button', { class: 'speed-key', role: 'radio', 'aria-checked': String(settings.speed === n), onclick: () => { set({ speed: n }); paintSpeed() } }, `×${n}`)))
  paintSpeed()
  const toggle = (name: string, text: string, key: 'calm' | 'hints') => {
    const b = h('button', { class: 'pref switch', role: 'switch', 'aria-checked': String(settings[key]), onclick: () => { set({ [key]: !settings[key] } as Partial<Settings>); b.setAttribute('aria-checked', String(settings[key])) } }, h('span', null, name, h('small', null, text)), h('i', { class: 'lever' }))
    return b
  }
  const hints = toggle('Подсказки обучения', 'Объясняют новое, когда оно появляется.', 'hints')
  const learn = plate('leather', 'Пройти обучение заново', () => { relearn(); hints.setAttribute('aria-checked', 'true'); learn.querySelector('span')!.textContent = 'Подсказки вернутся'; learn.setAttribute('disabled', '') }, { cls: 'small' })
  const step = game.state?.config.step ?? 0, rules = step > 0 && h('p', { class: 'pref-step', tabindex: '0' }, h('span', { class: 'step-seal on num' }, step), h('span', { class: 'step-line' }, stepLine(step)))
  if (rules) tip(rules, () => stepTip(step))
  const board = h('div', { class: 'board prefs' },
    h('h1', null, run ? 'Перерыв в раскопках' : 'Настройки'), rules,
    fader('Музыка', 'music'), fader('Звуки', 'sfx'), h('div', { class: 'pref' }, h('span', null, 'Скорость показа'), speeds),
    toggle('Меньше движения', 'Убирает тряску, полёты и долгие переходы.', 'calm'), hints,
    learn,
    h('div', { class: 'prefs-go' },
      run ? [
        plate('enamel', 'Продолжить', () => desk.back(), { cls: 'big' }),
        plate('leather', 'Открыть справочник', () => desk.go('catalog')),
        plate('leather', 'Выйти в музей', () => { desk.back(); game.leave() }),
        plate('leather', 'Закончить забег', () => desk.confirm('Город останется под землёй, а забег закончится. Билеты за пройденные эпохи останутся у тебя.', 'Закончить', () => { desk.back(); game.abandon() }, board.querySelector('.prefs-go')!)),
      ] : [
        plate('enamel', 'Готово', () => desk.back(), { cls: 'big' }),
        plate('leather', 'Стереть весь прогресс', () => desk.confirm('Музей опустеет, рекорды и билеты пропадут. Вернуть их будет нельзя.', 'Стереть', () => { desk.back(); game.resetProfile(); relearn() }, board.querySelector('.prefs-go')!), { cls: 'small' }),
      ]))
  return { el: h('div', { class: 'pause' }, board), closable: true }
}
