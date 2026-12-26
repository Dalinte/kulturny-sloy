import type { CreateHill } from '../app/contract.ts'

// Заглушка: журнал проигрывается без картинки. Исполнитель «Сцена» заменяет файл целиком.
export const createHill: CreateHill = async () => {
  let rush = false
  return {
    reset() {},
    async play(_before, applied, onEvent) {
      rush = false
      const start = performance.now()
      for (const event of applied.events) {
        const wait = event.t * 1000 - (performance.now() - start)
        if (!rush && wait > 0) await new Promise((ok) => setTimeout(ok, wait))
        onEvent(event, rush)
      }
    },
    skip() { rush = true },
    update() {},
    place() { return null },
  }
}
