import { createAudio } from './audio/index.ts'
import { createGame } from './app/game.ts'
import { core } from './core/index.ts'
import { createHill } from './scene/hill.ts'
import { createUi } from './ui/index.ts'
import { showLoading, showTrouble } from './ui/loading.ts'

// Сборка игры: ядро → Game → холм, интерфейс и звук.
const ui = document.querySelector<HTMLElement>('#ui')!
showLoading(ui)
const game = createGame(core, { hill: null })
const hill = await createHill(document.querySelector<HTMLCanvasElement>('#scene')!, game).catch((e: unknown) => {
  showTrouble(ui, document.createElement('canvas').getContext('webgl2') ? 'files' : 'graphics')
  throw e
})
game.attach(hill)
createUi(ui, game, hill)
createAudio(game)

// Открыть записанное состояние для снимка. В выпуск этот кусок не попадает.
if (import.meta.env.MODE === 'work') (await import('./app/debug.ts')).debug(game, hill)
