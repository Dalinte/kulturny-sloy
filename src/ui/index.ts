import type { CreateUi } from '../app/contract.ts'
import { onSettings } from '../app/settings.ts'
import { TERMS } from '../content/index.ts'
import { art, icon } from './art.ts'
import { createHud } from './hud/hud.ts'
import { createConfirm } from './hud/notes.ts'
import { hideLoading } from './loading.ts'
import { Screens } from './screens.ts'
import { CAMP, campScreen } from './screens/camp.ts'
import { catalogScreen } from './screens/catalog.ts'
import { createDirector } from './screens/director.ts'
import { MUSEUM, museumScreen } from './screens/museum.ts'
import { pauseScreen } from './screens/pause.ts'
import type { Desk, ScreenName, Sheet } from './screens/sheet.ts'
import { titleScreen } from './screens/title.ts'
import { defineTerms } from './tip.ts'
import { createTutor } from './tutor.ts'
import './style/theme.css'
import './style/plates.css'
import './style/hud.css'
import './style/tips.css'
import './style/paper.css'
import './style/screens.css'
import './style/museum.css'

export const createUi: CreateUi = (root, game, hill) => {
  defineTerms(TERMS)
  const screens = new Screens(root), confirm = createConfirm(root), hud = createHud(root, game, hill, confirm)
  /** Экраны музея: фасад лежит внизу стопки, остальные открываются поверх него или поверх холма. */
  const open = new Map<ScreenName, Sheet>()

  function push(name: ScreenName, sheet: Sheet) {
    open.set(name, sheet)
    screens.show(sheet.el, { closable: sheet.closable ?? true, onClose: () => { open.delete(name); sheet.onClose?.(); settle() } })
  }
  function go(name: ScreenName) {
    if (open.has(name)) return
    if (name === 'title') return push(name, titleScreen(desk))
    // Из забега в музей и на сборы выходим через фасад: забег остаётся сохранённым.
    if ((name === 'museum' || name === 'camp') && game.state) { game.leave(); settle() }
    if (name === 'camp') {
      const m = open.get('museum')
      if (m) screens.close(m.el)
      // Новичку выбирать не из чего: первый забег начинается сразу.
      if (game.profile.runs === 0) return game.start({ hill: 'knoll', step: 0, traditions: ['priests', 'smiths'] })
      return push(name, campScreen(desk))
    }
    push(name, name === 'museum' ? museumScreen(desk) : name === 'catalog' ? catalogScreen(desk) : pauseScreen(desk, tutor.reset))
  }
  const desk: Desk = { game, hill, confirm, go, back: () => screens.close() }
  const director = createDirector(desk, screens), tutor = createTutor({ game, hill, root, covered: () => screens.open, arrange: () => hud.arrange() })
  hud.lessons = tutor

  /** Без забега внизу стопки всегда стоит фасад, с забегом экранов музея нет. */
  function settle() {
    if (!game.state) go('title')
    else for (const name of ['camp', 'museum', 'title'] as const) { const s = open.get(name); if (s) screens.close(s.el) }
  }
  game.on('change', () => { settle(); for (const s of open.values()) s.draw?.() })
  hud.covered = () => screens.open && !root.querySelector('.peek')
  hud.onPause = () => go('pause')
  hud.onCatalog = () => go('catalog')
  screens.onEscape = () => { if (game.state) go('pause') }

  const [undo, speed] = ['undo', 'speed'].map((x) => hud.el.querySelector(`.${x}`)!) as [Element, Element]
  undo.append(icon('undo'))
  onSettings((s) => { document.documentElement.classList.toggle('calm', s.calm); speed.textContent = `×${s.speed}` })
  settle()
  director.next()
  // Большие фоны загружаем заранее, пока игрок смотрит на фасад: экран не должен проявляться кусками.
  setTimeout(() => { for (const x of [`screens/${CAMP}`, `screens/${MUSEUM}`, 'screens/catalog', 'screens/omens', 'screens/shop', 'screens/crate', 'screens/victory', 'desk/desk', 'desk/core', 'desk/tray', 'desk/wheel', 'desk/plaque']) new Image().src = art(x) }, 1200)
  tutor.look()
  hideLoading(root)
}
