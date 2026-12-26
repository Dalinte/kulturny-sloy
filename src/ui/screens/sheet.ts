import type { Game, HillView } from '../../app/contract.ts'
import type { FindId } from '../../core/types.ts'
import { css, icon, pic } from '../art.ts'
import { h } from '../dom.ts'
import { RARITY, find, findSet, findText } from '../info.ts'
import { FINDS, describe } from '../../content/index.ts'
import { rich } from '../tip.ts'

export interface Desk {
  game: Game
  hill: HillView
  /** Записка с вопросом рядом с предметом. */
  confirm: (text: string, ok: string, act: () => void, near: HTMLElement) => void
  go: (name: ScreenName) => void
  back: () => void
}
export type ScreenName = 'title' | 'camp' | 'museum' | 'catalog' | 'pause'
/** Открытый экран. draw зовётся после каждого изменения игры, close сообщает, что экран своё отработал. */
export interface Sheet { el: HTMLElement; draw?: () => void; done?: () => boolean; closable?: boolean; onClose?: () => void }

/** Нарисованный фон 16:9. Предметы на нём стоят в процентах. Вокруг, если окно другой формы, лежит размытое продолжение краёв. Имя до дефиса это экран, после него вариант картинки. */
export const stage = (picture: string, ...kids: Parameters<typeof h>[2][]) => h('div', { class: `stage ${picture.split('-')[0]}`, 'data-picture': picture, style: { '--picture': css(`screens/${picture}`), '--far': css(`screens/${picture}-far`) } }, ...kids)

/** Клавиши 1–9 нажимают предметы экрана по порядку. */
export function byNumber(el: HTMLElement, selector: string) {
  el.addEventListener('keydown', (e) => { if (/^Digit[1-9]$/.test(e.code)) el.querySelectorAll<HTMLElement>(selector)[Number(e.code.slice(5)) - 1]?.click() })
}

type Look = 'brass' | 'leather' | 'sign' | 'stone' | 'enamel'
export const plate = (look: Look, text: string, onclick: () => void, extra: { key?: string; cls?: string; icon?: string } = {}) =>
  h('button', { class: `plate ${look} ${extra.cls ?? ''}`, onclick }, extra.icon && icon(extra.icon), h('span', null, text), extra.key && h('kbd', null, extra.key))

/** Находка с бумажной биркой: имя, редкость, действие и набор. */
export function findCard(id: FindId, owned: readonly FindId[], ...foot: Parameters<typeof h>[2][]) {
  const f = find(id), set = f.set ? findSet(f.set) : null, have = set ? FINDS.filter((x) => x.set === set.id && owned.includes(x.id)).length : 0
  return [
    h('span', { class: `find-pic ${f.rarity}` }, pic(`finds/${id}`)),
    h('span', { class: 'find-label' },
      h('b', { class: 'find-name' }, f.name), h('span', { class: `rarity ${f.rarity}` }, RARITY[f.rarity]),
      h('span', { class: 'find-text' }, rich(findText(f))),
      set && h('span', { class: 'find-set' }, `Набор «${set.name}», ${have}\u00a0из\u00a03. `, rich(describe(set.text, set.effects))), ...foot),
  ]
}

/** Выбор зависит от города, а экран его закрыл: кнопка убирает экран, пока игрок рассматривает холм и керн. */
export function peek(sheet: () => HTMLElement) {
  return plate('leather', 'Посмотреть на холм', () => {
    const el = sheet(), back = plate('enamel', 'Вернуться к выбору', () => { el.classList.remove('peek'); back.remove() }, { cls: 'peek-back' })
    el.classList.add('peek')
    el.parentElement?.append(back)
    back.focus({ preventScroll: true })
  }, { cls: 'small peek-go', icon: 'layers' })
}
