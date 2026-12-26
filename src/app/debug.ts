import { EXHIBITS } from '../content/index.ts'
import type { Command, GameState, Profile } from '../core/types.ts'
import type { Game, HillView } from './contract.ts'

// Только для рабочей сборки (снимки и проверки):
//   ?state=medieval-5   открыть игру в записанном состоянии из tests/fixtures
//   ?journal=doom-fire  открыть состояние до команды и сразу выполнить её
//   ?profile=full|mid   профиль, в котором куплено всё или половина музея
//   window.game, window.hill, window.openState(имя), window.playJournal(имя) для сценариев снимков
const files = import.meta.glob<{ default: unknown }>('/tests/fixtures/*.json')
const read = async <T>(name: string) => (await files[`/tests/fixtures/${name}.json`]!()).default as T

declare global {
  interface Window { game: Game; hill: HillView; openState(name: string): Promise<void>; playJournal(name: string): Promise<boolean>; ready?: boolean }
}

export async function debug(game: Game & { load?(s: GameState): void }, hill: HillView) {
  const query = new URLSearchParams(location.search)
  window.game = game
  window.hill = hill
  window.openState = async (name) => game.load!(await read<GameState>(`state-${name}`))
  window.playJournal = async (name) => {
    const { before, command } = await read<{ before: GameState; command: Command }>(`journal-${name}`)
    game.load!(before)
    return game.send(command)
  }
  const kind = query.get('profile')
  if (kind && query.get('ready') === null) {
    const own = EXHIBITS.slice(0, kind === 'full' ? undefined : 9).map((x) => x.id)
    const profile: Profile = { version: 1, tickets: 14, exhibits: own, runs: 6, hills: { knoll: { won: true, step: 0, best: 1240 } }, guide: [], seen: { buildings: [], ruins: [], finds: [], legends: [], dooms: [] } }
    localStorage.setItem('sloy.profile', JSON.stringify({ v: 1, data: profile }))
    location.replace(location.pathname + location.search + '&ready')
    return
  }
  const state = query.get('state'), journal = query.get('journal')
  if (state) await window.openState(state)
  if (journal) void window.playJournal(journal)
  window.ready = true
}
