import type { CreateUi } from '../app/contract.ts'
import { onSettings } from '../app/settings.ts'
import { TERMS } from '../content/index.ts'
import { icon } from './art.ts'
import { createConfirm } from './hud/notes.ts'
import { createHud } from './hud/hud.ts'
import { Screens } from './screens.ts'
import { createDirector } from './screens/director.ts'
import type { Desk, ScreenName } from './screens/sheet.ts'
import { defineTerms } from './tip.ts'
import './style/theme.css'
import './style/plates.css'
import './style/hud.css'
import './style/tips.css'
import './style/screens.css'

export const createUi: CreateUi = (root, game, hill) => {
  defineTerms(TERMS)
  const screens = new Screens(root), confirm = createConfirm(root), hud = createHud(root, game, hill, confirm)
  const go = (_name: ScreenName) => {}
  const desk: Desk = { game, hill, confirm, go, back: () => screens.close() }
  const director = createDirector(desk, screens)
  hud.covered = () => screens.open
  hud.onPause = () => go('pause')
  hud.onCatalog = () => go('catalog')
  screens.onEscape = () => { if (game.state) go('pause') }

  const [undo, speed, menu] = ['undo', 'speed', 'menu'].map((x) => hud.el.querySelector(`.${x}`)!) as [Element, Element, Element]
  undo.append(icon('undo'))
  menu.append(icon('menu'))
  onSettings((s) => { document.documentElement.classList.toggle('calm', s.calm); speed.textContent = `×${s.speed}` })
  director.next()
}
