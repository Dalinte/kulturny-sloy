import type { Core } from './types.ts'

// Заглушка до готового ядра: состояния показываются, команды ничего не меняют. Исполнитель «Ядро» заменяет файл целиком.
export const core: Core = {
  createRun: () => { throw new Error('Ядро ещё не готово') },
  check: () => null,
  apply: (state) => ({ state, events: [], duration: 0 }),
  forecast: () => ({ before: 0, after: 0, glory: 0, coins: 0, changes: [], legends: [], parts: [] }),
  city: () => [],
  hints: () => [],
  rule: () => 0,
  laborCost: () => 1,
  hirePrice: () => 3,
}
