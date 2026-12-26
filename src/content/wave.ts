// Вторая волна содержимого (четыре традиции, их находки, легенды, экспонаты и два холма) включается целиком,
// когда готовы её модели и картинки. Раньше её видно так: WAVE=2 npm run bots, в браузере ?wave=2.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.WAVE
  ?? (typeof location === 'object' ? new URLSearchParams(location.search).get('wave') : null)

export const WAVE: number = env ? Number(env) : 1
export const second = <T>(list: readonly T[]): readonly T[] => (WAVE >= 2 ? list : [])
