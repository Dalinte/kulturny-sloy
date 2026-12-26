import type { Effect } from '../core/types.ts'

// Подставляет числа из данных в описание. Термины [[ключ|форма]] остаются на месте: их раскрывает подсказка.
const SCALED = new Set<Effect['do']>(['power', 'bonus', 'grow', 'glory', 'coins'])

const form = (n: number, one: string, few: string, many: string) => {
  const a = n % 100, b = n % 10
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many
}

/** Число, которое игрок видит в описании: со звездой вдвое больше. */
export function shown(e: Effect, field: 'n' | 'each' | 'max' | 'grown', star: boolean): number {
  const n = Math.abs(e.n) * (star && !e.fixed && SCALED.has(e.do) ? 2 : 1)
  if (field === 'each') return e.each ?? 1
  if (field === 'max') return n * (e.max ?? 1)
  if (field === 'grown') return e.only?.grown ?? 0
  return n
}

export function describe(text: string, effects: readonly Effect[], star = false): string {
  return text.replace(/\{(\d+)(?:\.(each|max|grown))?(?:\|([^|}]+)\|([^|}]+)\|([^}]+))?\}/g, (_, i: string, field: 'each' | 'max' | 'grown' | undefined, one?: string, few?: string, many?: string) => {
    const n = shown(effects[Number(i)]!, field ?? 'n', star)
    return one ? `${n} ${form(n, one, few!, many!)}` : String(n)
  })
}
